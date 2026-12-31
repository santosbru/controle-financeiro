// Empresas vistas pelo gestor: só o cadastro e o regime atual, sem valores, apontamentos ou outros dados delas.
import { hoje, mesDe } from "@/lib/datas";
import type { DbCentral } from "@/lib/db-central";
import { falhar } from "@/lib/erros";
import { type Regime, schemaValido, validarNomeDaEmpresa } from "@/modulos/empresas/regras";
import { type Vigencia, vigenciaDoMes } from "@/modulos/regime/vigencias";

/** Regime do mês corrente, lido do schema da empresa sem trazer o salário. */
async function regimeDaEmpresa(central: DbCentral, schema: string, agora: Date): Promise<Regime> {
  if (!schemaValido(schema)) throw new Error("Nome de schema de empresa inválido");
  const vigencias = await central.$queryRawUnsafe<Vigencia[]>(
    `SELECT ano, mes, regime::text, NULL AS salario FROM "${schema}"."VigenciaRegime" ORDER BY ano, mes`,
  );
  return vigenciaDoMes(vigencias, mesDe(hoje(agora))).regime;
}

/** Empresas com o regime atual. A incompleta pode não ter as tabelas e fica sem regime. */
export async function listarEmpresas(central: DbCentral, agora: Date) {
  const empresas = await central.empresa.findMany({ orderBy: [{ nome: "asc" }, { id: "asc" }] });
  return Promise.all(
    empresas.map(async (e) => ({
      ...e,
      regime: e.situacao === "CRIANDO" ? null : await regimeDaEmpresa(central, e.schema, agora),
    })),
  );
}

/** Muda só o nome: o código e o schema não mudam depois da criação. */
export async function renomearEmpresa(central: DbCentral, id: number, nome: string) {
  await central.empresa.update({ where: { id }, data: { nome: validarNomeDaEmpresa(nome) } });
}

/** Desativa ou reativa. O acesso é conferido a cada requisição, então vale na hora, e nada é apagado. */
export async function mudarSituacao(central: DbCentral, id: number, situacao: "ATIVA" | "INATIVA") {
  const { count } = await central.empresa.updateMany({ where: { id, situacao: { not: "CRIANDO" } }, data: { situacao } });
  if (!count) falhar("Uma empresa incompleta só pode ser descartada.");
}
