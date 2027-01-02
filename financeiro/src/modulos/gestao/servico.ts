// Empresas vistas pelo gestor: só o cadastro, o login do administrador e o regime atual, sem outros dados delas.
import { hoje, mesDe } from "@/lib/datas";
import type { DbCentral } from "@/lib/db-central";
import { falhar } from "@/lib/erros";
import { schemaValido, validarNomeDaEmpresa } from "@/modulos/empresas/regras";
import { type Vigencia, vigenciaDoMes } from "@/modulos/regime/vigencias";

/** Login do administrador e regime do mês corrente, lidos do schema da empresa sem trazer o salário. */
async function dadosDaEmpresa(central: DbCentral, schema: string, agora: Date) {
  if (!schemaValido(schema)) throw new Error("Nome de schema de empresa inválido");
  const [[{ administrador }], vigencias] = await Promise.all([
    central.$queryRawUnsafe<{ administrador: string | null }[]>(
      `SELECT string_agg(usuario, ', ' ORDER BY id) AS administrador FROM "${schema}"."Usuario" WHERE admin`,
    ),
    central.$queryRawUnsafe<Vigencia[]>(
      `SELECT ano, mes, regime::text, NULL AS salario FROM "${schema}"."VigenciaRegime" ORDER BY ano, mes`,
    ),
  ]);
  return { administrador, regime: vigenciaDoMes(vigencias, mesDe(hoje(agora))).regime };
}

/** Empresas com o administrador e o regime atual. A incompleta pode não ter as tabelas e fica sem os dois. */
export async function listarEmpresas(central: DbCentral, agora: Date) {
  const empresas = await central.empresa.findMany({ orderBy: [{ nome: "asc" }, { id: "asc" }] });
  return Promise.all(
    empresas.map(async (e) => ({
      ...e,
      ...(e.situacao === "CRIANDO" ? { administrador: null, regime: null } : await dadosDaEmpresa(central, e.schema, agora)),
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
