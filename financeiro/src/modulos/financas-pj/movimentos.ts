import type { Db, DbOuTx, Tx } from "@/lib/db";
import { compararDia, diaDeDb, hoje, mesDe, mesmoMes } from "@/lib/datas";
import { type Decimal, dec, formatarBRL } from "@/lib/dinheiro";
import { falhar } from "@/lib/erros";
import type { TipoMovimentacao } from "@/generated/prisma/enums";
import {
  type Ctx,
  exigirSaldosNaoNegativos,
  novoGrupo,
  obterPrincipal,
  saldoConta,
  travarContas,
} from "./contas";

// --- Outras receitas -----------------------------------------------------------

export async function lancarOutraReceita(
  db: Db,
  d: { descricao: string; categoriaId: number | null; valor: Decimal; data: Date; observacao?: string | null },
  ctx: Ctx,
) {
  if (!d.descricao?.trim()) falhar("Informe a descrição.");
  if (d.valor.lte(0)) falhar("O valor deve ser maior que zero.");
  if (compararDia(diaDeDb(d.data), hoje(ctx.agora)) > 0) falhar("A data de recebimento não pode ser futura.");
  const principal = await obterPrincipal(db);
  return db.movimentacao.create({
    data: {
      grupo: novoGrupo(),
      contaId: principal.id,
      data: d.data,
      valor: d.valor.toFixed(2),
      tipo: "OUTRA_RECEITA",
      descricao: d.descricao.trim(),
      categoriaId: d.categoriaId,
      observacao: d.observacao?.trim() || null,
      createdBy: ctx.usuarioId,
      updatedBy: ctx.usuarioId,
    },
  });
}

// --- Caixinhas -----------------------------------------------------------------

export async function listarCaixinhas(db: DbOuTx) {
  const contas = await db.conta.findMany({ where: { tipo: "CAIXINHA" }, orderBy: [{ ativa: "desc" }, { nome: "asc" }] });
  return Promise.all(contas.map(async (c) => ({ ...c, saldo: await saldoConta(db, c.id) })));
}

export async function criarCaixinha(db: DbOuTx, d: { nome: string; descricao?: string | null }, ctx: Ctx) {
  if (!d.nome?.trim()) falhar("Informe o nome da caixinha.");
  return db.conta.create({
    data: {
      tipo: "CAIXINHA",
      nome: d.nome.trim(),
      descricao: d.descricao?.trim() || null,
      createdBy: ctx.usuarioId,
      updatedBy: ctx.usuarioId,
    },
  });
}

export async function editarCaixinha(
  db: Db,
  id: number,
  d: { nome: string; descricao?: string | null; ativa: boolean },
  ctx: Ctx,
) {
  if (!d.nome?.trim()) falhar("Informe o nome da caixinha.");
  return db.$transaction(async (tx) => {
    const c = await tx.conta.findUniqueOrThrow({ where: { id } });
    if (c.tipo !== "CAIXINHA") falhar("Conta inválida.");
    if (!d.ativa && c.ativa) {
      await travarContas(tx, [id]);
      if (!(await saldoConta(tx, id)).eq(0)) falhar("Caixinha com saldo não pode ser inativada. Transfira o saldo antes.");
    }
    return tx.conta.update({
      where: { id },
      data: { nome: d.nome.trim(), descricao: d.descricao?.trim() || null, ativa: d.ativa, updatedBy: ctx.usuarioId },
    });
  });
}

export async function excluirCaixinha(db: Db, id: number) {
  return db.$transaction(async (tx) => {
    const c = await tx.conta.findUniqueOrThrow({ where: { id } });
    if (c.tipo !== "CAIXINHA") falhar("Conta inválida.");
    await travarContas(tx, [id]);
    if (!(await saldoConta(tx, id)).eq(0)) falhar("Caixinha com saldo não pode ser excluída. Transfira o saldo antes.");
    if (await tx.movimentacao.count({ where: { contaId: id } })) {
      falhar("Esta caixinha tem histórico de movimentações: inative-a em vez de excluir.");
    }
    await tx.conta.delete({ where: { id } });
  });
}

// --- Transferências --------------------------------------------------------------

/** Transfere entre o principal e uma caixinha (nos dois sentidos). */
export async function transferirEntreContas(
  db: Db,
  d: { origemId: number; destinoId: number; valor: Decimal; data: Date; descricao?: string | null },
  ctx: Ctx,
) {
  if (d.valor.lte(0)) falhar("O valor deve ser maior que zero.");
  if (d.origemId === d.destinoId) falhar("Origem e destino devem ser diferentes.");
  if (compararDia(diaDeDb(d.data), hoje(ctx.agora)) > 0) falhar("A data não pode ser futura.");
  return db.$transaction(async (tx) => {
    await travarContas(tx, [d.origemId, d.destinoId]);
    const [o, de] = await Promise.all([
      tx.conta.findUniqueOrThrow({ where: { id: d.origemId } }),
      tx.conta.findUniqueOrThrow({ where: { id: d.destinoId } }),
    ]);
    if (!o.ativa || !de.ativa) falhar("Caixinha inativa não recebe nem envia transferências.");
    if (o.tipo === de.tipo) falhar("A transferência deve ser entre o saldo principal e uma caixinha.");
    const grupo = novoGrupo();
    const descricao = d.descricao?.trim() || `Transferência ${o.nome} → ${de.nome}`;
    const base = { grupo, data: d.data, tipo: "TRANSF_CAIXINHA" as const, descricao, createdBy: ctx.usuarioId, updatedBy: ctx.usuarioId };
    await tx.movimentacao.create({ data: { ...base, contaId: o.id, valor: d.valor.negated().toFixed(2) } });
    await tx.movimentacao.create({ data: { ...base, contaId: de.id, valor: d.valor.toFixed(2) } });
    await exigirSaldosNaoNegativos(tx, [o.id]);
    return grupo;
  });
}

/** Valor que entra na linha Salário para uma movimentação de transferência ao pessoal. */
function receitaDe(valorMov: Decimal): Decimal {
  return valorMov.negated();
}

async function gravarReceitaPessoal(tx: Tx, movId: number, data: Date, valorMov: Decimal) {
  const d = diaDeDb(data);
  await tx.receitaPessoalPJ.upsert({
    where: { movimentacaoId: movId },
    create: { movimentacaoId: movId, ano: d.ano, mes: d.mes, valor: receitaDe(valorMov).toFixed(2) },
    update: { ano: d.ano, mes: d.mes, valor: receitaDe(valorMov).toFixed(2) },
  });
}

/** Transfere do principal ou de uma caixinha para o pessoal: gera a receita na linha Salário. */
export async function transferirParaPessoal(
  db: Db,
  d: { origemId: number; valor: Decimal; data: Date; descricao?: string | null },
  ctx: Ctx,
) {
  if (d.valor.lte(0)) falhar("O valor deve ser maior que zero.");
  if (compararDia(diaDeDb(d.data), hoje(ctx.agora)) > 0) falhar("A data não pode ser futura.");
  return db.$transaction(async (tx) => {
    await travarContas(tx, [d.origemId]);
    const o = await tx.conta.findUniqueOrThrow({ where: { id: d.origemId } });
    if (!o.ativa) falhar("Caixinha inativa não envia transferências.");
    const valorMov = d.valor.negated();
    const mov = await tx.movimentacao.create({
      data: {
        grupo: novoGrupo(),
        contaId: o.id,
        data: d.data,
        valor: valorMov.toFixed(2),
        tipo: "TRANSF_PESSOAL",
        descricao: d.descricao?.trim() || `Pagamento pessoal (${o.nome})`,
        createdBy: ctx.usuarioId,
        updatedBy: ctx.usuarioId,
      },
    });
    await gravarReceitaPessoal(tx, mov.id, d.data, valorMov);
    await exigirSaldosNaoNegativos(tx, [o.id]);
    return mov;
  });
}

// --- Correção de lançamentos -------------------------------------------------------

const EDITAVEIS: TipoMovimentacao[] = ["OUTRA_RECEITA", "PAGAMENTO_DESPESA", "TRANSF_CAIXINHA", "TRANSF_PESSOAL", "AJUSTE"];

async function carregarGrupo(tx: Tx, grupo: string) {
  const movs = await tx.movimentacao.findMany({ where: { grupo }, orderBy: { id: "asc" } });
  if (!movs.length) falhar("Lançamento não encontrado.");
  return movs;
}

function sinal(v: Decimal): number {
  return v.isNegative() ? -1 : 1;
}

function exigirMesCorrente(data: Date, agora: Date) {
  if (!mesmoMes(mesDe(diaDeDb(data)), mesDe(hoje(agora)))) {
    falhar("Lançamentos de meses anteriores são somente leitura: use um lançamento de ajuste.");
  }
}

/** Corrigir um lançamento de caixinha inativa deixaria saldo fora do painel. Chamar depois de travar as contas. */
async function exigirContasAtivas(tx: Tx, contaIds: number[]) {
  const inativa = await tx.conta.findFirst({ where: { id: { in: contaIds }, ativa: false } });
  if (inativa) falhar(`A caixinha "${inativa.nome}" está inativa. Reative-a antes de corrigir este lançamento.`);
}

/**
 * Valor do lançamento original somado aos ajustes dele. Basta uma das contas: nas transferências
 * com duas pontas os valores são espelhados.
 */
async function valorComAjustes(tx: Tx, grupo: string): Promise<Decimal> {
  const [original] = await carregarGrupo(tx, grupo);
  const r = await tx.movimentacao.aggregate({
    where: { contaId: original.contaId, OR: [{ grupo }, { ajusteDeGrupo: grupo }] },
    _sum: { valor: true },
  });
  return dec(r._sum.valor).times(sinal(dec(original.valor)));
}

/** Recusa a operação (desfaz a transação) se os ajustes passarem do valor do lançamento. */
async function exigirLimiteDoAjuste(tx: Tx, grupo: string, valorAntes: Decimal) {
  if ((await valorComAjustes(tx, grupo)).lt(0)) {
    falhar(`O ajuste deixaria o lançamento abaixo de zero. Valor atual do lançamento, com os ajustes: ${formatarBRL(valorAntes)}.`);
  }
}

/** É uma transferência ao pessoal (ou ajuste de uma)? */
async function afetaSalario(tx: Tx, mov: { tipo: TipoMovimentacao; ajusteDeGrupo: string | null }) {
  if (mov.tipo === "TRANSF_PESSOAL") return true;
  if (mov.tipo === "AJUSTE" && mov.ajusteDeGrupo) {
    const orig = await tx.movimentacao.findFirst({ where: { grupo: mov.ajusteDeGrupo } });
    return orig?.tipo === "TRANSF_PESSOAL";
  }
  return false;
}

/**
 * Edita um lançamento do mês corrente (valor absoluto, data no mês corrente, descrição, categoria),
 * recalculando os saldos. Atualiza a despesa paga e a linha Salário quando for o caso.
 */
export async function editarLancamento(
  db: Db,
  grupo: string,
  d: { valor: Decimal; data: Date; descricao: string; categoriaId?: number | null },
  ctx: Ctx,
) {
  if (d.valor.lte(0)) falhar("O valor deve ser maior que zero.");
  if (!d.descricao?.trim()) falhar("Informe a descrição.");
  return db.$transaction(async (tx) => {
    const movs = await carregarGrupo(tx, grupo);
    const tipo = movs[0].tipo;
    if (!EDITAVEIS.includes(tipo)) falhar("Este tipo de lançamento não pode ser editado.");
    exigirMesCorrente(movs[0].data, ctx.agora);
    exigirMesCorrente(d.data, ctx.agora);
    if (compararDia(diaDeDb(d.data), hoje(ctx.agora)) > 0) falhar("A data não pode ser futura.");
    await travarContas(tx, movs.map((m) => m.contaId));
    await exigirContasAtivas(tx, movs.map((m) => m.contaId));
    const ajustado = movs[0].ajusteDeGrupo;
    const valorAntes = ajustado ? await valorComAjustes(tx, ajustado) : null;
    for (const m of movs) {
      const novoValor = d.valor.times(sinal(dec(m.valor)));
      await tx.movimentacao.update({
        where: { id: m.id },
        data: {
          valor: novoValor.toFixed(2),
          data: d.data,
          descricao: d.descricao.trim(),
          ...(d.categoriaId !== undefined && (tipo === "OUTRA_RECEITA" || tipo === "PAGAMENTO_DESPESA")
            ? { categoriaId: d.categoriaId }
            : {}),
          updatedBy: ctx.usuarioId,
        },
      });
      if (m.despesaId) {
        await tx.despesa.update({
          where: { id: m.despesaId },
          data: { valor: d.valor.toFixed(2), pagoEm: d.data, updatedBy: ctx.usuarioId },
        });
      }
      if (await afetaSalario(tx, m)) await gravarReceitaPessoal(tx, m.id, d.data, novoValor);
    }
    if (ajustado && valorAntes) await exigirLimiteDoAjuste(tx, ajustado, valorAntes);
    await exigirSaldosNaoNegativos(tx, movs.map((m) => m.contaId));
  });
}

/** Exclui um lançamento do mês corrente. Pagamento volta a Pendente; recebimento volta a Aguardando. */
export async function excluirLancamento(db: Db, grupo: string, ctx: Ctx) {
  return db.$transaction(async (tx) => {
    const movs = await carregarGrupo(tx, grupo);
    exigirMesCorrente(movs[0].data, ctx.agora);
    if (await tx.movimentacao.count({ where: { ajusteDeGrupo: grupo } })) {
      falhar("Este lançamento tem ajustes vinculados: exclua os ajustes antes.");
    }
    await travarContas(tx, movs.map((m) => m.contaId));
    await exigirContasAtivas(tx, movs.map((m) => m.contaId));
    const ajustado = movs[0].ajusteDeGrupo;
    const valorAntes = ajustado ? await valorComAjustes(tx, ajustado) : null;
    for (const m of movs) {
      await tx.movimentacao.delete({ where: { id: m.id } });
      if (m.despesaId) {
        await tx.despesa.update({ where: { id: m.despesaId }, data: { status: "PENDENTE", pagoEm: null, updatedBy: ctx.usuarioId } });
      }
      if (m.faturamentoId) {
        await tx.faturamento.update({ where: { id: m.faturamentoId }, data: { recebidoEm: null, updatedBy: ctx.usuarioId } });
      }
    }
    if (ajustado && valorAntes) await exigirLimiteDoAjuste(tx, ajustado, valorAntes);
    await exigirSaldosNaoNegativos(tx, movs.map((m) => m.contaId));
  });
}

/**
 * Lançamento de ajuste (no mês atual) para corrigir um lançamento de mês anterior.
 * `diferenca` é a correção no valor do lançamento original: positiva aumenta, negativa diminui.
 * O lançamento somado aos ajustes não pode ficar abaixo de zero; zerar anula o lançamento.
 * Ex.: pagamento lançado R$ 50 a menos -> diferença +50 (o saldo principal diminui R$ 50).
 */
export async function ajustarLancamento(
  db: Db,
  grupoOriginal: string,
  d: { diferenca: Decimal; descricao?: string | null },
  ctx: Ctx,
) {
  if (d.diferenca.eq(0)) falhar("Informe uma diferença diferente de zero.");
  return db.$transaction(async (tx) => {
    const movs = await carregarGrupo(tx, grupoOriginal);
    const tipo = movs[0].tipo;
    if (tipo === "AJUSTE") falhar("Ajuste o lançamento original, não o ajuste.");
    if (tipo === "FATURAMENTO") falhar("O recebimento do faturamento é sempre integral e não recebe ajuste.");
    if (mesmoMes(mesDe(diaDeDb(movs[0].data)), mesDe(hoje(ctx.agora)))) {
      falhar("Lançamentos do mês corrente são corrigidos por edição, não por ajuste.");
    }
    await travarContas(tx, movs.map((m) => m.contaId));
    await exigirContasAtivas(tx, movs.map((m) => m.contaId));
    const valorAntes = await valorComAjustes(tx, grupoOriginal);
    const grupo = novoGrupo();
    const h = hoje(ctx.agora);
    const data = new Date(Date.UTC(h.ano, h.mes - 1, h.dia));
    const descricao = d.descricao?.trim() || `Ajuste: ${movs[0].descricao}`;
    for (const m of movs) {
      const valor = d.diferenca.times(sinal(dec(m.valor)));
      const aj = await tx.movimentacao.create({
        data: {
          grupo,
          contaId: m.contaId,
          data,
          valor: valor.toFixed(2),
          tipo: "AJUSTE",
          descricao,
          categoriaId: m.categoriaId,
          ajusteDeGrupo: grupoOriginal,
          createdBy: ctx.usuarioId,
          updatedBy: ctx.usuarioId,
        },
      });
      // Ajuste de transferência ao pessoal entra na linha Salário do mês do ajuste.
      if (m.tipo === "TRANSF_PESSOAL") await gravarReceitaPessoal(tx, aj.id, data, valor);
    }
    await exigirLimiteDoAjuste(tx, grupoOriginal, valorAntes);
    await exigirSaldosNaoNegativos(tx, movs.map((m) => m.contaId));
    return grupo;
  });
}
