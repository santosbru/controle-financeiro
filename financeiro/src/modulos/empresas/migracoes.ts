// Aplica as migrações do cadastro central e das empresas com o Prisma CLI.
import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";
import { urlDoBanco } from "./conexao.ts";
import { schemaValido } from "./regras.ts";

const executar = promisify(execFile);

/** Pasta com o Prisma CLI e as migrações: a do projeto ou a que a imagem de produção informa. */
export function pastaDasMigracoes(): string {
  return process.env.PASTA_MIGRACOES || process.cwd();
}

/** Roda `prisma migrate deploy` em um schema. Leva alguns segundos. */
async function migrar(config: string, schema: string) {
  const pasta = pastaDasMigracoes();
  const url = new URL(urlDoBanco());
  url.searchParams.set("schema", schema);
  try {
    await executar(
      process.execPath,
      [join(/*turbopackIgnore: true*/ pasta, "node_modules/prisma/build/index.js"), "migrate", "deploy", "--config", config],
      { cwd: pasta, env: { ...process.env, DATABASE_URL: url.toString() }, timeout: 120_000 },
    );
  } catch (e) {
    const { stderr, message } = e as Error & { stderr?: string };
    throw new Error(stderr?.trim() || message);
  }
}

export const migrarCentral = () => migrar("prisma/central/prisma.config.ts", "public");

export async function migrarEmpresa(schema: string) {
  if (!schemaValido(schema)) throw new Error("Nome de schema de empresa inválido");
  await migrar("prisma.config.ts", schema);
}
