import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { clienteDaEmpresa } from "@/lib/db";
import { entrarNaEmpresa, validarSessaoDaEmpresa } from "@/modulos/auth/empresa";
import { criarEmpresa, descartarEmpresa } from "@/modulos/empresas/criacao";
import { gerarSchema } from "@/modulos/empresas/regras";
import { apagarSchemas, copiarMigracoes, listarSchemas, rodar } from "./banco";
import { usarCentral } from "./helpers";

const central = usarCentral();
const PREFIXO = "id_criacao_";
const SENHA = "senha-da-ana";
const nova = (codigo = "criacao-nova") => ({ codigo, nome: " Nova Empresa ", regime: "PJ", admin: { nome: "Ana", usuario: "ana", senha: SENHA } });
const entrar = (codigo: string) => entrarNaEmpresa(central, { codigo, usuario: "ana", senha: SENHA }, new Date());

const limpar: (() => void)[] = [];
beforeAll(() => apagarSchemas(PREFIXO));
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  for (const fn of limpar.splice(0)) fn();
  await apagarSchemas(PREFIXO);
});

function migracoesDoTeste(cli?: string) {
  const copia = copiarMigracoes(cli);
  limpar.push(copia.apagar);
  return copia;
}

describe("criar empresa", () => {
  it("fica disponível com o primeiro administrador e sem dados", async () => {
    const { codigo, schema } = await criarEmpresa(nova("Criacao-Nova"));
    expect(schema).toMatch(/^id_criacao_nova_\d{6}$/);
    expect(await central.empresa.findMany()).toMatchObject([{ codigo: "criacao-nova", nome: "Nova Empresa", schema, situacao: "ATIVA" }]);

    const sessao = await validarSessaoDaEmpresa(central, await entrar(codigo), new Date());
    expect(sessao?.usuario).toMatchObject({ id: 1, nome: "Ana", usuario: "ana", admin: true });
    const db = clienteDaEmpresa(schema);
    const { createdAt } = await db.usuario.findUniqueOrThrow({ where: { id: 1 } });
    expect(Math.abs(Date.now() - createdAt.getTime())).toBeLessThan(60_000);
    expect(await Promise.all([db.apontamento.count(), db.conta.count(), db.linhaPessoal.count(), db.configuracao.count()])).toEqual([0, 0, 0, 0]);
    expect(await db.vigenciaRegime.findMany()).toMatchObject([{ ano: 2000, mes: 1, regime: "PJ", salario: null }]);
    await db.$disconnect();
  });

  it("falha em uma migração desfaz tudo, e o mesmo código pode ser usado de novo", async () => {
    const erros = vi.spyOn(console, "error").mockImplementation(() => {});
    const copia = migracoesDoTeste();
    copia.acrescentar(`CREATE TABLE "Sobra" (id INT); SELECT * FROM tabela_que_nao_existe;`);
    vi.stubEnv("PASTA_MIGRACOES", copia.pasta);
    await expect(criarEmpresa(nova())).rejects.toThrow(/falhou e foi desfeita/);
    expect(String(erros.mock.calls[0][0])).toMatch(/tabela_que_nao_existe/);
    expect(await central.empresa.count()).toBe(0);
    expect(await listarSchemas(PREFIXO)).toEqual([]);

    vi.unstubAllEnvs();
    await criarEmpresa(nova());
    expect(await entrar("criacao-nova")).toMatch(/^\d+\./);
  }, 60_000);

  it("recusa código em uso, qualquer que seja a situação da empresa", async () => {
    for (const situacao of ["CRIANDO", "ATIVA", "INATIVA"] as const) {
      const codigo = `criacao-${situacao.toLowerCase()}`;
      await central.empresa.create({ data: { codigo, nome: "Empresa", schema: gerarSchema(codigo), situacao } });
      await expect(criarEmpresa(nova(codigo.toUpperCase()))).rejects.toThrow(`O código "${codigo}" já está em uso.`);
    }
    expect(await central.empresa.count()).toBe(3);
    expect(await listarSchemas(PREFIXO)).toEqual([]);
  });

  it("confere os dados antes de gravar", async () => {
    const { admin } = nova();
    for (const [dados, mensagem] of [
      [nova("a b"), /3 a 40/],
      [{ ...nova(), nome: " " }, /nome da empresa/],
      [{ ...nova(), regime: "autônomo" }, /escolha PJ ou CLT/],
      [{ ...nova(), admin: { ...admin, nome: "" } }, /Informe o nome/],
      [{ ...nova(), admin: { ...admin, usuario: "a b" } }, /Usuário/],
      [{ ...nova(), admin: { ...admin, senha: "curta" } }, /mínimo 8/],
    ] as const) {
      await expect(criarEmpresa(dados)).rejects.toThrow(mensagem);
    }
    expect(await central.empresa.count()).toBe(0);
  });
});

describe("criação interrompida", () => {
  it("fica incompleta, não aceita login e pode ser descartada; durante a criação, nada mais começa", async () => {
    // Um Prisma CLI que só termina junto com o comando, para derrubá-lo no meio da criação.
    const copia = migracoesDoTeste("setInterval(() => { try { process.kill(process.ppid, 0) } catch { process.exit() } }, 50)");
    const respostas = `PJ\nAna\nana\n${SENHA}\n${SENHA}\n`;
    const { processo, fim } = rodar("scripts/empresa.mjs", ["criar", "criacao-parada", "Parada"], { entrada: respostas, env: { PASTA_MIGRACOES: copia.pasta } });
    await vi.waitFor(async () => expect(await listarSchemas(PREFIXO)).toHaveLength(1), { timeout: 10_000, interval: 50 });

    await expect(criarEmpresa(nova())).rejects.toThrow(/Outra empresa está sendo criada/);
    await expect(descartarEmpresa("criacao-parada")).rejects.toThrow(/Outra empresa está sendo criada/);
    processo.kill("SIGKILL");
    await fim;

    expect(await central.empresa.findMany()).toMatchObject([{ codigo: "criacao-parada", situacao: "CRIANDO" }]);
    await expect(entrar("criacao-parada")).rejects.toThrow(/inválidos/);
    await descartarEmpresa("Criacao-Parada");
    expect(await central.empresa.count()).toBe(0);
    expect(await listarSchemas(PREFIXO)).toEqual([]);
  });

  it("empresa que já ficou disponível não pode ser descartada", async () => {
    for (const situacao of ["ATIVA", "INATIVA"] as const) {
      const schema = gerarSchema("criacao-pronta");
      await central.empresa.create({ data: { codigo: `criacao-${situacao.toLowerCase()}`, nome: "Pronta", schema, situacao } });
      await central.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
      await expect(descartarEmpresa(`criacao-${situacao.toLowerCase()}`)).rejects.toThrow(/Só uma empresa incompleta/);
    }
    await expect(descartarEmpresa("criacao-nenhuma")).rejects.toThrow(/Só uma empresa incompleta/);
    expect(await central.empresa.count()).toBe(2);
    expect(await listarSchemas(PREFIXO)).toHaveLength(2);
  });
});

describe("comando", () => {
  it("cria a empresa com as respostas do terminal, sem mostrar a senha", async () => {
    const { codigo, saida } = await rodar("scripts/empresa.mjs", ["criar", "Criacao-Comando", "Pelo Comando"], { entrada: `clt\nAna\nana\n${SENHA}\n${SENHA}\n` }).fim;
    expect(saida).toMatch(/Código para entrar: criacao-comando/);
    expect(saida).not.toContain(SENHA);
    expect(codigo).toBe(0);
    const sessao = await validarSessaoDaEmpresa(central, await entrar("criacao-comando"), new Date());
    expect(sessao?.usuario).toMatchObject({ usuario: "ana", regime: "CLT" });
    await sessao!.db.$disconnect();
  });

  it("recusa respostas inválidas e uso errado", async () => {
    for (const [entrada, erro] of [
      [`PJ\nAna\nana\n${SENHA}\noutra-senha\n`, "As senhas não são iguais."],
      ["MEI\n", "escolha PJ ou CLT"],
    ]) {
      expect(await rodar("scripts/empresa.mjs", ["criar", "criacao-comando", "X"], { entrada }).fim).toMatchObject({ codigo: 1, saida: expect.stringContaining(erro) });
    }
    for (const argumentos of [[], ["criar"], ["criar", "so-codigo"], ["apagar", "x"], ["toString"]]) {
      expect(await rodar("scripts/empresa.mjs", argumentos).fim).toMatchObject({ codigo: 2, saida: expect.stringContaining("Uso:") });
    }
    expect(await central.empresa.count()).toBe(0);
  });
});
