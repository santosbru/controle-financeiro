import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { clienteDaEmpresa, type Db } from "@/lib/db";
import { migrarEmpresa, SCHEMA_TESTE } from "./banco";
import { usarBanco } from "./helpers";

// Duas empresas no mesmo banco, com registros de mesmo id. Cada cliente deve alcançar só o próprio
// schema, tanto nas consultas geradas (`schema` do PrismaPg) quanto no SQL direto (`search_path`).

const OUTRO_SCHEMA = "id_outra_empresa_000002";

beforeAll(() => migrarEmpresa(OUTRO_SCHEMA));

const a = usarBanco();
const b = usarBanco(OUTRO_SCHEMA);

beforeEach(async () => {
  await a.conta.create({ data: { id: 1, tipo: "PRINCIPAL", nome: "Conta A" } });
  await b.conta.create({ data: { id: 1, tipo: "PRINCIPAL", nome: "Conta B" } });
});

const nomesPorSql = (db: Pick<Db, "$queryRawUnsafe">) =>
  db.$queryRawUnsafe<{ id: number; nome: string }[]>(`SELECT id, nome FROM "Conta" ORDER BY id`);

describe("cliente da empresa", () => {
  it("é reaproveitado para o mesmo schema", () => {
    expect(clienteDaEmpresa(SCHEMA_TESTE) === a).toBe(true);
    expect(clienteDaEmpresa(OUTRO_SCHEMA) === b).toBe(true);
    expect(a === b).toBe(false);
  });

  it("recusa schema fora do formato", () => {
    for (const schema of ["", "public", "id_santos_bnr", "id_santos_bnr_654321,public"]) {
      expect(() => clienteDaEmpresa(schema), schema).toThrow(/schema de empresa inválido/);
    }
  });

  it("usa no máximo 5 conexões, todas com o schema da empresa", async () => {
    const ler = async (db: Db) => {
      const linhas = await Promise.all(
        Array.from({ length: 10 }, () =>
          db.$queryRawUnsafe<{ pid: number; caminho: string }[]>(
            `SELECT pg_backend_pid() AS pid, current_setting('search_path') AS caminho, pg_sleep(0.1)::text`,
          ),
        ),
      );
      return {
        conexoes: new Set(linhas.flat().map((l) => l.pid)).size,
        caminhos: [...new Set(linhas.flat().map((l) => l.caminho))],
      };
    };
    expect(await Promise.all([ler(a), ler(b)])).toEqual([
      { conexoes: 5, caminhos: [SCHEMA_TESTE] },
      { conexoes: 5, caminhos: [OUTRO_SCHEMA] },
    ]);
  });
});

describe("duas empresas no mesmo banco", () => {
  it("consulta gerada usa só o schema do cliente", async () => {
    await a.conta.update({ where: { id: 1 }, data: { nome: "Alterada" } });
    await a.movimentacao.create({
      data: { grupo: "g", contaId: 1, data: new Date("2026-12-01"), valor: "10.50", tipo: "AJUSTE", descricao: "x" },
    });
    expect(await a.conta.findMany({ include: { movimentacoes: true } })).toMatchObject([
      { id: 1, nome: "Alterada", movimentacoes: [{ descricao: "x" }] },
    ]);
    expect(await b.conta.findMany({ include: { movimentacoes: true } })).toMatchObject([
      { id: 1, nome: "Conta B", movimentacoes: [] },
    ]);
  });

  it("SQL direto usa só o schema do cliente", async () => {
    await a.$executeRawUnsafe(`UPDATE "Conta" SET nome = $1 WHERE id = $2`, "SQL A", 1);
    expect(await nomesPorSql(a)).toEqual([{ id: 1, nome: "SQL A" }]);
    expect(await nomesPorSql(b)).toEqual([{ id: 1, nome: "Conta B" }]);

    await a.$executeRawUnsafe(`DELETE FROM "Conta" WHERE id = 1`);
    expect(await a.conta.count()).toBe(0);
    expect(await b.conta.count()).toBe(1);
  });

  it("transação interativa junta consulta gerada, SQL direto e bloqueio de linha", async () => {
    // As duas ficam abertas ao mesmo tempo: a linha de mesmo id em outro schema não bloqueia.
    await a.$transaction(async (ta) => {
      await ta.$queryRawUnsafe(`SELECT id FROM "Conta" WHERE id = $1 FOR UPDATE`, 1);
      await ta.conta.update({ where: { id: 1 }, data: { nome: "Tx A" } });

      await b.$transaction(async (tb) => {
        await tb.$queryRawUnsafe(`SELECT id FROM "Conta" WHERE id = $1 FOR UPDATE`, 1);
        await tb.conta.update({ where: { id: 1 }, data: { nome: "Tx B" } });
        expect(await nomesPorSql(tb)).toEqual([{ id: 1, nome: "Tx B" }]);
      });

      expect(await nomesPorSql(ta)).toEqual([{ id: 1, nome: "Tx A" }]);
    });
    expect(await nomesPorSql(a)).toEqual([{ id: 1, nome: "Tx A" }]);
    expect(await nomesPorSql(b)).toEqual([{ id: 1, nome: "Tx B" }]);
  });

  it("desfaz a transação inteira e mantém o schema na conexão devolvida", async () => {
    await expect(
      a.$transaction(async (tx) => {
        await tx.conta.create({ data: { id: 2, tipo: "CAIXINHA", nome: "Gerada" } });
        await tx.$executeRawUnsafe(`UPDATE "Conta" SET nome = 'SQL' WHERE id = 1`);
        throw new Error("desfazer");
      }),
    ).rejects.toThrow("desfazer");
    expect(await nomesPorSql(a)).toEqual([{ id: 1, nome: "Conta A" }]);
    expect(await nomesPorSql(b)).toEqual([{ id: 1, nome: "Conta B" }]);
  });

  it("transação em lista usa o schema do cliente", async () => {
    const [, porSql] = await a.$transaction([
      a.conta.update({ where: { id: 1 }, data: { nome: "Lista A" } }),
      a.$queryRawUnsafe<{ nome: string }[]>(`SELECT nome FROM "Conta"`),
    ]);
    expect(porSql).toEqual([{ nome: "Lista A" }]);
    expect(await nomesPorSql(b)).toEqual([{ id: 1, nome: "Conta B" }]);
  });
});
