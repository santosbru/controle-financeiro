import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/central/client";
import { conexaoLimitada } from "@/lib/db";

export type DbCentral = PrismaClient;

const globalParaPrisma = globalThis as unknown as { prismaCentral?: PrismaClient };

/** Cliente do cadastro central (empresas e gestores), que fica no schema `public`. */
export function getDbCentral(): DbCentral {
  globalParaPrisma.prismaCentral ??= new PrismaClient({
    adapter: new PrismaPg(conexaoLimitada(), { schema: "public" }),
  });
  return globalParaPrisma.prismaCentral;
}
