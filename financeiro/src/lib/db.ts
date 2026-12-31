import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { schemaValido } from "@/modulos/empresas/regras";

export type Db = PrismaClient;
/** Cliente dentro de uma transação interativa. */
export type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];
export type DbOuTx = PrismaClient | Tx;

function urlDoBanco(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não definida");
  return url;
}

/**
 * Conexão com limites, para o cadastro central e as empresas dividirem as 100 conexões
 * padrão do PostgreSQL. Uma conexão parada por 30 segundos é encerrada.
 */
export function conexaoLimitada() {
  return { connectionString: urlDoBanco(), max: 5, idleTimeoutMillis: 30_000 };
}

const globalParaPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaPorSchema?: Map<string, PrismaClient>;
};

/** Cliente único do Prisma (reaproveitado entre recargas em desenvolvimento). */
export function getDb(): PrismaClient {
  globalParaPrisma.prisma ??= new PrismaClient({ adapter: new PrismaPg({ connectionString: urlDoBanco() }) });
  return globalParaPrisma.prisma;
}

/**
 * Cliente de uma empresa, um por schema e reaproveitado entre as requisições.
 * `schema` vale para as consultas geradas e `search_path` para o SQL direto. O `public` fica
 * fora do `search_path` para que uma tabela ausente gere erro em vez de ser lida de outro lugar.
 */
export function clienteDaEmpresa(schema: string): Db {
  if (!schemaValido(schema)) throw new Error("Nome de schema de empresa inválido");
  const clientes = (globalParaPrisma.prismaPorSchema ??= new Map());
  let cliente = clientes.get(schema);
  if (!cliente) {
    cliente = new PrismaClient({
      adapter: new PrismaPg({ ...conexaoLimitada(), options: `-c search_path=${schema}` }, { schema }),
    });
    clientes.set(schema, cliente);
  }
  return cliente;
}
