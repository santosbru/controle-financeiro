// Regime de trabalho (PJ ou CLT) e salário de cada mês.
import type { DbOuTx } from "@/lib/db";
import { type AnoMes, compararMes, hoje, mesDe } from "@/lib/datas";
import { dec, type Decimal } from "@/lib/dinheiro";
import type { Regime } from "@/modulos/empresas/regras";

export type Vigencia = AnoMes & { regime: Regime; salario: Decimal | null };

/** Vigências da empresa, da mais antiga para a mais nova. */
export async function listarVigencias(db: DbOuTx): Promise<Vigencia[]> {
  const lista = await db.vigenciaRegime.findMany({ orderBy: [{ ano: "asc" }, { mes: "asc" }] });
  return lista.map(({ ano, mes, regime, salario }) => ({ ano, mes, regime, salario: salario && dec(salario) }));
}

/** Regime e salário de um mês: os da última vigência iniciada até ele. Sem nenhuma, o mês é PJ. */
export function vigenciaDoMes(vigencias: Vigencia[], m: AnoMes): Pick<Vigencia, "regime" | "salario"> {
  return vigencias.findLast((v) => compararMes(v, m) <= 0) ?? { regime: "PJ", salario: null };
}

/** Regime do mês corrente, que decide se Finanças PJ está disponível. */
export async function regimeAtual(db: DbOuTx, agora: Date): Promise<Regime> {
  return vigenciaDoMes(await listarVigencias(db), mesDe(hoje(agora))).regime;
}
