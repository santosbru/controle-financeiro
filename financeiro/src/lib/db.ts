import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

export type Db = PrismaClient;
/** Cliente dentro de uma transação interativa. */
export type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];
export type DbOuTx = PrismaClient | Tx;

function criarCliente(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL não definida");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

const globalParaPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** Cliente único do Prisma (reaproveitado entre recargas em desenvolvimento). */
export function getDb(): PrismaClient {
  if (!globalParaPrisma.prisma) globalParaPrisma.prisma = criarCliente();
  return globalParaPrisma.prisma;
}

export { criarCliente };
