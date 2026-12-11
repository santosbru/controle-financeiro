import type { Db, DbOuTx, Tx } from "@/lib/db";
import { compararDia, diaDeDb, hoje } from "@/lib/datas";
import { type Decimal, dec, formatarBRL } from "@/lib/dinheiro";
import { falhar } from "@/lib/erros";
import type { TipoMovimentacaoContaPessoal } from "@/generated/prisma/enums";

export type Ctx = { usuarioId: number; agora: Date };

export type DadosConta = { nome: string; descricao?: string | null; ativa?: boolean };

export type DadosMovimentacao = {
  data: Date;
  valor: Decimal;
  tipo: TipoMovimentacaoContaPessoal;
  descricao?: string | null;
};

const TIPOS: TipoMovimentacaoContaPessoal[] = ["GUARDAR", "RESGATAR"];

function validarConta(d: DadosConta) {
  if (!d.nome?.trim()) falhar("Informe o nome da Conta.");
}

function validarMovimentacao(d: DadosMovimentacao, agora: Date) {
  if (!TIPOS.includes(d.tipo)) falhar("Tipo de movimentação inválido.");
  if (d.valor.lte(0)) falhar("O valor deve ser maior que zero.");
  if (compararDia(diaDeDb(d.data), hoje(agora)) > 0) falhar("A data não pode ser futura.");
}

/** Soma das movimentações da Conta: Guardar entra, Resgatar sai. */
export async function saldoContaPessoal(db: DbOuTx, contaId: number): Promise<Decimal> {
  const r = await db.movimentacaoContaPessoal.groupBy({
    by: ["tipo"],
    where: { contaId },
    _sum: { valor: true },
  });
  let saldo = dec(0);
  for (const x of r) {
    saldo = x.tipo === "GUARDAR" ? saldo.plus(dec(x._sum.valor)) : saldo.minus(dec(x._sum.valor));
  }
  return saldo;
}

export async function saldosContasPessoais(db: DbOuTx): Promise<Map<number, Decimal>> {
  const r = await db.movimentacaoContaPessoal.groupBy({
    by: ["contaId", "tipo"],
    _sum: { valor: true },
  });
  const saldos = new Map<number, Decimal>();
  for (const x of r) {
    const atual = saldos.get(x.contaId) ?? dec(0);
    saldos.set(x.contaId, x.tipo === "GUARDAR" ? atual.plus(dec(x._sum.valor)) : atual.minus(dec(x._sum.valor)));
  }
  return saldos;
}

/** Contas com saldo e histórico, das ativas para as inativas e por nome. */
export async function listarContasPessoais(db: DbOuTx) {
  const [contas, movimentacoes] = await Promise.all([
    db.contaPessoal.findMany({ orderBy: [{ ativa: "desc" }, { nome: "asc" }] }),
    db.movimentacaoContaPessoal.findMany({ orderBy: [{ data: "desc" }, { id: "desc" }] }),
  ]);
  const porConta = new Map<number, typeof movimentacoes>();
  for (const m of movimentacoes) {
    const lista = porConta.get(m.contaId) ?? [];
    lista.push(m);
    porConta.set(m.contaId, lista);
  }
  return contas.map((c) => {
    const movs = porConta.get(c.id) ?? [];
    let saldo = dec(0);
    for (const m of movs) saldo = m.tipo === "GUARDAR" ? saldo.plus(dec(m.valor)) : saldo.minus(dec(m.valor));
    return { ...c, saldo, movimentacoes: movs };
  });
}

export async function totalNasContas(db: DbOuTx): Promise<Decimal> {
  const saldos = await saldosContasPessoais(db);
  let total = dec(0);
  for (const s of saldos.values()) total = total.plus(s);
  return total;
}

export async function criarContaPessoal(db: DbOuTx, d: DadosConta, ctx: Ctx) {
  validarConta(d);
  return db.contaPessoal.create({
    data: {
      nome: d.nome.trim(),
      descricao: d.descricao?.trim() || null,
      createdBy: ctx.usuarioId,
      updatedBy: ctx.usuarioId,
    },
  });
}

export async function editarContaPessoal(db: Db, id: number, d: DadosConta, ctx: Ctx) {
  validarConta(d);
  const ativa = d.ativa ?? true;
  return db.$transaction(async (tx) => {
    const c = await tx.contaPessoal.findUniqueOrThrow({ where: { id } });
    if (!ativa && c.ativa) {
      await travarConta(tx, id);
      if (!(await saldoContaPessoal(tx, id)).eq(0)) {
        falhar("Conta com saldo não pode ser inativada. Resgate o saldo antes.");
      }
    }
    return tx.contaPessoal.update({
      where: { id },
      data: {
        nome: d.nome.trim(),
        descricao: d.descricao?.trim() || null,
        ativa,
        updatedBy: ctx.usuarioId,
      },
    });
  });
}

export async function excluirContaPessoal(db: Db, id: number) {
  return db.$transaction(async (tx) => {
    await travarConta(tx, id);
    if (!(await saldoContaPessoal(tx, id)).eq(0)) {
      falhar("Conta com saldo não pode ser excluída. Resgate o saldo antes.");
    }
    if (await tx.movimentacaoContaPessoal.count({ where: { contaId: id } })) {
      falhar("Esta Conta tem histórico de movimentações: inative-a em vez de excluir.");
    }
    await tx.contaPessoal.delete({ where: { id } });
  });
}

export async function criarMovimentacaoContaPessoal(db: Db, contaId: number, d: DadosMovimentacao, ctx: Ctx) {
  validarMovimentacao(d, ctx.agora);
  return db.$transaction(async (tx) => {
    await travarConta(tx, contaId);
    const c = await tx.contaPessoal.findUniqueOrThrow({ where: { id: contaId } });
    if (!c.ativa) falhar("Conta inativa não recebe nem envia movimentações.");
    const mov = await tx.movimentacaoContaPessoal.create({
      data: {
        contaId,
        data: d.data,
        valor: d.valor.toFixed(2),
        tipo: d.tipo,
        descricao: d.descricao?.trim() || null,
        createdBy: ctx.usuarioId,
        updatedBy: ctx.usuarioId,
      },
    });
    await exigirSaldoNaoNegativo(tx, contaId);
    return mov;
  });
}

export async function editarMovimentacaoContaPessoal(db: Db, id: number, d: DadosMovimentacao, ctx: Ctx) {
  validarMovimentacao(d, ctx.agora);
  return db.$transaction(async (tx) => {
    const mov = await tx.movimentacaoContaPessoal.findUniqueOrThrow({ where: { id } });
    await travarConta(tx, mov.contaId);
    const c = await tx.contaPessoal.findUniqueOrThrow({ where: { id: mov.contaId } });
    if (!c.ativa) falhar("Conta inativa: reative-a para corrigir movimentações.");
    const atualizada = await tx.movimentacaoContaPessoal.update({
      where: { id },
      data: {
        data: d.data,
        valor: d.valor.toFixed(2),
        tipo: d.tipo,
        descricao: d.descricao?.trim() || null,
        updatedBy: ctx.usuarioId,
      },
    });
    await exigirSaldoNaoNegativo(tx, mov.contaId);
    return atualizada;
  });
}

export async function excluirMovimentacaoContaPessoal(db: Db, id: number) {
  return db.$transaction(async (tx) => {
    const mov = await tx.movimentacaoContaPessoal.findUniqueOrThrow({ where: { id } });
    await travarConta(tx, mov.contaId);
    const c = await tx.contaPessoal.findUniqueOrThrow({ where: { id: mov.contaId } });
    if (!c.ativa) falhar("Conta inativa: reative-a para corrigir movimentações.");
    await tx.movimentacaoContaPessoal.delete({ where: { id } });
    await exigirSaldoNaoNegativo(tx, mov.contaId);
  });
}

/** Bloqueia a Conta (SELECT ... FOR UPDATE) até o fim da transação. */
async function travarConta(tx: Tx, contaId: number) {
  await tx.$queryRawUnsafe(`SELECT id FROM "ContaPessoal" WHERE id = $1 FOR UPDATE`, contaId);
}

/** Recusa a operação (desfaz a transação) se a Conta ficar com saldo negativo. */
async function exigirSaldoNaoNegativo(tx: Tx, contaId: number) {
  const saldo = await saldoContaPessoal(tx, contaId);
  if (saldo.lt(0)) {
    const c = await tx.contaPessoal.findUniqueOrThrow({ where: { id: contaId } });
    falhar(
      `Saldo insuficiente em "${c.nome}": a operação deixaria o saldo negativo (${formatarBRL(saldo)}).`,
    );
  }
}
