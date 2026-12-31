// Converte o banco de uma versão anterior, com uma empresa só em `public`, para um schema por empresa.
import { createHash, randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { falhar } from "../../lib/erros.ts";
import { comTrava } from "./conexao.ts";
import { pastaDasMigracoes } from "./migracoes.ts";
import { gerarSchema, validarCodigo, validarNomeDaEmpresa } from "./regras.ts";

/** SQL de cada migração do cadastro central e o checksum com que o Prisma a registra. */
async function migracoesCentrais() {
  const raiz = join(pastaDasMigracoes(), "prisma/central/migrations");
  const pastas = (await readdir(raiz, { withFileTypes: true })).filter((p) => p.isDirectory());
  return Promise.all(
    pastas.map((p) => p.name).sort().map(async (nome) => {
      const sql = await readFile(join(raiz, nome, "migration.sql"));
      return { nome, sql: sql.toString(), checksum: createHash("sha256").update(sql).digest("hex") };
    }),
  );
}

/**
 * Renomeia o `public` para o schema da primeira empresa e cria o cadastro central em um `public` novo.
 * Nada é copiado, e uma falha desfaz tudo. Devolve null se o banco já estava convertido.
 */
export async function converterBanco(dados: { codigo: string; nome: string }): Promise<{ codigo: string; schema: string } | null> {
  const codigo = validarCodigo(dados.codigo);
  const nome = validarNomeDaEmpresa(dados.nome);
  const schema = gerarSchema(codigo);
  const migracoes = await migracoesCentrais();

  return comTrava(async (c) => {
    const { rows } = await c.query(
      `SELECT to_regclass('public."Usuario"') IS NOT NULL AS antigo, to_regclass('public."Empresa"') IS NOT NULL AS central`,
    );
    const { antigo, central } = rows[0];
    if (antigo && central) falhar("O schema public tem tabelas antigas e também o cadastro de empresas. Nada foi alterado.");
    if (central) return null;
    if (!antigo) falhar("Não há dados para converter neste banco. Inicie a aplicação e crie uma empresa.");

    await c.query("BEGIN");
    try {
      await c.query(`ALTER SCHEMA public RENAME TO "${schema}"; CREATE SCHEMA public; SET LOCAL search_path TO public`);
      for (const m of migracoes) await c.query(m.sql);
      await c.query(`CREATE TABLE _prisma_migrations (LIKE "${schema}"._prisma_migrations INCLUDING ALL)`);
      for (const m of migracoes) {
        await c.query(
          `INSERT INTO _prisma_migrations (id, checksum, migration_name, finished_at, applied_steps_count) VALUES ($1, $2, $3, now(), 1)`,
          [randomUUID(), m.checksum, m.nome],
        );
      }
      await c.query(`INSERT INTO "Empresa" (codigo, nome, schema, situacao, "updatedAt") VALUES ($1, $2, $3, 'ATIVA', now())`, [
        codigo,
        nome,
        schema,
      ]);
      await c.query("COMMIT");
    } catch (e) {
      await c.query("ROLLBACK");
      throw e;
    }
    return { codigo, schema };
  });
}
