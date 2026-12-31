// Prepara o banco antes de a aplicação iniciar: cadastro central primeiro, empresas depois.
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { Client } from "pg";
import { falhar } from "../../lib/erros.ts";
import { comConexao } from "./conexao.ts";
import { migrarCentral, migrarEmpresa, pastaDasMigracoes } from "./migracoes.ts";
import { schemaValido } from "./regras.ts";

/** Aplica as migrações que faltam em um schema já criado. Se ele está em dia, nem inicia o Prisma CLI. */
async function atualizar(c: Client, schema: string, pasta: string, migrar: () => Promise<void>): Promise<string> {
  const { rows } = await c.query(`SELECT migration_name FROM "${schema}"._prisma_migrations WHERE finished_at IS NOT NULL`);
  const feitas = new Set(rows.map((m) => m.migration_name));
  const todas = await readdir(join(pastaDasMigracoes(), pasta), { withFileTypes: true });
  if (todas.every((m) => !m.isDirectory() || feitas.has(m.name))) return "em dia";

  // Cada migração é um comando só, desfeito por inteiro quando falha. Sem esta marca, a mesma de
  // `prisma migrate resolve --rolled-back`, o Prisma recusaria tentar de novo a que falhou.
  await c.query(`UPDATE "${schema}"._prisma_migrations SET rolled_back_at = now() WHERE finished_at IS NULL AND rolled_back_at IS NULL`);
  await migrar();
  return "atualizado";
}

/**
 * Migra o cadastro central e cada empresa, inclusive as desativadas, e para na primeira falha.
 * Uma empresa incompleta fica de fora: ela só pode ser descartada.
 */
export async function migrarTudo(informar: (texto: string) => void) {
  await comConexao(async (c) => {
    const { rows } = await c.query(
      `SELECT to_regclass('public."Usuario"') IS NOT NULL AS antigo, to_regclass('public._prisma_migrations') IS NOT NULL AS central`,
    );
    if (rows[0].antigo) {
      falhar(
        "Este banco é de uma versão anterior e precisa ser convertido. Nada foi alterado.\n" +
          'Faça um backup e rode: docker compose run --rm app node /app/scripts/empresa.mjs converter <codigo> "<nome>"',
      );
    }
    if (rows[0].central) {
      informar(`cadastro central: ${await atualizar(c, "public", "prisma/central/migrations", migrarCentral)}`);
    } else {
      await migrarCentral();
      informar("cadastro central: criado");
    }

    const empresas = await c.query(`SELECT codigo, schema, situacao FROM public."Empresa" ORDER BY id`);
    for (const { codigo, schema, situacao } of empresas.rows) {
      if (situacao === "CRIANDO") {
        informar(`${codigo}: incompleta, sem migração`);
        continue;
      }
      try {
        if (!schemaValido(schema)) throw new Error("Nome de schema de empresa inválido");
        informar(`${codigo}: ${await atualizar(c, schema, "prisma/migrations", () => migrarEmpresa(schema))}`);
      } catch (e) {
        throw new Error(`A migração falhou na empresa "${codigo}" (schema ${schema}).`, { cause: e });
      }
    }
  });
}
