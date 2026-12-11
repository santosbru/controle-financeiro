import type { DbOuTx } from "@/lib/db";
import { type AnoMes, dataDb, hoje, mesDe, ultimoDiaDoMes } from "@/lib/datas";
import { type Decimal, dec, soma } from "@/lib/dinheiro";
import type { TipoMovimentacao } from "@/generated/prisma/enums";
import { obterPrincipal, saldosPorConta } from "./contas";

export const TIPO_LABEL: Record<TipoMovimentacao, string> = {
  FATURAMENTO: "Recebimento de faturamento",
  OUTRA_RECEITA: "Outra receita",
  PAGAMENTO_DESPESA: "Pagamento de despesa",
  TRANSF_CAIXINHA: "Transferência (caixinha)",
  TRANSF_PESSOAL: "Transferência para o pessoal",
  AJUSTE: "Ajuste",
};

export type FiltroExtrato = {
  de?: Date | null;
  ate?: Date | null;
  tipo?: TipoMovimentacao | null;
  categoriaId?: number | null;
  texto?: string | null;
};

/**
 * Extrato de uma conta (padrão: principal). O saldo acumulado é calculado sobre todas as
 * movimentações em ordem (data, id); os filtros só escolhem quais linhas aparecem.
 */
export async function extrato(db: DbOuTx, filtro: FiltroExtrato = {}, contaId?: number) {
  const id = contaId ?? (await obterPrincipal(db)).id;
  const movs = await db.movimentacao.findMany({
    where: { contaId: id },
    orderBy: [{ data: "asc" }, { id: "asc" }],
    include: { categoria: true },
  });
  let saldo = dec(0);
  const linhas = movs.map((m) => {
    saldo = saldo.plus(dec(m.valor));
    return { ...m, saldoApos: saldo };
  });
  const texto = filtro.texto?.trim().toLowerCase();
  const visiveis = linhas.filter(
    (l) =>
      (!filtro.de || l.data >= filtro.de) &&
      (!filtro.ate || l.data <= filtro.ate) &&
      (!filtro.tipo || l.tipo === filtro.tipo) &&
      (!filtro.categoriaId || l.categoriaId === filtro.categoriaId) &&
      (!texto || l.descricao.toLowerCase().includes(texto) || (l.observacao ?? "").toLowerCase().includes(texto)),
  );
  return { contaId: id, saldoAtual: saldo, linhas: visiveis };
}

/** Lista de lançamentos (todas as contas), agrupados pelo grupo, para a tela de movimentações. */
export async function listarLancamentosDoMes(db: DbOuTx, m: AnoMes) {
  const movs = await db.movimentacao.findMany({
    where: { data: { gte: dataDb(m.ano, m.mes, 1), lte: dataDb(m.ano, m.mes, ultimoDiaDoMes(m.ano, m.mes)) } },
    orderBy: [{ data: "desc" }, { id: "desc" }],
    include: { conta: true, categoria: true },
  });
  const grupos = new Map<string, typeof movs>();
  for (const mv of movs) grupos.set(mv.grupo, [...(grupos.get(mv.grupo) ?? []), mv]);
  return [...grupos.entries()].map(([grupo, itens]) => ({ grupo, itens, principal: itens[0] }));
}

/** Números do painel da PJ: saldo principal, caixinhas e receitas do mês corrente (regime de caixa). */
export async function painelPJ(db: DbOuTx, agora: Date) {
  const principal = await obterPrincipal(db);
  const saldos = await saldosPorConta(db);
  const caixinhas = await db.conta.findMany({ where: { tipo: "CAIXINHA", ativa: true }, orderBy: { nome: "asc" } });
  const m = mesDe(hoje(agora));
  const receitas = await db.movimentacao.findMany({
    where: {
      contaId: principal.id,
      tipo: { in: ["FATURAMENTO", "OUTRA_RECEITA"] },
      data: { gte: dataDb(m.ano, m.mes, 1), lte: dataDb(m.ano, m.mes, ultimoDiaDoMes(m.ano, m.mes)) },
    },
    select: { valor: true },
  });
  const listaCaixinhas = caixinhas.map((c) => ({ ...c, saldo: saldos.get(c.id) ?? dec(0) }));
  const totalCaixinhas: Decimal = soma(listaCaixinhas.map((c) => c.saldo));
  return {
    saldoPrincipal: saldos.get(principal.id) ?? dec(0),
    caixinhas: listaCaixinhas,
    totalCaixinhas,
    receitasDoMes: soma(receitas.map((r) => r.valor)),
    mes: m,
  };
}
