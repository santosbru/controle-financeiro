// Mudança de regime e de salário, feita pelo administrador da empresa.
import type { Db, DbOuTx } from "@/lib/db";
import { type AnoMes, compararMes, hoje, mesDe, mesmoMes, nomeMes, somarMeses } from "@/lib/datas";
import { dec, formatarBRL, lerValorPositivo } from "@/lib/dinheiro";
import { ErroConfirmacao, falhar } from "@/lib/erros";
import { mesesAbertos } from "@/modulos/apontamentos/servico";
import { INICIO_DO_REGIME, validarRegime } from "@/modulos/empresas/regras";
import { listarVigencias, type Vigencia, vigenciaDoMes } from "./vigencias";

export type Ctx = { usuarioId: number; agora: Date };

/** Primeiro mês em que uma mudança pode começar: o anterior ao corrente. */
export function inicioPermitido(agora: Date): AnoMes {
  return somarMeses(mesDe(hoje(agora)), -1);
}

/** O que está em aberto na PJ e fica fora de alcance enquanto o regime for CLT. */
async function pendenciasDaPj(db: DbOuTx, vigencias: Vigencia[]): Promise<string[]> {
  const abertos = await mesesAbertos(db, vigencias);
  const aReceber = await db.faturamento.findMany({ where: { recebidoEm: null }, orderBy: [{ ano: "asc" }, { mes: "asc" }] });
  const despesas = await db.despesa.aggregate({ where: { status: "PENDENTE" }, _count: true, _sum: { valor: true } });
  const saldo = dec((await db.movimentacao.aggregate({ _sum: { valor: true } }))._sum.valor);
  return [
    ...abertos.map((m) => `Apontamentos de ${nomeMes(m)} sem fechamento`),
    ...aReceber.map((f) => `Faturamento de ${nomeMes(f)} a receber: ${formatarBRL(f.valor)}`),
    ...(despesas._count ? [`Despesas pendentes: ${despesas._count}, no total de ${formatarBRL(despesas._sum.valor)}`] : []),
    ...(saldo.isZero() ? [] : [`Saldo nas contas da PJ: ${formatarBRL(saldo)}`]),
  ];
}

/**
 * Troca a vigência que começa no mês pela nova ou, sem uma nova, remove a que existe.
 * Devolve a próxima mudança já marcada, até a qual esta vale.
 */
async function mudar(db: Db, inicio: AnoMes, nova: Vigencia | null, confirmado: boolean, ctx: Ctx) {
  const minimo = inicioPermitido(ctx.agora);
  if (compararMes(inicio, minimo) < 0) {
    falhar(`Escolha ${nomeMes(minimo)}, ${nomeMes(somarMeses(minimo, 1))} ou um mês futuro. Os meses anteriores não mudam.`);
  }
  return db.$transaction(async (tx) => {
    // A mesma trava do fechamento: um mês não é faturado enquanto vira CLT.
    await tx.$executeRawUnsafe("SELECT pg_advisory_xact_lock(515151)");
    const antes = await listarVigencias(tx);
    const atual = antes.findIndex((v) => mesmoMes(v, inicio));
    if (!nova && atual < 0) falhar("Esta mudança já foi removida.");
    if (!nova && atual === 0) falhar("O regime inicial não pode ser removido.");
    const depois = antes.filter((_, i) => i !== atual).concat(nova ?? []).sort(compararMes);
    const proxima = depois.find((v) => compararMes(v, inicio) > 0);

    const [era, fica] = [vigenciaDoMes(antes, inicio), vigenciaDoMes(depois, inicio)];
    if (nova && era.regime === fica.regime && dec(era.salario).eq(dec(fica.salario))) return proxima;
    if (era.regime === "PJ" && fica.regime === "CLT") {
      const faturados = await tx.faturamento.findMany({ orderBy: [{ ano: "asc" }, { mes: "asc" }] });
      const faturado = faturados.find((f) => vigenciaDoMes(depois, f).regime === "CLT");
      if (faturado) falhar(`O regime não mudou: ${nomeMes(faturado)} já foi faturado e não pode virar CLT.`);
      const pendencias = confirmado ? [] : await pendenciasDaPj(tx, antes);
      if (pendencias.length) {
        throw new ErroConfirmacao(
          "Finanças PJ fica indisponível enquanto o regime for CLT, e ainda há pendências nela. Os dados são mantidos.",
          pendencias,
        );
      }
    }

    if (nova) {
      const autor = { createdBy: ctx.usuarioId, updatedBy: ctx.usuarioId };
      // Empresa anterior a esta função: o PJ de até agora fica registrado, para a mudança poder ser cancelada.
      if (!antes.length) await tx.vigenciaRegime.create({ data: { ...INICIO_DO_REGIME, regime: "PJ", ...autor } });
      const dados = { regime: nova.regime, salario: nova.salario?.toFixed(2) ?? null };
      await tx.vigenciaRegime.upsert({
        where: { ano_mes: inicio },
        create: { ...inicio, ...dados, ...autor },
        update: { ...dados, updatedBy: ctx.usuarioId },
      });
    } else {
      await tx.vigenciaRegime.delete({ where: { ano_mes: inicio } });
    }
    return proxima;
  });
}

export type MudancaDeRegime = { regime: string; salario?: string; inicio: AnoMes; confirmado?: boolean };

/** Define o regime e, no CLT, o salário a partir de um mês. Vale até a próxima mudança marcada, que é devolvida. */
export async function definirRegime(db: Db, d: MudancaDeRegime, ctx: Ctx) {
  const regime = validarRegime(d.regime);
  const salario = regime === "CLT" ? lerValorPositivo(d.salario, "Salário") : null;
  return mudar(db, d.inicio, { ...d.inicio, regime, salario }, !!d.confirmado, ctx);
}

/** Remove a mudança que começa no mês. Voltam a valer o regime e o salário de antes dela. */
export async function removerMudanca(db: Db, d: { inicio: AnoMes; confirmado?: boolean }, ctx: Ctx) {
  await mudar(db, d.inicio, null, !!d.confirmado, ctx);
}
