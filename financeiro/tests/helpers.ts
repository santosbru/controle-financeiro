import { afterAll, beforeEach } from "vitest";
import { criarCliente } from "@/lib/db";

/** Cliente do banco de testes, limpo antes de cada teste. */
export function usarBanco() {
  const db = criarCliente(process.env.DATABASE_URL);
  beforeEach(async () => {
    const tabelas = await db.$queryRawUnsafe<{ tablename: string }[]>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
    );
    if (tabelas.length) {
      await db.$executeRawUnsafe(
        `TRUNCATE ${tabelas.map((t) => `"${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`,
      );
    }
  });
  afterAll(async () => {
    await db.$disconnect();
  });
  return db;
}

/** Instante correspondente a um horário em São Paulo (UTC-3, sem horário de verão). */
export function emSP(iso: string): Date {
  return new Date(`${iso}-03:00`);
}
