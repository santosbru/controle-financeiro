import { exec } from "node:child_process";
import { promisify } from "node:util";

const executar = promisify(exec);

/** Schemas das empresas usadas nos testes. Ficam no banco entre as execuções. */
export const SCHEMA_TESTE = "id_empresa_teste_000001";
export const OUTRO_SCHEMA = "id_outra_empresa_000002";

/** Aplica as migrações pendentes em um schema do banco de testes. O Prisma cria o schema que falta. */
async function migrar(config: string, schema: string) {
  // Sem este endereço, o Prisma usaria o do `.env`, que é o banco de desenvolvimento.
  if (!process.env.DATABASE_URL) throw new Error("Informe DATABASE_URL em .env.test");
  const url = new URL(process.env.DATABASE_URL);
  url.searchParams.set("schema", schema);
  await executar(`npx prisma migrate deploy --config ${config}`, {
    env: { ...process.env, DATABASE_URL: url.toString() },
  });
}

export const migrarCentral = () => migrar("prisma/central/prisma.config.ts", "public");
export const migrarEmpresa = (schema: string) => migrar("prisma.config.ts", schema);
