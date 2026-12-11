import type { Db, DbOuTx } from "@/lib/db";
import {
  type AnoMes,
  compararDia,
  compararMes,
  dataDb,
  diaDeDb,
  diaNoMes,
  hoje,
  mesDe,
  ultimoDiaDoMes,
} from "@/lib/datas";
import { type Decimal, dec } from "@/lib/dinheiro";
import { falhar } from "@/lib/erros";
import type { Periodicidade } from "@/generated/prisma/enums";
import { type Ctx, exigirSaldosNaoNegativos, novoGrupo, obterPrincipal, travarContas } from "./contas";

// --- Categorias --------------------------------------------------------------

export async function listarCategorias(db: DbOuTx, apenasAtivas = false) {
  return db.categoria.findMany({ where: apenasAtivas ? { ativa: true } : {}, orderBy: { nome: "asc" } });
}

export async function criarCategoria(db: DbOuTx, nome: string) {
  const n = nome?.trim();
  if (!n) falhar("Informe o nome da categoria.");
  if (await db.categoria.findUnique({ where: { nome: n } })) falhar("Já existe uma categoria com esse nome.");
  return db.categoria.create({ data: { nome: n } });
}

export async function editarCategoria(db: DbOuTx, id: number, dados: { nome: string; ativa: boolean }) {
  const n = dados.nome?.trim();
  if (!n) falhar("Informe o nome da categoria.");
  const outra = await db.categoria.findUnique({ where: { nome: n } });
  if (outra && outra.id !== id) falhar("Já existe uma categoria com esse nome.");
  return db.categoria.update({ where: { id }, data: { nome: n, ativa: dados.ativa } });
}

// --- Despesas recorrentes (modelos) -------------------------------------------

export type DadosModelo = {
  descricao: string;
  categoriaId: number | null;
  valor: Decimal;
  diaVencimento: number;
  periodicidade: Periodicidade;
  inicio: Date;
  fim: Date | null;
  ativa: boolean;
};

function validarModelo(d: DadosModelo) {
  if (!d.descricao?.trim()) falhar("Informe a descrição.");
  if (d.valor.lte(0)) falhar("O valor deve ser maior que zero.");
  if (!Number.isInteger(d.diaVencimento) || d.diaVencimento < 1 || d.diaVencimento > 31) {
    falhar("Dia de vencimento: informe um número de 1 a 31.");
  }
  if (d.periodicidade !== "MENSAL" && d.periodicidade !== "ANUAL") falhar("Periodicidade inválida.");
  if (d.fim && d.fim < d.inicio) falhar("A data de término deve ser posterior à de início.");
}

export async function criarModelo(db: DbOuTx, d: DadosModelo, ctx: Ctx) {
  validarModelo(d);
  return db.despesaModelo.create({
    data: { ...d, descricao: d.descricao.trim(), valor: d.valor.toFixed(2), createdBy: ctx.usuarioId, updatedBy: ctx.usuarioId },
  });
}

/** Editar o modelo só afeta as ocorrências ainda não geradas. Inativar não mexe nas geradas. */
export async function editarModelo(db: DbOuTx, id: number, d: DadosModelo, ctx: Ctx) {
  validarModelo(d);
  return db.despesaModelo.update({
    where: { id },
    data: { ...d, descricao: d.descricao.trim(), valor: d.valor.toFixed(2), updatedBy: ctx.usuarioId },
  });
}

export async function listarModelos(db: DbOuTx) {
  return db.despesaModelo.findMany({ orderBy: [{ ativa: "desc" }, { descricao: "asc" }], include: { categoria: true } });
}

/** O modelo gera ocorrência no mês? (mensal: todo mês no período; anual: só no mês da data de início). */
export function geraNoMes(
  m: { periodicidade: Periodicidade; inicio: Date; fim: Date | null; ativa: boolean },
  alvo: AnoMes,
): boolean {
  if (!m.ativa) return false;
  const ini = mesDe(diaDeDb(m.inicio));
  if (compararMes(alvo, ini) < 0) return false;
  if (m.fim && compararMes(alvo, mesDe(diaDeDb(m.fim))) > 0) return false;
  return m.periodicidade === "MENSAL" || alvo.mes === ini.mes;
}

/** Gera as ocorrências do mês, sem duplicar (chave única por modelo, ano e mês). */
export async function gerarDespesasDoMes(db: DbOuTx, alvo: AnoMes, ctx: Ctx): Promise<number> {
  const modelos = await db.despesaModelo.findMany({
    where: {
      ativa: true,
      inicio: { lte: dataDb(alvo.ano, alvo.mes, ultimoDiaDoMes(alvo.ano, alvo.mes)) },
      OR: [{ fim: null }, { fim: { gte: dataDb(alvo.ano, alvo.mes, 1) } }],
    },
  });
  const novos = modelos.filter((m) => geraNoMes(m, alvo));
  if (!novos.length) return 0;
  const r = await db.despesa.createMany({
    data: novos.map((m) => ({
      modeloId: m.id,
      ano: alvo.ano,
      mes: alvo.mes,
      descricao: m.descricao,
      categoriaId: m.categoriaId,
      valor: m.valor,
      vencimento: dataDb(alvo.ano, alvo.mes, diaNoMes(alvo.ano, alvo.mes, m.diaVencimento)),
      createdBy: ctx.usuarioId,
      updatedBy: ctx.usuarioId,
    })),
    skipDuplicates: true,
  });
  return r.count;
}

// --- Ocorrências ----------------------------------------------------------------

export async function criarDespesaAvulsa(
  db: DbOuTx,
  d: { descricao: string; categoriaId: number | null; valor: Decimal; vencimento: Date },
  ctx: Ctx,
) {
  if (!d.descricao?.trim()) falhar("Informe a descrição.");
  if (d.valor.lte(0)) falhar("O valor deve ser maior que zero.");
  const v = diaDeDb(d.vencimento);
  return db.despesa.create({
    data: {
      ano: v.ano,
      mes: v.mes,
      descricao: d.descricao.trim(),
      categoriaId: d.categoriaId,
      valor: d.valor.toFixed(2),
      vencimento: d.vencimento,
      createdBy: ctx.usuarioId,
      updatedBy: ctx.usuarioId,
    },
  });
}

/** Edita uma despesa pendente (valor, vencimento, descrição, categoria). */
export async function editarDespesa(
  db: DbOuTx,
  id: number,
  d: { descricao: string; categoriaId: number | null; valor: Decimal; vencimento: Date },
  ctx: Ctx,
) {
  const atual = await db.despesa.findUniqueOrThrow({ where: { id } });
  if (atual.status !== "PENDENTE") falhar("Só despesas pendentes podem ser editadas.");
  if (!d.descricao?.trim()) falhar("Informe a descrição.");
  if (d.valor.lte(0)) falhar("O valor deve ser maior que zero.");
  const v = diaDeDb(d.vencimento);
  if (atual.modeloId && (v.ano !== atual.ano || v.mes !== atual.mes)) {
    falhar("O vencimento de uma despesa recorrente deve continuar no mesmo mês.");
  }
  return db.despesa.update({
    where: { id },
    data: {
      ano: v.ano,
      mes: v.mes,
      descricao: d.descricao.trim(),
      categoriaId: d.categoriaId,
      valor: d.valor.toFixed(2),
      vencimento: d.vencimento,
      updatedBy: ctx.usuarioId,
    },
  });
}

export async function excluirDespesaAvulsa(db: DbOuTx, id: number) {
  const atual = await db.despesa.findUniqueOrThrow({ where: { id } });
  if (atual.modeloId) falhar("Despesas recorrentes não são excluídas: cancele a ocorrência.");
  if (atual.status === "PAGO") falhar("Despesa paga não pode ser excluída. Corrija o pagamento antes.");
  await db.despesa.delete({ where: { id } });
}

export async function cancelarDespesa(db: DbOuTx, id: number, ctx: Ctx) {
  const atual = await db.despesa.findUniqueOrThrow({ where: { id } });
  if (atual.status !== "PENDENTE") falhar("Só despesas pendentes podem ser canceladas.");
  return db.despesa.update({ where: { id }, data: { status: "CANCELADO", updatedBy: ctx.usuarioId } });
}

export async function reativarDespesa(db: DbOuTx, id: number, ctx: Ctx) {
  const atual = await db.despesa.findUniqueOrThrow({ where: { id } });
  if (atual.status !== "CANCELADO") falhar("Só despesas canceladas podem ser reativadas.");
  return db.despesa.update({ where: { id }, data: { status: "PENDENTE", updatedBy: ctx.usuarioId } });
}

/** Paga a despesa com o saldo principal. Recusa saldo insuficiente e pagamento repetido. */
export async function pagarDespesa(db: Db, id: number, data: Date, ctx: Ctx) {
  if (compararDia(diaDeDb(data), hoje(ctx.agora)) > 0) falhar("A data do pagamento não pode ser futura.");
  return db.$transaction(async (tx) => {
    const principal = await obterPrincipal(tx);
    await travarContas(tx, [principal.id]);
    const d = await tx.despesa.findUniqueOrThrow({ where: { id } });
    if (d.status === "PAGO") falhar("Esta despesa já foi paga.");
    if (d.status === "CANCELADO") falhar("Esta despesa está cancelada.");
    await tx.movimentacao.create({
      data: {
        grupo: novoGrupo(),
        contaId: principal.id,
        data,
        valor: dec(d.valor).negated().toFixed(2),
        tipo: "PAGAMENTO_DESPESA",
        descricao: d.descricao,
        categoriaId: d.categoriaId,
        despesaId: d.id,
        createdBy: ctx.usuarioId,
        updatedBy: ctx.usuarioId,
      },
    });
    await tx.despesa.update({ where: { id }, data: { status: "PAGO", pagoEm: data, updatedBy: ctx.usuarioId } });
    await exigirSaldosNaoNegativos(tx, [principal.id]);
  });
}

export type Destaque = "VENCIDA" | "PROXIMA" | null;

/** Destaque visual: vencida (passou do vencimento) ou próxima (vence em até 5 dias). */
export function destaque(d: { status: string; vencimento: Date }, agora: Date): Destaque {
  if (d.status !== "PENDENTE") return null;
  const h = hoje(agora);
  const v = diaDeDb(d.vencimento);
  if (compararDia(v, h) < 0) return "VENCIDA";
  const limite = new Date(Date.UTC(h.ano, h.mes - 1, h.dia + 5));
  return d.vencimento <= limite ? "PROXIMA" : null;
}

export async function listarDespesasDoMes(db: DbOuTx, m: AnoMes, agora: Date) {
  const lista = await db.despesa.findMany({
    where: { ano: m.ano, mes: m.mes },
    orderBy: [{ vencimento: "asc" }, { id: "asc" }],
    include: { categoria: true, movimentacao: true },
  });
  return lista.map((d) => ({ ...d, destaque: destaque(d, agora) }));
}
