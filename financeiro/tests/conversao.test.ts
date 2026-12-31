import { PrismaPg } from "@prisma/adapter-pg";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { clienteDaEmpresa, type Db } from "@/lib/db";
import { getDbCentral } from "@/lib/db-central";
import { entrarNaEmpresa } from "@/modulos/auth/empresa";
import { criarUsuario } from "@/modulos/auth/servico";
import { comConexao } from "@/modulos/empresas/conexao";
import { converterBanco } from "@/modulos/empresas/conversao";
import { painelPJ } from "@/modulos/financas-pj/extrato";
import { planilhaDoAno } from "@/modulos/financas-pessoais/servico";
import { apagarSchemas, copiarMigracoes, devolverPublico, listarSchemas, migrarCentral, migrarComoAntes, prismaDeploy, rodar, trocarPublico } from "./banco";
import { cicloCompleto } from "./ciclo";
import { retrato } from "./helpers";

const PREFIXO = "id_conversao_";
const EMPRESA = { codigo: "Conversao-Real", nome: "Santos BNR" };
const central = getDbCentral();

beforeEach(async () => {
  await apagarSchemas(PREFIXO);
  await trocarPublico();
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await central.$disconnect();
  await apagarSchemas(PREFIXO);
  await devolverPublico();
});

/** Todas as tabelas e colunas dos schemas da conversão. */
const estrutura = () =>
  comConexao(async (c) => {
    const { rows } = await c.query(
      `SELECT table_schema, table_name, column_name, data_type, column_default FROM information_schema.columns
        WHERE table_schema = 'public' OR starts_with(table_schema, $1) ORDER BY 1, 2, 3`,
      [PREFIXO],
    );
    return rows;
  });

const historico = (schema: string) =>
  comConexao(async (c) => (await c.query(`SELECT * FROM "${schema}"._prisma_migrations ORDER BY migration_name`)).rows);

async function comBancoAntigo(fn: (antigo: Db) => Promise<void>) {
  await migrarComoAntes();
  const antigo = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, options: "-c search_path=public" }, { schema: "public" }) });
  try {
    await criarUsuario(antigo, { nome: "Bia", usuario: "bia", senha: "senha-da-bia", modulos: ["apontamentos"] });
    await cicloCompleto(antigo);
    await fn(antigo);
  } finally {
    await antigo.$disconnect();
  }
}

describe("converter o banco de uma versão anterior", () => {
  it("mantém registros, senhas e saldos, e repetir não altera nada", async () => {
    // O histórico que o Prisma grava quando é ele que cria o cadastro central.
    const resumo = async () => (await historico("public")).map((m) => [m.migration_name, m.checksum, m.applied_steps_count, m.rolled_back_at]);
    await migrarCentral();
    const peloPrisma = await resumo();
    await trocarPublico();

    await comBancoAntigo(async (antigo) => {
      const agora = new Date("2027-04-30T12:00:00Z");
      const saldos = async (db: Db) => {
        const { saldoAcumulado } = await planilhaDoAno(db, 2027, { usuarioId: 1, agora });
        return JSON.stringify([await painelPJ(db, agora), saldoAcumulado]);
      };
      const antes = { saldos: await saldos(antigo), dados: await retrato(antigo), historico: await historico("public") };
      expect(antes.saldos).toContain("1100");

      const convertida = (await converterBanco(EMPRESA))!;
      expect(convertida.schema).toMatch(/^id_conversao_real_\d{6}$/);
      const db = clienteDaEmpresa(convertida.schema);
      expect(await retrato(db)).toEqual(antes.dados);
      expect(await saldos(db)).toBe(antes.saldos);
      expect(await historico(convertida.schema)).toEqual(antes.historico);
      expect(await central.empresa.findMany()).toMatchObject([{ codigo: "conversao-real", nome: "Santos BNR", schema: convertida.schema, situacao: "ATIVA" }]);
      const cookie = await entrarNaEmpresa(central, { codigo: "conversao-real", usuario: "bia", senha: "senha-da-bia" }, agora);
      expect(cookie).toMatch(/^1\./);
      // Os próximos registros continuam a numeração.
      const maior = Math.max(...(await db.movimentacao.findMany()).map((m) => m.id));
      const { contaId } = await db.movimentacao.findFirstOrThrow();
      const nova = await db.movimentacao.create({ data: { grupo: "g", contaId, data: agora, valor: "1", tipo: "AJUSTE", descricao: "x" } });
      expect(nova.id).toBe(maior + 1);

      // O histórico gravado pela conversão é o mesmo, e o Prisma não encontra pendências.
      expect(await resumo()).toEqual(peloPrisma);
      const registrado = await historico("public");
      expect(await prismaDeploy("public", "prisma/central/prisma.config.ts")).toMatch(/No pending migrations to apply/);
      expect(await prismaDeploy(convertida.schema)).toMatch(/No pending migrations to apply/);
      expect(await historico("public")).toEqual(registrado);

      const depois = { estrutura: await estrutura(), dados: await retrato(db), empresas: await central.empresa.findMany() };
      const { codigo, saida } = await rodar("scripts/empresa.mjs", ["converter", "outro-codigo", "Outra"]).fim;
      expect({ codigo, saida: saida.trim() }).toEqual({ codigo: 0, saida: "A conversão já foi feita. Nada foi alterado." });
      expect({ estrutura: await estrutura(), dados: await retrato(db), empresas: await central.empresa.findMany() }).toEqual(depois);
      await db.$disconnect();
    });
  });

  it("uma falha no fim da conversão deixa o banco como estava", async () => {
    const copia = copiarMigracoes();
    try {
      copia.acrescentar(`CREATE TABLE "Sobra" (id INT); SELECT * FROM tabela_que_nao_existe;`, "prisma/central/migrations");
      vi.stubEnv("PASTA_MIGRACOES", copia.pasta);
      await comBancoAntigo(async (antigo) => {
        const antes = { estrutura: await estrutura(), dados: await retrato(antigo), historico: await historico("public") };
        await expect(converterBanco(EMPRESA)).rejects.toThrow(/tabela_que_nao_existe/);
        expect({ estrutura: await estrutura(), dados: await retrato(antigo), historico: await historico("public") }).toEqual(antes);
        expect(await listarSchemas(PREFIXO)).toEqual([]);
      });
    } finally {
      copia.apagar();
    }
  });

  it("recusa código inválido, banco vazio e banco com os dois formatos", async () => {
    await expect(converterBanco({ ...EMPRESA, codigo: "são paulo" })).rejects.toThrow(/3 a 40/);
    await expect(converterBanco({ ...EMPRESA, nome: "" })).rejects.toThrow(/nome da empresa/);
    await expect(converterBanco(EMPRESA)).rejects.toThrow(/Não há dados para converter/);
    await comConexao((c) => c.query(`CREATE TABLE public."Usuario" (id INT); CREATE TABLE public."Empresa" (id INT)`));
    const antes = await estrutura();
    await expect(converterBanco(EMPRESA)).rejects.toThrow(/Nada foi alterado/);
    expect(await estrutura()).toEqual(antes);
  });
});
