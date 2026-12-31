// Criação de empresas, usada pelo comando do servidor e pela gestão, e de gestores, só pelo comando.
import type { Client } from "pg";
import { falhar } from "../../lib/erros.ts";
import { gerarHash, validarNome, validarUsuario } from "../auth/credenciais.ts";
import { comConexao, comTrava } from "./conexao.ts";
import { migrarEmpresa } from "./migracoes.ts";
import { gerarSchema, INICIO_DO_REGIME, schemaValido, validarCodigo, validarNomeDaEmpresa, validarRegime } from "./regras.ts";

export type NovaEmpresa = {
  codigo: string;
  nome: string;
  /** Regime inicial, PJ ou CLT. O salário do CLT é informado depois, pelo administrador. */
  regime: string;
  admin: { nome: string; usuario: string; senha: string };
};

/** Apaga o schema e o registro de uma empresa que nunca ficou disponível. */
async function apagarIncompleta(c: Client, codigo: string) {
  const { rows } = await c.query(`SELECT schema, situacao FROM public."Empresa" WHERE codigo = $1`, [codigo]);
  if (rows[0]?.situacao !== "CRIANDO") falhar("Só uma empresa incompleta pode ser descartada.");
  const { schema } = rows[0];
  if (!schemaValido(schema)) throw new Error("Nome de schema de empresa inválido");
  // Os dois comandos vão juntos, em uma única transação.
  await c.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE; DELETE FROM public."Empresa" WHERE schema = '${schema}'`);
}

/**
 * Cria a empresa, o schema com as tabelas, o primeiro administrador e o regime inicial. As migrações não cabem em uma
 * transação: a empresa nasce como `CRIANDO`, só aceita login quando vira `ATIVA`, e uma falha desfaz tudo.
 */
export async function criarEmpresa(dados: NovaEmpresa): Promise<{ codigo: string; schema: string }> {
  const codigo = validarCodigo(dados.codigo);
  const nome = validarNomeDaEmpresa(dados.nome);
  const regime = validarRegime(dados.regime);
  const admin = [validarNome(dados.admin.nome), validarUsuario(dados.admin.usuario), await gerarHash(dados.admin.senha)];
  const schema = gerarSchema(codigo);

  return comTrava(async (c) => {
    const registro = await c.query(
      `INSERT INTO public."Empresa" (codigo, nome, schema, "updatedAt") VALUES ($1, $2, $3, now()) ON CONFLICT (codigo) DO NOTHING`,
      [codigo, nome, schema],
    );
    if (!registro.rowCount) falhar(`O código "${codigo}" já está em uso.`);
    try {
      await c.query(`CREATE SCHEMA "${schema}"`);
      await migrarEmpresa(schema);
      await c.query(
        `INSERT INTO "${schema}"."Usuario" (nome, usuario, "senhaHash", admin, "updatedAt") VALUES ($1, $2, $3, true, now())`,
        admin,
      );
      await c.query(`INSERT INTO "${schema}"."VigenciaRegime" (ano, mes, regime, "updatedAt") VALUES ($1, $2, $3, now())`, [
        INICIO_DO_REGIME.ano,
        INICIO_DO_REGIME.mes,
        regime,
      ]);
      await c.query(`UPDATE public."Empresa" SET situacao = 'ATIVA', "updatedAt" = now() WHERE codigo = $1`, [codigo]);
    } catch (e) {
      console.error(e);
      try {
        await apagarIncompleta(c, codigo);
      } catch (erroAoDesfazer) {
        console.error(erroAoDesfazer);
        falhar("A criação da empresa falhou e ela ficou incompleta. Descarte-a antes de tentar de novo.");
      }
      falhar("A criação da empresa falhou e foi desfeita. Veja o motivo no log do servidor e tente de novo.");
    }
    return { codigo, schema };
  });
}

/** Descarta uma empresa que ficou incompleta porque a criação foi interrompida. */
export async function descartarEmpresa(codigo: string) {
  await comTrava((c) => apagarIncompleta(c, validarCodigo(codigo)));
}

/** Cria um gestor, que cadastra empresas em `/gestao`. */
export async function criarGestor(dados: { usuario: string; senha: string }) {
  const valores = [validarUsuario(dados.usuario), await gerarHash(dados.senha)];
  const { rowCount } = await comConexao((c) =>
    c.query(`INSERT INTO public."Gestor" (usuario, "senhaHash", "updatedAt") VALUES ($1, $2, now()) ON CONFLICT (usuario) DO NOTHING`, valores),
  );
  if (!rowCount) falhar(`Já existe um gestor com o usuário "${dados.usuario}".`);
}
