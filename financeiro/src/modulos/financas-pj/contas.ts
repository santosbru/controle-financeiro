import { randomUUID } from "node:crypto";
import type { DbOuTx, Tx } from "@/lib/db";
import { dec, Decimal, formatarBRL } from "@/lib/dinheiro";
import { falhar } from "@/lib/erros";

export type Ctx = { usuarioId: number; agora: Date };

export function novoGrupo(): string {
  return randomUUID();
}

/** Conta principal da PJ (criada no primeiro uso, com saldo zero). */
export async function obterPrincipal(db: DbOuTx) {
  const existente = await db.conta.findFirst({ where: { tipo: "PRINCIPAL" } });
  if (existente) return existente;
  return db.conta.create({ data: { tipo: "PRINCIPAL", nome: "Saldo principal" } });
}

export async function saldoConta(db: DbOuTx, contaId: number): Promise<Decimal> {
  const r = await db.movimentacao.aggregate({ where: { contaId }, _sum: { valor: true } });
  return dec(r._sum.valor);
}

export async function saldosPorConta(db: DbOuTx): Promise<Map<number, Decimal>> {
  const r = await db.movimentacao.groupBy({ by: ["contaId"], _sum: { valor: true } });
  return new Map(r.map((x) => [x.contaId, dec(x._sum.valor)]));
}

/** Bloqueia as contas (SELECT ... FOR UPDATE) até o fim da transação, em ordem de id. */
export async function travarContas(tx: Tx, contaIds: number[]) {
  const ids = [...new Set(contaIds)].sort((a, b) => a - b);
  for (const id of ids) {
    await tx.$queryRawUnsafe(`SELECT id FROM "Conta" WHERE id = $1 FOR UPDATE`, id);
  }
}

/** Recusa a operação (desfaz a transação) se alguma conta ficar com saldo negativo. */
export async function exigirSaldosNaoNegativos(tx: Tx, contaIds: number[]) {
  for (const id of [...new Set(contaIds)]) {
    const saldo = await saldoConta(tx, id);
    if (saldo.lt(0)) {
      const conta = await tx.conta.findUniqueOrThrow({ where: { id } });
      const disponivel = saldo.plus(0);
      falhar(
        `Saldo insuficiente em "${conta.nome}": a operação deixaria o saldo negativo (${formatarBRL(disponivel)}).`,
      );
    }
  }
}
