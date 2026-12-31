import { describe, expect, it } from "vitest";
import { gerarSchema, schemaValido, validarCodigo } from "@/modulos/empresas/regras";
import { validarNovoCodigo } from "@/modulos/empresas/servico";
import { usarCentral } from "./helpers";

const central = usarCentral();

describe("código da empresa", () => {
  it("aceita de 3 a 40 letras, números ou hífens", () => {
    for (const codigo of ["abc", "santos-bnr", "empresa-2027", "a".repeat(40)]) {
      expect(validarCodigo(codigo)).toBe(codigo);
    }
  });

  it("guarda em minúsculas e sem espaços nas pontas", () => {
    expect(validarCodigo("  Santos-BNR ")).toBe("santos-bnr");
  });

  it("recusa tamanho fora do limite", () => {
    for (const codigo of ["", "ab", " ab ", "a".repeat(41)]) {
      expect(() => validarCodigo(codigo)).toThrow(/3 a 40/);
    }
  });

  it("recusa acentos, espaços e outros caracteres", () => {
    for (const codigo of ["são-paulo", "açaí", "santos bnr", "santos_bnr", "santos.bnr", "santos\nbnr", "abc';--"]) {
      expect(() => validarCodigo(codigo)).toThrow(/sem acento/);
    }
  });
});

describe("nome do schema", () => {
  it("usa o código com sublinhados e seis dígitos aleatórios", () => {
    const nomes = Array.from({ length: 200 }, () => gerarSchema("santos-bnr"));
    for (const nome of nomes) expect(nome).toMatch(/^id_santos_bnr_\d{6}$/);
    expect(new Set(nomes).size).toBeGreaterThan(1);
  });

  it("cabe nos 63 caracteres de um nome do PostgreSQL", () => {
    expect(gerarSchema("a".repeat(40)).length).toBeLessThanOrEqual(63);
  });

  it("não é gerado a partir de um código inválido", () => {
    expect(() => gerarSchema("são-paulo")).toThrow(/sem acento/);
  });

  it("reconhece só o formato gerado", () => {
    expect(schemaValido(gerarSchema("Santos-BNR"))).toBe(true);
    for (const nome of [
      "",
      "public",
      "pg_catalog",
      "id_santos_bnr",
      "id_santos_bnr_12345",
      "id_santos_bnr_1234567",
      "id_santos-bnr_654321",
      "ID_SANTOS_BNR_654321",
      "id_santos_bnr_654321\n",
      "id_santos_bnr_654321,public",
      'id_x"; DROP SCHEMA public; --_654321',
    ]) {
      expect(schemaValido(nome), nome).toBe(false);
    }
  });
});

describe("cadastro central", () => {
  it("recusa código em uso, qualquer que seja a situação da empresa", async () => {
    for (const situacao of ["CRIANDO", "ATIVA", "INATIVA"] as const) {
      const codigo = `empresa-${situacao.toLowerCase()}`;
      await central.empresa.create({ data: { codigo, nome: "Empresa", schema: gerarSchema(codigo), situacao } });
      await expect(validarNovoCodigo(central, codigo.toUpperCase())).rejects.toThrow(/já está em uso/);
    }
    expect(await validarNovoCodigo(central, "Outra-Empresa")).toBe("outra-empresa");
  });

  it("o banco impede código e schema repetidos, e a empresa nasce incompleta", async () => {
    const dados = { codigo: "santos-bnr", nome: "Santos BNR", schema: "id_santos_bnr_654321" };
    expect((await central.empresa.create({ data: dados })).situacao).toBe("CRIANDO");
    await expect(central.empresa.create({ data: { ...dados, schema: "id_santos_bnr_123456" } })).rejects.toThrow();
    await expect(central.empresa.create({ data: { ...dados, codigo: "santos" } })).rejects.toThrow();
    expect(await central.empresa.count()).toBe(1);
  });
});
