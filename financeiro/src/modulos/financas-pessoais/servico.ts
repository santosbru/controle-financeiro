import type { DbOuTx } from "@/lib/db";
import {
  type AnoMes,
  compararDia,
  compararMes,
  dataDb,
  diaDeDb,
  diaNoMes,
  hoje,
  hojeDb,
  mesDe,
  nomeMes,
  somarMeses,
} from "@/lib/datas";
import { type Decimal, dec, soma } from "@/lib/dinheiro";
import { falhar } from "@/lib/erros";
import type { GrupoPessoal } from "@/generated/prisma/enums";
import { obterConfiguracao } from "@/modulos/configuracoes/servico";
import { listarContasPessoais, totalNasContas } from "./contas";

export type Ctx = { usuarioId: number; agora: Date };

export const SISTEMA_SALARIO = "SALARIO";
const MESES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// --- Janela de edição ---------------------------------------------------------

/** Primeiro mês editável: o mês anterior ao corrente (atravessa a virada de ano). */
export function inicioJanela(agora: Date): AnoMes {
  return somarMeses(mesDe(hoje(agora)), -1);
}

export function mesEditavel(m: AnoMes, agora: Date): boolean {
  return compararMes(m, inicioJanela(agora)) >= 0;
}

function exigirEditavel(m: AnoMes, agora: Date) {
  if (!mesEditavel(m, agora)) {
    falhar(`${nomeMes(m)} está bloqueado: só o mês corrente, o anterior e os futuros podem ser alterados.`);
  }
}

/** A linha aparece no mês? (linhas encerradas somem a partir do mês de encerramento). */
export function linhaVisivel(l: { encerradaAno: number | null; encerradaMes: number | null }, m: AnoMes): boolean {
  if (l.encerradaAno == null || l.encerradaMes == null) return true;
  return compararMes(m, { ano: l.encerradaAno, mes: l.encerradaMes }) < 0;
}

// --- Linhas ---------------------------------------------------------------------

/** Garante a linha Salário (de sistema) no grupo de receitas. */
export async function garantirLinhaSalario(db: DbOuTx) {
  return db.linhaPessoal.upsert({
    where: { sistema: SISTEMA_SALARIO },
    create: { sistema: SISTEMA_SALARIO, grupo: "RECEITA", tipoOrigem: "PJ", descricao: "Salário", ordem: -1 },
    update: {},
  });
}

async function linhaEditavel(db: DbOuTx, id: number) {
  const l = await db.linhaPessoal.findUniqueOrThrow({ where: { id } });
  if (l.sistema) falhar("A linha Salário é mantida pelo sistema: o valor vem de Finanças PJ.");
  return l;
}

export type DadosLinha = {
  grupo: GrupoPessoal;
  tipoOrigem: string;
  descricao: string;
  diaVencimento: number | null;
};

function validarLinha(d: DadosLinha) {
  if (d.grupo !== "DESPESA" && d.grupo !== "RECEITA") falhar("Grupo inválido.");
  if (!d.descricao?.trim()) falhar("Informe a descrição.");
  if (d.diaVencimento != null && (!Number.isInteger(d.diaVencimento) || d.diaVencimento < 0 || d.diaVencimento > 31)) {
    falhar("Dia de vencimento: informe um número de 1 a 31 (vazio ou zero usa o padrão).");
  }
}

export async function criarLinha(db: DbOuTx, d: DadosLinha, ctx: Ctx) {
  validarLinha(d);
  const max = await db.linhaPessoal.aggregate({ where: { grupo: d.grupo }, _max: { ordem: true } });
  return db.linhaPessoal.create({
    data: {
      grupo: d.grupo,
      tipoOrigem: d.tipoOrigem?.trim() ?? "",
      descricao: d.descricao.trim(),
      diaVencimento: d.diaVencimento || null,
      ordem: (max._max.ordem ?? 0) + 1,
      createdBy: ctx.usuarioId,
      updatedBy: ctx.usuarioId,
    },
  });
}

export async function editarLinha(db: DbOuTx, id: number, d: Omit<DadosLinha, "grupo">, ctx: Ctx) {
  const l = await linhaEditavel(db, id);
  validarLinha({ ...d, grupo: l.grupo });
  return db.linhaPessoal.update({
    where: { id },
    data: {
      tipoOrigem: d.tipoOrigem?.trim() ?? "",
      descricao: d.descricao.trim(),
      diaVencimento: d.diaVencimento || null,
      updatedBy: ctx.usuarioId,
    },
  });
}

/** Move a linha uma posição para cima ou para baixo no grupo. */
export async function moverLinha(db: DbOuTx, id: number, direcao: "cima" | "baixo") {
  const l = await linhaEditavel(db, id);
  const linhas = await db.linhaPessoal.findMany({
    where: { grupo: l.grupo, sistema: null },
    orderBy: [{ ordem: "asc" }, { id: "asc" }],
  });
  const i = linhas.findIndex((x) => x.id === id);
  const j = direcao === "cima" ? i - 1 : i + 1;
  if (j < 0 || j >= linhas.length) return;
  [linhas[i], linhas[j]] = [linhas[j], linhas[i]];
  for (const [ordem, x] of linhas.entries()) {
    if (x.ordem !== ordem + 1) await db.linhaPessoal.update({ where: { id: x.id }, data: { ordem: ordem + 1 } });
  }
}

/** A linha tem valores em meses bloqueados? (nesse caso não pode ser excluída, só encerrada). */
export async function temHistoricoBloqueado(db: DbOuTx, id: number, agora: Date): Promise<boolean> {
  const ini = inicioJanela(agora);
  const n = await db.valorMensalPessoal.count({
    where: { linhaId: id, OR: [{ ano: { lt: ini.ano } }, { ano: ini.ano, mes: { lt: ini.mes } }] },
  });
  return n > 0;
}

export async function excluirLinha(db: DbOuTx, id: number, agora: Date) {
  await linhaEditavel(db, id);
  if (await temHistoricoBloqueado(db, id, agora)) {
    falhar("Esta linha tem valores em meses bloqueados: encerre-a a partir de um mês editável.");
  }
  await db.linhaPessoal.delete({ where: { id } });
}

/** Encerra a linha a partir de um mês editável: some desse mês em diante, mantendo o histórico. */
export async function encerrarLinha(db: DbOuTx, id: number, aPartirDe: AnoMes, ctx: Ctx) {
  await linhaEditavel(db, id);
  exigirEditavel(aPartirDe, ctx.agora);
  await db.valorMensalPessoal.deleteMany({
    where: {
      linhaId: id,
      OR: [{ ano: { gt: aPartirDe.ano } }, { ano: aPartirDe.ano, mes: { gte: aPartirDe.mes } }],
    },
  });
  return db.linhaPessoal.update({
    where: { id },
    data: { encerradaAno: aPartirDe.ano, encerradaMes: aPartirDe.mes, valorPadrao: null, updatedBy: ctx.usuarioId },
  });
}

export async function reabrirLinha(db: DbOuTx, id: number, ctx: Ctx) {
  await linhaEditavel(db, id);
  return db.linhaPessoal.update({ where: { id }, data: { encerradaAno: null, encerradaMes: null, updatedBy: ctx.usuarioId } });
}

// --- Valores ---------------------------------------------------------------------

/** Define (ou limpa, com null) o valor de uma linha em um mês da janela de edição. */
export async function definirValor(db: DbOuTx, linhaId: number, m: AnoMes, valor: Decimal | null, ctx: Ctx) {
  const l = await linhaEditavel(db, linhaId);
  exigirEditavel(m, ctx.agora);
  if (!linhaVisivel(l, m)) falhar("A linha está encerrada neste mês.");
  const chave = { linhaId_ano_mes: { linhaId, ano: m.ano, mes: m.mes } };
  if (valor === null) {
    await db.valorMensalPessoal.deleteMany({ where: { linhaId, ano: m.ano, mes: m.mes } });
    return;
  }
  if (valor.lt(0)) falhar("O valor não pode ser negativo.");
  await db.valorMensalPessoal.upsert({
    where: chave,
    create: { linhaId, ano: m.ano, mes: m.mes, valor: valor.toFixed(2), createdBy: ctx.usuarioId, updatedBy: ctx.usuarioId },
    update: { valor: valor.toFixed(2), doPadrao: false, updatedBy: ctx.usuarioId },
  });
}

/** Último mês até onde o valor padrão é materializado: dezembro do ano seguinte. */
function limitePadrao(agora: Date): AnoMes {
  return { ano: hoje(agora).ano + 1, mes: 12 };
}

/** Preenche com o padrão os meses futuros vazios (ou que vieram do padrão) até `ate`. */
async function aplicarPadrao(
  db: DbOuTx,
  l: { id: number; valorPadrao: unknown; encerradaAno: number | null; encerradaMes: number | null },
  de: AnoMes,
  ate: AnoMes,
  ctx: Ctx,
) {
  if (l.valorPadrao == null) return;
  const valor = dec(l.valorPadrao as string).toFixed(2);
  const existentes = await db.valorMensalPessoal.findMany({
    where: { linhaId: l.id, OR: [{ ano: { gt: de.ano } }, { ano: de.ano, mes: { gte: de.mes } }] },
  });
  const porMes = new Map(existentes.map((v) => [`${v.ano}-${v.mes}`, v]));
  for (let m = de; compararMes(m, ate) <= 0; m = somarMeses(m, 1)) {
    if (!linhaVisivel(l, m)) break;
    const v = porMes.get(`${m.ano}-${m.mes}`);
    if (!v) {
      await db.valorMensalPessoal.create({
        data: { linhaId: l.id, ano: m.ano, mes: m.mes, valor, doPadrao: true, createdBy: ctx.usuarioId, updatedBy: ctx.usuarioId },
      });
    } else if (v.doPadrao && !v.pago && !dec(v.valor).eq(valor)) {
      await db.valorMensalPessoal.update({
        where: { linhaId_ano_mes: { linhaId: l.id, ano: m.ano, mes: m.mes } },
        data: { valor, updatedBy: ctx.usuarioId },
      });
    }
  }
}

/**
 * Define o valor padrão (recorrente). Só preenche meses futuros vazios ou que vieram do padrão anterior;
 * meses digitados, o mês corrente e os anteriores não mudam.
 */
export async function definirValorPadrao(db: DbOuTx, linhaId: number, valor: Decimal | null, ctx: Ctx) {
  const l = await linhaEditavel(db, linhaId);
  if (valor && valor.lt(0)) falhar("O valor não pode ser negativo.");
  const atualizada = await db.linhaPessoal.update({
    where: { id: linhaId },
    data: { valorPadrao: valor ? valor.toFixed(2) : null, updatedBy: ctx.usuarioId },
  });
  const proximo = somarMeses(mesDe(hoje(ctx.agora)), 1);
  if (!valor) {
    // Sem padrão: retira dos meses futuros os valores que vieram do padrão.
    await db.valorMensalPessoal.deleteMany({
      where: {
        linhaId: l.id,
        doPadrao: true,
        pago: false,
        OR: [{ ano: { gt: proximo.ano } }, { ano: proximo.ano, mes: { gte: proximo.mes } }],
      },
    });
    return atualizada;
  }
  await aplicarPadrao(db, atualizada, proximo, limitePadrao(ctx.agora), ctx);
  return atualizada;
}

/** Marca ou desmarca o pagamento de uma despesa no mês (registra a data do pagamento). */
export async function marcarPago(db: DbOuTx, linhaId: number, m: AnoMes, pago: boolean, ctx: Ctx) {
  const l = await linhaEditavel(db, linhaId);
  if (l.grupo !== "DESPESA") falhar("Só despesas têm status de pagamento.");
  exigirEditavel(m, ctx.agora);
  const v = await db.valorMensalPessoal.findUnique({ where: { linhaId_ano_mes: { linhaId, ano: m.ano, mes: m.mes } } });
  if (!v) falhar("Informe o valor do mês antes de marcar o pagamento.");
  await db.valorMensalPessoal.update({
    where: { linhaId_ano_mes: { linhaId, ano: m.ano, mes: m.mes } },
    data: { pago, pagoEm: pago ? hojeDb(ctx.agora) : null, updatedBy: ctx.usuarioId },
  });
}

/** Vencimento da despesa no mês: dia próprio ou o padrão das configurações, limitado ao fim do mês. */
export function vencimento(diaLinha: number | null, diaPadrao: number, m: AnoMes): Date {
  const dia = diaLinha && diaLinha > 0 ? diaLinha : diaPadrao;
  return dataDb(m.ano, m.mes, diaNoMes(m.ano, m.mes, dia));
}

// --- Planilha ----------------------------------------------------------------------

export type Celula = {
  valor: Decimal | null;
  pago: boolean;
  pagoEm: Date | null;
  vencido: boolean;
  vencimento: Date | null;
  editavel: boolean;
  visivel: boolean;
  doPadrao: boolean;
};

/** Soma de resultados (receitas − despesas) de todos os meses antes do ano: o saldo inicial do ano. */
async function saldoAnterior(db: DbOuTx, ano: number): Promise<Decimal> {
  const valores = await db.valorMensalPessoal.findMany({
    where: { ano: { lt: ano }, linha: { sistema: null } },
    select: { valor: true, linha: { select: { grupo: true } } },
  });
  const pj = await db.receitaPessoalPJ.aggregate({ where: { ano: { lt: ano } }, _sum: { valor: true } });
  let saldo = dec(pj._sum.valor);
  for (const v of valores) saldo = v.linha.grupo === "RECEITA" ? saldo.plus(dec(v.valor)) : saldo.minus(dec(v.valor));
  return saldo;
}

/** Planilha anual: linhas por grupo com as 12 células, totais, resultado e saldo acumulado. */
export async function planilhaDoAno(db: DbOuTx, ano: number, ctx: Ctx) {
  await garantirLinhaSalario(db);
  // Anos além do alcance já materializado recebem o valor padrão nos meses vazios.
  if (ano > limitePadrao(ctx.agora).ano) {
    const comPadrao = await db.linhaPessoal.findMany({ where: { valorPadrao: { not: null }, sistema: null } });
    for (const l of comPadrao) await aplicarPadrao(db, l, { ano, mes: 1 }, { ano, mes: 12 }, ctx);
  }
  const [linhas, valores, pj, config] = await Promise.all([
    db.linhaPessoal.findMany({ orderBy: [{ ordem: "asc" }, { id: "asc" }] }),
    db.valorMensalPessoal.findMany({ where: { ano } }),
    db.receitaPessoalPJ.groupBy({ by: ["mes"], where: { ano }, _sum: { valor: true } }),
    obterConfiguracao(db),
  ]);
  const hojeDia = hoje(ctx.agora);
  const valorDe = new Map(valores.map((v) => [`${v.linhaId}-${v.mes}`, v]));
  const salarioMes = new Map(pj.map((p) => [p.mes, dec(p._sum.valor)]));

  const montar = (l: (typeof linhas)[number]) => {
    const celulas: Celula[] = MESES.map((mes) => {
      const m = { ano, mes };
      const visivel = linhaVisivel(l, m);
      if (l.sistema === SISTEMA_SALARIO) {
        const v = salarioMes.get(mes) ?? null;
        return { valor: v, pago: false, pagoEm: null, vencido: false, vencimento: null, editavel: false, visivel: true, doPadrao: false };
      }
      const v = valorDe.get(`${l.id}-${mes}`);
      const venc = l.grupo === "DESPESA" ? vencimento(l.diaVencimento, config.diaVencimentoPadrao, m) : null;
      const vencido = !!(v && venc && !v.pago && compararDia(hojeDia, { ano, mes, dia: venc.getUTCDate() }) > 0);
      return {
        valor: v ? dec(v.valor) : null,
        pago: v?.pago ?? false,
        pagoEm: v?.pagoEm ?? null,
        vencido,
        vencimento: venc,
        editavel: visivel && mesEditavel(m, ctx.agora),
        visivel,
        doPadrao: v?.doPadrao ?? false,
      };
    });
    return { ...l, celulas };
  };

  // Linha encerrada antes do ano não aparece; linha criada depois aparece vazia.
  const doAno = linhas.filter((l) => linhaVisivel(l, { ano, mes: 1 }) || valores.some((v) => v.linhaId === l.id));
  const despesas = doAno.filter((l) => l.grupo === "DESPESA").map(montar);
  const receitas = doAno.filter((l) => l.grupo === "RECEITA").map(montar);

  const totalDespesas = MESES.map((_, i) => soma(despesas.map((l) => l.celulas[i].valor ?? 0)));
  const totalReceitas = MESES.map((_, i) => soma(receitas.map((l) => l.celulas[i].valor ?? 0)));
  const resultado = MESES.map((_, i) => totalReceitas[i].minus(totalDespesas[i]));
  const inicial = await saldoAnterior(db, ano);
  let acc = inicial;
  const saldoAcumulado = resultado.map((r) => (acc = acc.plus(r)));

  return {
    ano,
    despesas,
    receitas,
    totalDespesas,
    totalReceitas,
    resultado,
    saldoInicial: inicial,
    saldoAcumulado,
    inicioJanela: inicioJanela(ctx.agora),
    diaVencimentoPadrao: config.diaVencimentoPadrao,
  };
}

/** Percentual de uma despesa no total de despesas do mês (ex.: 240 / 6.000 = 4%). */
export function percentual(valor: Decimal | null, total: Decimal): string {
  if (!valor || total.eq(0)) return "";
  const p = valor.div(total).times(100);
  return `${p.toDecimalPlaces(p.lt(10) ? 1 : 0).toString().replace(".", ",")}%`;
}

// --- Visões mensais e Painel ---------------------------------------------------------

type Planilha = Awaited<ReturnType<typeof planilhaDoAno>>;

export type StatusDespesaMes = "PAGO" | "PENDENTE" | "VENCIDO";

export type DespesaDoMes = {
  linhaId: number;
  descricao: string;
  tipoOrigem: string;
  valor: Decimal;
  pago: boolean;
  pagoEm: Date | null;
  vencido: boolean;
  vencimento: Date | null;
  editavel: boolean;
  doPadrao: boolean;
  status: StatusDespesaMes;
};

export function statusDespesaMes(d: { pago: boolean; vencido: boolean }): StatusDespesaMes {
  return d.pago ? "PAGO" : d.vencido ? "VENCIDO" : "PENDENTE";
}

function despesasDoMesDe(p: Planilha, m: AnoMes): DespesaDoMes[] {
  const i = m.mes - 1;
  return p.despesas
    .filter((l) => l.celulas[i].valor !== null)
    .map((l) => {
      const c = l.celulas[i];
      return {
        linhaId: l.id,
        descricao: l.descricao,
        tipoOrigem: l.tipoOrigem,
        valor: c.valor!,
        pago: c.pago,
        pagoEm: c.pagoEm,
        vencido: c.vencido,
        vencimento: c.vencimento,
        editavel: c.editavel,
        doPadrao: c.doPadrao,
        status: statusDespesaMes(c),
      };
    });
}

/** Despesas com valor no mês, com vencimento e status, para a aba Despesas do mês. */
export async function despesasDoMes(db: DbOuTx, m: AnoMes, ctx: Ctx) {
  return despesasDoMesDe(await planilhaDoAno(db, m.ano, ctx), m);
}

export type PainelPessoal = {
  mes: AnoMes;
  totalDespesas: Decimal;
  totalReceitas: Decimal;
  resultado: Decimal;
  saldoAcumulado: Decimal;
  totalNasContas: Decimal;
  pagas: Decimal;
  pendentes: Decimal;
  quantidadePendentes: number;
  alertas: DespesaDoMes[];
  contas: Awaited<ReturnType<typeof listarContasPessoais>>;
};

/** Números do Painel: mês corrente da planilha, alertas de vencimento e Contas pessoais. */
export async function painelPessoal(db: DbOuTx, ctx: Ctx): Promise<PainelPessoal> {
  const mes = mesDe(hoje(ctx.agora));
  const [p, contas, totalContas] = await Promise.all([
    planilhaDoAno(db, mes.ano, ctx),
    listarContasPessoais(db),
    totalNasContas(db),
  ]);
  const i = mes.mes - 1;
  const despesas = despesasDoMesDe(p, mes);
  const pagas = soma(despesas.filter((d) => d.pago).map((d) => d.valor));
  const pendentes = soma(despesas.filter((d) => !d.pago).map((d) => d.valor));
  const hojeDia = hoje(ctx.agora);
  const limite = diaDeDb(new Date(Date.UTC(hojeDia.ano, hojeDia.mes - 1, hojeDia.dia + 5)));
  const alertas = despesas.filter((d) => {
    if (d.pago || !d.vencimento) return false;
    const venc = diaDeDb(d.vencimento);
    return compararDia(venc, hojeDia) < 0 || (compararDia(venc, hojeDia) >= 0 && compararDia(venc, limite) <= 0);
  });
  return {
    mes,
    totalDespesas: p.totalDespesas[i],
    totalReceitas: p.totalReceitas[i],
    resultado: p.resultado[i],
    saldoAcumulado: p.saldoAcumulado[i],
    totalNasContas: totalContas,
    pagas,
    pendentes,
    quantidadePendentes: despesas.filter((d) => !d.pago).length,
    alertas,
    contas,
  };
}
