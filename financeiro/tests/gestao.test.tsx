import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { acaoCriarUsuario } from "@/app/(app)/acoes";
import { entrar as acaoEntrar } from "@/app/(publico)/acoes";
import LoginDoGestor from "@/app/(publico)/gestao/login/page";
import * as acoes from "@/app/gestao/acoes";
import Gestao from "@/app/gestao/page";
import { clienteDaEmpresa } from "@/lib/db";
import { getSessao } from "@/lib/sessao";
import { entrarNaGestao } from "@/modulos/auth/gestor";
import { criarGestor } from "@/modulos/empresas/criacao";
import { apagarSchemas, listarSchemas, OUTRO_SCHEMA, SCHEMA_TESTE } from "./banco";
import { cicloCompleto } from "./ciclo";
import { retrato, usarBanco, usarCentral, usarOutraEmpresa } from "./helpers";
import { abrir, formulario, html, jar, redireciona, texto } from "./navegador";

vi.mock("next/headers", () => import("./navegador"));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const PREFIXO = "id_gestao_";
const SENHA = "senha-de-teste";
const RECUSA = "Empresa, usuário ou senha inválidos.";
const central = usarCentral();
const a = usarBanco();
const b = usarOutraEmpresa();

type Campos = Parameters<typeof formulario>[0];
const { sair, ...formularios } = acoes;
const enviar = (acao: keyof typeof formularios, campos: Campos = {}) => formularios[acao](null, formulario(campos));

const tela = async () => texto(await Gestao());

/** Tenta entrar na empresa e devolve o erro ou "entrou". A sessão de gestor continua no navegador. */
async function entrar(empresa: string, usuario = "admin", senha = SENHA) {
  return acaoEntrar(null, formulario({ empresa, usuario, senha })).then(
    (r) => r?.erro,
    () => "entrou",
  );
}

beforeEach(async () => {
  jar.clear();
  await apagarSchemas(PREFIXO);
  await central.empresa.create({ data: { codigo: "santos-bnr", nome: "Santos BNR", schema: SCHEMA_TESTE, situacao: "ATIVA" } });
  await central.empresa.create({ data: { codigo: "outra", nome: "Outra", schema: OUTRO_SCHEMA, situacao: "ATIVA" } });
  for (const db of [a, b]) await db.usuario.create({ data: { nome: "Admin", usuario: "admin", senhaHash: "x", admin: true } });
  await criarGestor({ usuario: "gestora", senha: SENHA });
  jar.set("gestor", await entrarNaGestao(central, { usuario: "gestora", senha: SENHA }, new Date()));
});
afterAll(() => apagarSchemas(PREFIXO));

/** Dá a senha dos testes ao administrador das duas empresas. */
async function liberarLogin() {
  const { senhaHash } = await central.gestor.findFirstOrThrow();
  for (const db of [a, b]) await db.usuario.updateMany({ data: { senhaHash } });
}

describe("acesso à gestão", () => {
  it("sem sessão de gestor, a tela e todas as ações pedem o login da gestão e nada muda", async () => {
    await liberarLogin();
    const antes = await central.empresa.findMany();
    jar.clear();
    for (const situacao of ["sem sessão", "administrador de empresa"]) {
      await expect(Gestao(), situacao).rejects.toMatchObject(redireciona("/gestao/login"));
      for (const nome of Object.keys(formularios) as (keyof typeof formularios)[]) {
        await expect(enviar(nome, { id: 1, codigo: "santos-bnr", nome: "Invadida" }), `${situacao}: ${nome}`).rejects.toMatchObject(redireciona("/gestao/login"));
      }
      expect(await entrar("santos-bnr")).toBe("entrou");
    }
    expect(await central.empresa.findMany()).toEqual(antes);
  });

  it("sem gestor cadastrado, mostra só o login", async () => {
    jar.clear();
    await central.gestor.deleteMany();
    const pagina = await html(await LoginDoGestor());
    expect(pagina.match(/<input[^>]*name="[^"]*"/g)).toHaveLength(2);
    expect(pagina.match(/<button/g)).toHaveLength(1);
    expect(pagina).not.toMatch(/criar|cadastrar/i);
  });
});

describe("lista de empresas", () => {
  it("mostra só o cadastro, o login do administrador e o regime atual, sem outros usuários, valores ou apontamentos", async () => {
    await cicloCompleto(a);
    await a.usuario.create({ data: { nome: "Maria Lima", usuario: "mlima", senhaHash: "x" } });
    await b.usuario.updateMany({ data: { nome: "Beatriz Souza", usuario: "bsouza" } });
    await b.vigenciaRegime.create({ data: { ano: 2020, mes: 1, regime: "CLT", salario: "4321.50" } });
    await central.empresa.update({ where: { id: 1 }, data: { createdAt: new Date("2027-01-02T01:30:00Z") } });
    const lista = await tela();
    expect(lista).toContain(`Santos BNR Ativa Código santos-bnr Administrador (login) admin Schema ${SCHEMA_TESTE} Regime atual PJ Criada em 01/01/2027, 22:30`);
    expect(lista).toContain(`Outra Ativa Código outra Administrador (login) bsouza Schema ${OUTRO_SCHEMA} Regime atual CLT Criada em`);
    expect(lista).not.toMatch(/4\.?321/);
    expect(lista).not.toMatch(/R\$|\d,\d\d\b|\d+ h/);
    expect(lista).not.toMatch(/maria|mlima|beatriz/i);
  });
});

describe("criar empresa pela gestão", () => {
  const dados = { nome: "Fulano ME", codigo: "Gestao-Nova", regime: "PJ", adminNome: "Fulano", adminUsuario: "fulano", senha: SENHA, confirmacao: SENHA };

  it("o administrador entra com o código e encontra a empresa vazia", async () => {
    expect(await enviar("acaoCriarEmpresa", dados)).toMatchObject({ ok: expect.stringMatching(/Código para entrar: gestao-nova\. .*trocar a senha/) });
    expect(await tela()).toMatch(/Fulano ME Ativa Código gestao-nova Administrador \(login\) fulano Schema id_gestao_nova_\d{6} /);

    expect(await entrar("gestao-nova", "fulano")).toBe("entrou");
    const sessao = await getSessao();
    expect(sessao).toMatchObject({ empresa: { nome: "Fulano ME" }, usuario: { nome: "Fulano", admin: true } });
    expect(await sessao!.db.usuario.count()).toBe(1);
    expect([await sessao!.db.apontamento.count(), await sessao!.db.movimentacao.count(), await sessao!.db.linhaPessoal.count()]).toEqual([0, 0, 0]);
    await sessao!.db.$disconnect();
  });

  it("uma empresa CLT abre sem Finanças PJ e pede o salário ao administrador", async () => {
    expect(await enviar("acaoCriarEmpresa", { ...dados, regime: "CLT" })).toMatchObject({ ok: expect.any(String) });
    expect(await tela()).toMatch(/Fulano ME Ativa Código gestao-nova Administrador \(login\) fulano Schema id_gestao_nova_\d{6} Regime atual CLT /);
    expect(await entrar("gestao-nova", "fulano")).toBe("entrou");
    const inicio = await texto(await abrir("src/app/(app)/page.tsx"));
    expect(inicio).toMatch(/salário ainda não foi informado.*Apontamentos.*Finanças pessoais/);
    expect(inicio).not.toContain("Finanças PJ");
    await expect(abrir("src/app/(app)/pj/page.tsx")).rejects.toMatchObject(redireciona("/\\?semAcesso=1"));
    expect(await texto(await abrir("src/app/(app)/pessoal/despesas/page.tsx"))).toMatch(/Salário Sistema CLT — Somente leitura/);
    await (await getSessao())!.db.$disconnect();
  });

  it("recusa código em uso e dados inválidos sem criar nada", async () => {
    const antes = await central.empresa.findMany();
    for (const [campos, erro] of [
      [{ codigo: "Santos-BNR" }, /"santos-bnr" já está em uso/],
      [{ codigo: "açúcar" }, /Código da empresa: use de 3/],
      [{ nome: " " }, /Informe o nome da empresa/],
      [{ regime: "" }, /escolha PJ ou CLT/],
      [{ adminNome: "" }, /Informe o nome/],
      [{ adminUsuario: "a b" }, /Usuário: use de 3/],
      [{ senha: "curta", confirmacao: "curta" }, /mínimo 8/],
      [{ confirmacao: `${SENHA} ` }, /não são iguais/],
    ] as [Campos, RegExp][]) {
      expect(await enviar("acaoCriarEmpresa", { ...dados, ...campos })).toMatchObject({ erro: expect.stringMatching(erro) });
    }
    expect(await central.empresa.findMany()).toEqual(antes);
    expect(await listarSchemas(PREFIXO)).toEqual([]);
  });
});

describe("alterar empresa pela gestão", () => {
  it("renomear muda só o nome, que aparece no sistema", async () => {
    await liberarLogin();
    const { codigo, schema, situacao, createdAt } = await central.empresa.findUniqueOrThrow({ where: { id: 1 } });
    expect(await enviar("acaoRenomearEmpresa", { id: 1, nome: " Santos & Cia " })).toMatchObject({ ok: "Nome alterado." });
    expect(await central.empresa.findUnique({ where: { id: 1 } })).toMatchObject({ codigo, schema, situacao, createdAt, nome: "Santos & Cia" });
    expect(await entrar("santos-bnr")).toBe("entrou");
    expect((await getSessao())?.empresa.nome).toBe("Santos & Cia");
    expect(await enviar("acaoRenomearEmpresa", { id: 1, nome: "x".repeat(81) })).toMatchObject({ erro: expect.stringMatching(/até 80/) });
  });

  it("desativar bloqueia quem está conectado e o login; reativar devolve o acesso aos mesmos dados", async () => {
    await liberarLogin();
    await cicloCompleto(a);
    await entrar("santos-bnr");
    const [deA, deB] = [await retrato(a), await retrato(b)];

    expect(await enviar("acaoDesativarEmpresa", { id: 1 })).toMatchObject({ ok: "Empresa desativada." });
    expect(await tela()).toContain("Santos BNR Desativada");
    expect(await getSessao()).toBeNull();
    await expect(acaoCriarUsuario(null, new FormData())).rejects.toMatchObject(redireciona("/login"));
    expect(await entrar("santos-bnr")).toBe(RECUSA);
    expect([await retrato(a), await retrato(b)]).toEqual([deA, deB]);
    expect(await entrar("outra")).toBe("entrou");

    expect(await enviar("acaoReativarEmpresa", { id: 1 })).toMatchObject({ ok: "Empresa reativada." });
    expect(await retrato(a)).toEqual(deA);
    expect(await entrar("santos-bnr")).toBe("entrou");
  });

  it("uma empresa incompleta só pode ser descartada, e uma completa não pode", async () => {
    const schema = `${PREFIXO}parada_000001`;
    await central.empresa.create({ data: { codigo: "gestao-parada", nome: "Parada", schema } });
    await central.$executeRawUnsafe(`CREATE SCHEMA "${schema}"; CREATE TABLE "${schema}"."Usuario" (id INT)`);
    expect(await tela()).toMatch(/Parada Incompleta Código gestao-parada Schema \S+ Criada em .*Descarte a empresa/);
    expect(await entrar("gestao-parada")).toBe(RECUSA);
    for (const acao of ["acaoDesativarEmpresa", "acaoReativarEmpresa"] as const) {
      expect(await enviar(acao, { id: 3 })).toMatchObject({ erro: expect.stringMatching(/só pode ser descartada/) });
    }

    expect(await enviar("acaoDescartarEmpresa", { codigo: "gestao-parada" })).toMatchObject({ ok: "Empresa descartada." });
    expect(await listarSchemas(PREFIXO)).toEqual([]);
    expect(await central.empresa.count()).toBe(2);

    const deA = await retrato(a);
    for (const situacao of ["ATIVA", "INATIVA"] as const) {
      await central.empresa.update({ where: { id: 1 }, data: { situacao } });
      expect(await enviar("acaoDescartarEmpresa", { codigo: "santos-bnr" })).toMatchObject({ erro: expect.stringMatching(/Só uma empresa incompleta/) });
    }
    expect(await retrato(a)).toEqual(deA);
    expect(clienteDaEmpresa(SCHEMA_TESTE)).toBe(a);
  });

  it("sair encerra a sessão do gestor", async () => {
    await expect(sair()).rejects.toMatchObject(redireciona("/gestao/login"));
    await expect(Gestao()).rejects.toMatchObject(redireciona("/gestao/login"));
  });
});
