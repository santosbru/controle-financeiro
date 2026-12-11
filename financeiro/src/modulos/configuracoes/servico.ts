import type { DbOuTx } from "@/lib/db";
import { lerValorPositivo } from "@/lib/dinheiro";
import { falhar } from "@/lib/erros";

export async function obterConfiguracao(db: DbOuTx) {
  return db.configuracao.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
}

/** Valor/hora: maior que zero, até duas casas. Afeta só fechamentos futuros. */
export async function salvarValorHora(db: DbOuTx, entrada: string, usuarioId: number) {
  const valor = lerValorPositivo(entrada, "Valor/hora");
  await obterConfiguracao(db);
  return db.configuracao.update({ where: { id: 1 }, data: { valorHora: valor.toFixed(2), updatedBy: usuarioId } });
}

export async function salvarDiaVencimentoPadrao(db: DbOuTx, entrada: string | number, usuarioId: number) {
  const dia = Number(entrada);
  if (!Number.isInteger(dia) || dia < 1 || dia > 31) falhar("Dia de vencimento: informe um número de 1 a 31.");
  await obterConfiguracao(db);
  return db.configuracao.update({ where: { id: 1 }, data: { diaVencimentoPadrao: dia, updatedBy: usuarioId } });
}
