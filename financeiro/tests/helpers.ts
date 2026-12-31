import { afterAll, beforeAll, beforeEach } from "vitest";
import { clienteDaEmpresa, type Db } from "@/lib/db";
import { getDbCentral } from "@/lib/db-central";
import { migrarEmpresa, OUTRO_SCHEMA, SCHEMA_TESTE } from "./banco";

/** Limpa as tabelas do schema antes de cada teste e encerra as conexões no fim. */
function limparSempre(db: Pick<Db, "$queryRawUnsafe" | "$executeRawUnsafe" | "$disconnect">, schema: string) {
  beforeEach(async () => {
    const tabelas = await db.$queryRawUnsafe<{ tablename: string }[]>(
      `SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename <> '_prisma_migrations'`,
      schema,
    );
    if (tabelas.length) {
      await db.$executeRawUnsafe(
        `TRUNCATE ${tabelas.map((t) => `"${schema}"."${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`,
      );
    }
  });
  afterAll(async () => {
    await db.$disconnect();
  });
}

/** Cliente de uma empresa no banco de testes, com o schema limpo antes de cada teste. */
export function usarBanco(schema = SCHEMA_TESTE) {
  const db = clienteDaEmpresa(schema);
  limparSempre(db, schema);
  return db;
}

/** Cliente de uma segunda empresa, para os testes de isolamento. */
export function usarOutraEmpresa() {
  beforeAll(() => migrarEmpresa(OUTRO_SCHEMA));
  return usarBanco(OUTRO_SCHEMA);
}

/** Cliente do cadastro central no banco de testes, limpo antes de cada teste. */
export function usarCentral() {
  const central = getDbCentral();
  limparSempre(central, "public");
  return central;
}

/** Instante correspondente a um horário em São Paulo (UTC-3, sem horário de verão). */
export function emSP(iso: string): Date {
  return new Date(`${iso}-03:00`);
}
