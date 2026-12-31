import { beforeEach, describe, expect, it, vi } from "vitest";
import { sair } from "@/app/(app)/acoes";
import { entrar as acaoEntrar } from "@/app/(publico)/acoes";
import type { SituacaoEmpresa } from "@/generated/central/client";
import { getUsuario } from "@/lib/sessao";
import { entrarNaEmpresa, validarSessaoDaEmpresa } from "@/modulos/auth/empresa";
import { criarUsuario } from "@/modulos/auth/servico";
import { OUTRO_SCHEMA, SCHEMA_TESTE } from "./banco";
import { usarBanco, usarCentral, usarOutraEmpresa } from "./helpers";

const navegador = vi.hoisted(() => ({ cookies: new Map<string, string>(), opcoes: null as unknown }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ origin: "http://localhost", host: "localhost" }),
  cookies: async () => ({
    get: (nome: string) => (navegador.cookies.has(nome) ? { value: navegador.cookies.get(nome) } : undefined),
    set: (nome: string, valor: string, opcoes: unknown) => {
      navegador.cookies.set(nome, valor);
      navegador.opcoes = opcoes;
    },
    delete: (nome: string) => navegador.cookies.delete(nome),
  }),
}));

const central = usarCentral();
const a = usarBanco();
const b = usarOutraEmpresa();

const T0 = new Date("2027-03-10T12:00:00Z");
const RECUSA = { name: "ErroNegocio", message: "Empresa, usuário ou senha inválidos." };
const SENHA_A = "senha-da-maria-a";
const SENHA_B = "senha-da-maria-b";
let idA: number;
let idB: number;

// `maria` existe nas duas empresas, com o mesmo id e senhas diferentes; `joao` só na primeira.
beforeEach(async () => {
  navegador.cookies.clear();
  const criar = (codigo: string, schema: string) =>
    central.empresa.create({ data: { codigo, nome: codigo, schema, situacao: "ATIVA" } });
  idA = (await criar("santos-bnr", SCHEMA_TESTE)).id;
  idB = (await criar("outra", OUTRO_SCHEMA)).id;
  await criarUsuario(a, { nome: "Maria", usuario: "maria", senha: SENHA_A, modulos: [] });
  await criarUsuario(b, { nome: "Maria", usuario: "maria", senha: SENHA_B, modulos: [] });
  await criarUsuario(a, { nome: "João", usuario: "joao", senha: SENHA_A, modulos: [] });
});

const entrar = (codigo: string, senha: string, usuario = "maria") =>
  entrarNaEmpresa(central, { codigo, usuario, senha }, T0);
const validar = (cookie?: string) => validarSessaoDaEmpresa(central, cookie, T0);
const mudarSituacao = (id: number, situacao: SituacaoEmpresa) =>
  central.empresa.update({ where: { id }, data: { situacao } });
const sessoes = async () => [await a.sessao.count(), await b.sessao.count()];

describe("login pela empresa", () => {
  it("abre a sessão na empresa do código, sem diferenciar maiúsculas", async () => {
    const cookie = await entrar(" Santos-BNR ", SENHA_A);
    expect(cookie).toMatch(new RegExp(`^${idA}\\.[\\w-]{43}$`));
    expect(await validar(cookie)).toMatchObject({ empresa: { codigo: "santos-bnr" }, usuario: { usuario: "maria" } });
    expect(await sessoes()).toEqual([1, 0]);
  });

  it("não diz se o erro está na empresa, no usuário ou na senha", async () => {
    await expect(entrar("nao-existe", SENHA_A)).rejects.toMatchObject(RECUSA);
    await expect(entrar("", SENHA_A)).rejects.toMatchObject(RECUSA);
    await expect(entrar("santos-bnr", SENHA_A, "ninguem")).rejects.toMatchObject(RECUSA);
    await expect(entrar("santos-bnr", "senha-errada")).rejects.toMatchObject(RECUSA);
    for (const situacao of ["CRIANDO", "INATIVA"] as const) {
      await mudarSituacao(idA, situacao);
      await expect(entrar("santos-bnr", SENHA_A), situacao).rejects.toMatchObject(RECUSA);
    }
    expect(await sessoes()).toEqual([0, 0]);
  });

  it("recusa usuário e senha de uma empresa com o código de outra", async () => {
    await expect(entrar("outra", SENHA_A, "joao")).rejects.toMatchObject(RECUSA);
    await expect(entrar("outra", SENHA_A)).rejects.toMatchObject(RECUSA);
    expect((await validar(await entrar("outra", SENHA_B)))?.empresa.id).toBe(idB);
  });
});

describe("sessão presa à empresa", () => {
  it("trocar a empresa no cookie não dá acesso, e a sessão original continua", async () => {
    const cookie = await entrar("santos-bnr", SENHA_A);
    await entrar("outra", SENHA_B);
    const token = cookie.split(".")[1];
    expect(await validar(`${idB}.${token}`)).toBeNull();
    expect((await validar(cookie))?.empresa.id).toBe(idA);
  });

  it("recusa cookie antigo, de empresa inexistente ou fora do formato", async () => {
    const cookie = await entrar("santos-bnr", SENHA_A);
    const token = cookie.split(".")[1];
    const invalidos = [undefined, "", token, `.${token}`, `${idA}.`, `0${cookie}`, `-${cookie}`, `${cookie}x`];
    invalidos.push(`${cookie}.${token}`, `${idB + 1000}.${token}`, `99999999999.${token}`);
    for (const invalido of invalidos) expect(await validar(invalido), String(invalido)).toBeNull();
  });

  it("desativar a empresa bloqueia a próxima requisição e o login, sem afetar as outras", async () => {
    const [cookieA, cookieB] = [await entrar("santos-bnr", SENHA_A), await entrar("outra", SENHA_B)];
    await mudarSituacao(idA, "INATIVA");
    expect(await validar(cookieA)).toBeNull();
    await expect(entrar("santos-bnr", SENHA_A)).rejects.toMatchObject(RECUSA);
    expect(await validar(cookieB)).not.toBeNull();

    await mudarSituacao(idA, "ATIVA");
    expect(await validar(await entrar("santos-bnr", SENHA_A))).not.toBeNull();
  });
});

describe("ações de entrar e sair", () => {
  const redireciona = (para: string) => ({ digest: expect.stringMatching(`^NEXT_REDIRECT;.*;${para};`) });

  it("entrar grava o cookie da empresa, e sair encerra a sessão no banco dela", async () => {
    const fd = new FormData();
    for (const [campo, valor] of [["empresa", "Santos-BNR"], ["usuario", "maria"], ["senha", SENHA_A]]) fd.set(campo, valor);
    await expect(acaoEntrar(null, fd)).rejects.toMatchObject(redireciona("/"));
    expect(navegador.cookies.get("sessao")).toMatch(new RegExp(`^${idA}\\.`));
    expect(navegador.opcoes).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    expect((await getUsuario())?.usuario).toBe("maria");
    expect(await sessoes()).toEqual([1, 0]);

    await expect(sair()).rejects.toMatchObject(redireciona("/login"));
    expect(navegador.cookies.size).toBe(0);
    expect(await sessoes()).toEqual([0, 0]);
  });

  it("entrar com dados errados mostra a mensagem e não grava cookie", async () => {
    const fd = new FormData();
    for (const [campo, valor] of [["empresa", "outra"], ["usuario", "maria"], ["senha", SENHA_A]]) fd.set(campo, valor);
    expect(await acaoEntrar(null, fd)).toMatchObject({ erro: RECUSA.message });
    expect(navegador.cookies.size).toBe(0);
  });
});
