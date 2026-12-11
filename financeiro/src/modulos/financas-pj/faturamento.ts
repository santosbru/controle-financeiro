import type { Db, DbOuTx } from "@/lib/db";
import { type AnoMes, compararDia, dataDb, diaDeDb, hoje, somarMeses } from "@/lib/datas";
import { falhar } from "@/lib/erros";
import { type Ctx, exigirSaldosNaoNegativos, novoGrupo, obterPrincipal, travarContas } from "./contas";

/** Pagamento previsto: dia 15 do mês seguinte ao de competência. */
export function previsaoPagamento(m: AnoMes): Date {
  const s = somarMeses(m, 1);
  return dataDb(s.ano, s.mes, 15);
}

export type SituacaoFaturamento = "AGUARDANDO" | "ATRASADO" | "RECEBIDO";

export function situacao(f: { ano: number; mes: number; recebidoEm: Date | null }, agora: Date): SituacaoFaturamento {
  if (f.recebidoEm) return "RECEBIDO";
  return compararDia(hoje(agora), diaDeDb(previsaoPagamento(f))) > 0 ? "ATRASADO" : "AGUARDANDO";
}

export async function listarFaturamentos(db: DbOuTx, agora: Date) {
  const lista = await db.faturamento.findMany({
    orderBy: [{ ano: "desc" }, { mes: "desc" }],
    include: { notaFiscal: true },
  });
  return lista.map((f) => ({ ...f, previsao: previsaoPagamento(f), situacao: situacao(f, agora) }));
}

export async function registrarNota(
  db: DbOuTx,
  faturamentoId: number,
  dados: { numero: string; dataEmissao: Date },
  ctx: Ctx,
) {
  if (!dados.numero?.trim()) falhar("Informe o número da nota fiscal.");
  const fat = await db.faturamento.findUniqueOrThrow({ where: { id: faturamentoId }, include: { notaFiscal: true } });
  if (fat.notaFiscal) falhar("Este faturamento já tem nota fiscal registrada.");
  return db.notaFiscal.create({
    data: { faturamentoId, numero: dados.numero.trim(), dataEmissao: dados.dataEmissao, createdBy: ctx.usuarioId },
  });
}

/** Confirma o recebimento integral: o valor entra no saldo principal na data informada. */
export async function confirmarRecebimento(db: Db, faturamentoId: number, data: Date, ctx: Ctx) {
  if (compararDia(diaDeDb(data), hoje(ctx.agora)) > 0) falhar("A data do recebimento não pode ser futura.");
  return db.$transaction(async (tx) => {
    const principal = await obterPrincipal(tx);
    await travarContas(tx, [principal.id]);
    const fat = await tx.faturamento.findUniqueOrThrow({ where: { id: faturamentoId }, include: { notaFiscal: true } });
    if (!fat.notaFiscal) falhar("Registre a nota fiscal antes de confirmar o recebimento.");
    if (fat.recebidoEm) falhar("O recebimento deste faturamento já foi confirmado.");
    const mov = await tx.movimentacao.create({
      data: {
        grupo: novoGrupo(),
        contaId: principal.id,
        data,
        valor: fat.valor,
        tipo: "FATURAMENTO",
        descricao: `Faturamento ${String(fat.mes).padStart(2, "0")}/${fat.ano} (NF ${fat.notaFiscal.numero})`,
        faturamentoId: fat.id,
        createdBy: ctx.usuarioId,
        updatedBy: ctx.usuarioId,
      },
    });
    await tx.faturamento.update({ where: { id: fat.id }, data: { recebidoEm: data, updatedBy: ctx.usuarioId } });
    await exigirSaldosNaoNegativos(tx, [principal.id]);
    return mov;
  });
}
