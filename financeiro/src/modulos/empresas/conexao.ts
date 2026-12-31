// Conexão direta ao banco, sem o Prisma, para criar, converter e migrar empresas.
import pg from "pg";
import { falhar } from "../../lib/erros.ts";

export function urlDoBanco(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não definida");
  return url;
}

/** Abre uma conexão, em UTC como o Prisma grava as datas, e a encerra no fim. */
export async function comConexao<T>(fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const c = new pg.Client({ connectionString: urlDoBanco(), options: "-c timezone=UTC" });
  // Se a conexão cair enquanto está parada, o erro aparece na próxima consulta, sem derrubar o processo.
  c.on("error", () => {});
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

/** Conexão com a trava que impede duas criações, descartes ou conversões ao mesmo tempo. A trava acaba com ela. */
export async function comTrava<T>(fn: (c: pg.Client) => Promise<T>): Promise<T> {
  return comConexao(async (c) => {
    const { rows } = await c.query("SELECT pg_try_advisory_lock(515152) AS livre");
    if (!rows[0].livre) falhar("Outra empresa está sendo criada. Aguarde um momento e tente de novo.");
    return fn(c);
  });
}
