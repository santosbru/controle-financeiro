import { spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { comConexao, urlDoBanco } from "../src/modulos/empresas/conexao";

export { migrarCentral, migrarEmpresa } from "../src/modulos/empresas/migracoes";

/** Schemas das empresas usadas nos testes. Ficam no banco entre as execuções. */
export const SCHEMA_TESTE = "id_empresa_teste_000001";
export const OUTRO_SCHEMA = "id_outra_empresa_000002";

// --- Schemas criados pelos testes ---------------------------------------------

export async function listarSchemas(prefixo: string): Promise<string[]> {
  return comConexao(async (c) => {
    const { rows } = await c.query("SELECT nspname FROM pg_namespace WHERE starts_with(nspname, $1) ORDER BY 1", [prefixo]);
    return rows.map((r) => r.nspname);
  });
}

export async function apagarSchemas(prefixo: string) {
  for (const schema of await listarSchemas(prefixo)) await comConexao((c) => c.query(`DROP SCHEMA "${schema}" CASCADE`));
}

/**
 * Devolve ao banco de testes o `public` guardado por `trocarPublico`. Também roda no início dos
 * testes, para o caso de uma execução anterior ter parado no meio.
 */
export async function devolverPublico() {
  await comConexao(async (c) => {
    const { rows } = await c.query("SELECT to_regnamespace('public_guardado') IS NOT NULL AS guardado");
    if (rows[0].guardado) await c.query("DROP SCHEMA IF EXISTS public CASCADE; ALTER SCHEMA public_guardado RENAME TO public");
  });
}

/** Guarda o `public` e deixa um vazio no lugar, para testar a conversão e a inicialização de um banco. */
export async function trocarPublico() {
  await devolverPublico();
  await comConexao((c) => c.query("ALTER SCHEMA public RENAME TO public_guardado; CREATE SCHEMA public"));
}

// --- Comandos e migrações -------------------------------------------------------

/** Roda um script do projeto como processo, com as respostas na entrada. */
export function rodar(script: string, argumentos: string[], { entrada = "", env = {} }: { entrada?: string; env?: Record<string, string> } = {}) {
  const processo = spawn(process.execPath, [script, ...argumentos], { env: { ...process.env, ...env } });
  let saida = "";
  processo.stdout.on("data", (d) => (saida += d));
  processo.stderr.on("data", (d) => (saida += d));
  processo.stdin.end(entrada);
  const fim = new Promise<{ codigo: number | null; saida: string }>((pronto) => {
    processo.on("close", (codigo) => pronto({ codigo, saida }));
  });
  return { processo, fim };
}

/**
 * Pasta de migrações que o teste pode mudar, para usar em `PASTA_MIGRACOES`. Fica em `node_modules`,
 * onde a configuração do Prisma encontra as dependências. `cli` troca o Prisma CLI por outro código.
 */
export function copiarMigracoes(cli = `require(${JSON.stringify(resolve("node_modules/prisma/build/index.js"))})`) {
  mkdirSync("node_modules/.cache", { recursive: true });
  const pasta = mkdtempSync(resolve("node_modules/.cache/migracoes-"));
  cpSync("prisma", join(pasta, "prisma"), { recursive: true });
  cpSync("prisma.config.ts", join(pasta, "prisma.config.ts"));
  mkdirSync(join(pasta, "node_modules/prisma/build"), { recursive: true });
  writeFileSync(join(pasta, "node_modules/prisma/build/index.js"), cli);
  return {
    pasta,
    /** Acrescenta uma migração, depois de todas as que existem. */
    acrescentar(sql: string, onde: "prisma/migrations" | "prisma/central/migrations" = "prisma/migrations") {
      const destino = join(pasta, onde, "99990101000000_do_teste");
      mkdirSync(destino, { recursive: true });
      writeFileSync(join(destino, "migration.sql"), sql);
    },
    // As tentativas dão tempo para o Windows soltar a pasta de um processo que acabou de terminar.
    apagar: () => rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }),
  };
}

/** Roda `prisma migrate deploy` direto, sem as rotinas da aplicação, e devolve a saída. */
export async function prismaDeploy(schema: string, config = "prisma.config.ts") {
  const url = new URL(urlDoBanco());
  url.searchParams.set("schema", schema);
  const argumentos = ["migrate", "deploy", "--config", config];
  const { codigo, saida } = await rodar("node_modules/prisma/build/index.js", argumentos, { env: { DATABASE_URL: url.toString() } }).fim;
  if (codigo !== 0) throw new Error(saida);
  return saida;
}

/** Aplica em `public` as migrações das empresas, como era antes da separação por empresa. */
export const migrarComoAntes = () => prismaDeploy("public");
