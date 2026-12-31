import { unstable_doesMiddlewareMatch as passaPeloProxy } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sair } from "@/app/(app)/acoes";
import { entrar, entrarComoGestor } from "@/app/(publico)/acoes";
import { sair as sairDaGestao } from "@/app/gestao/acoes";
import { exigir, getSessao } from "@/lib/sessao";
import { exigirGestor, getGestor } from "@/lib/sessao-gestor";
import { entrarNaGestao, validarSessaoDoGestor } from "@/modulos/auth/gestor";
import { criarUsuario, MSG_BLOQUEIO } from "@/modulos/auth/servico";
import { criarGestor } from "@/modulos/empresas/criacao";
import { config, proxy } from "@/proxy";
import { rodar, SCHEMA_TESTE } from "./banco";
import { usarBanco, usarCentral } from "./helpers";
import { formulario, jar, opcoes, redireciona } from "./navegador";

vi.mock("next/headers", () => import("./navegador"));

const central = usarCentral();
const a = usarBanco();

const T0 = new Date("2027-03-10T12:00:00Z");
const depois = (minutos: number) => new Date(T0.getTime() + minutos * 60_000);
const HORA = 60;
const SENHA = "senha-do-gestor";
const RECUSA = "Usuário ou senha inválidos.";

const entrarEm = (senha: string, quando = T0, usuario = "gestora") => entrarNaGestao(central, { usuario, senha }, quando);
const validar = (token: string, quando = T0) => validarSessaoDoGestor(central, token, quando);

beforeEach(async () => {
  jar.clear();
  await criarGestor({ usuario: "gestora", senha: SENHA });
});

describe("login do gestor", () => {
  it("abre a sessão, e a recusa não diz se o erro está no usuário ou na senha", async () => {
    expect(await validar(await entrarEm(SENHA, T0, " gestora "))).toEqual({ id: 1, usuario: "gestora" });
    await expect(entrarEm("senha-errada")).rejects.toThrow(RECUSA);
    await expect(entrarEm(SENHA, T0, "outra")).rejects.toThrow(RECUSA);
    expect(await central.sessaoGestor.count()).toBe(1);
  });

  it("bloqueia por 15 minutos após 5 erros em 15 minutos, mesmo com a senha certa", async () => {
    for (let i = 0; i < 4; i++) await expect(entrarEm("senha-errada", depois(i))).rejects.toThrow(RECUSA);
    await expect(entrarEm("senha-errada", depois(4))).rejects.toThrow(MSG_BLOQUEIO);
    await expect(entrarEm(SENHA, depois(18))).rejects.toThrow(MSG_BLOQUEIO);
    expect(await central.sessaoGestor.count()).toBe(0);
    await entrarEm(SENHA, depois(20));

    // O login certo zera a contagem, e erros espaçados não somam.
    for (let i = 0; i < 6; i++) await expect(entrarEm("senha-errada", depois(30 + 16 * i))).rejects.toThrow(RECUSA);
  });

  it("a sessão vence após 8 horas sem uso ou 7 dias do login", async () => {
    const parada = await entrarEm(SENHA);
    expect(await validar(parada, depois(8 * HORA))).not.toBeNull();
    expect(await validar(parada, depois(16 * HORA + 1))).toBeNull();
    expect(await central.sessaoGestor.count()).toBe(0);

    const usada = await entrarEm(SENHA);
    for (let h = 7; h <= 7 * 24; h += 7) expect(await validar(usada, depois(h * HORA)), `${h} h`).not.toBeNull();
    expect(await validar(usada, depois(7 * 24 * HORA + 1))).toBeNull();
  });
});

describe("sessões separadas", () => {
  it("a sessão de uma área não abre a outra, nem com o valor do cookie trocado de lugar", async () => {
    await central.empresa.create({ data: { codigo: "empresa-a", nome: "A", schema: SCHEMA_TESTE, situacao: "ATIVA" } });
    const admin = await criarUsuario(a, { nome: "Ana", usuario: "ana", senha: SENHA, modulos: [] });
    await a.usuario.update({ where: { id: admin.id }, data: { admin: true } });

    await expect(entrar(null, formulario({ empresa: "empresa-a", usuario: "ana", senha: SENHA }))).rejects.toMatchObject(redireciona("/"));
    const daEmpresa = jar.get("sessao")!;
    await expect(exigirGestor()).rejects.toMatchObject(redireciona("/gestao/login"));
    for (const valor of [daEmpresa, daEmpresa.split(".")[1]]) {
      jar.set("gestor", valor);
      expect(await getGestor()).toBeNull();
    }

    jar.clear();
    await expect(entrarComoGestor(null, formulario({ usuario: "gestora", senha: SENHA }))).rejects.toMatchObject(redireciona("/gestao"));
    const doGestor = jar.get("gestor")!;
    expect(opcoes.get("gestor")).toMatchObject({ httpOnly: true, sameSite: "lax" });
    await expect(exigir("financas-pessoais")).rejects.toMatchObject(redireciona("/login"));
    for (const valor of [doGestor, `1.${doGestor}`]) {
      jar.set("sessao", valor);
      expect(await getSessao()).toBeNull();
    }

    // As duas podem ficar abertas no mesmo navegador, e sair de uma não encerra a outra.
    jar.set("sessao", daEmpresa);
    await expect(sairDaGestao()).rejects.toMatchObject(redireciona("/gestao/login"));
    expect([await getGestor(), (await getSessao())?.usuario.usuario]).toEqual([null, "ana"]);
    expect([await central.sessaoGestor.count(), await a.sessao.count()]).toEqual([0, 1]);
    jar.set("gestor", await entrarEm(SENHA, new Date()));
    await expect(sair()).rejects.toMatchObject(redireciona("/login"));
    expect([(await getGestor())?.usuario, await getSessao()]).toEqual(["gestora", null]);
  });

  it("sem o cookie certo, o proxy manda para o login de cada área", async () => {
    const destino = (caminho: string, cookie = "") =>
      proxy(new NextRequest(`http://localhost${caminho}`, { headers: { cookie } })).headers.get("location");
    expect(destino("/gestao", "sessao=1.x")).toBe("http://localhost/gestao/login");
    expect(destino("/gestao", "gestor=x")).toBeNull();
    expect(destino("/pessoal", "gestor=x")).toBe("http://localhost/login");
    expect(destino("/pessoal", "sessao=1.x")).toBeNull();
    const passa = (url: string) => passaPeloProxy({ config, url, nextConfig: {} });
    expect([passa("/login"), passa("/gestao/login"), passa("/gestao"), passa("/pj")]).toEqual([false, false, true, true]);
  });
});

describe("comando que cria o gestor", () => {
  const comando = (argumentos: string[], senhas: string[] = []) =>
    rodar("scripts/empresa.mjs", ["gestor", ...argumentos], { entrada: senhas.map((s) => `${s}\n`).join("") }).fim;

  it("cria com a senha lida do terminal, sem mostrá-la", async () => {
    const { codigo, saida } = await comando(["novo.gestor"], ["outra-senha", "outra-senha"]);
    expect(saida).toMatch(/Gestor "novo\.gestor" criado\. Endereço para entrar: \/gestao/);
    expect(saida).not.toContain("outra-senha");
    expect(codigo).toBe(0);
    expect(await entrarEm("outra-senha", T0, "novo.gestor")).toMatch(/^[\w-]{43}$/);
  });

  it("recusa usuário repetido, dados inválidos e senha no próprio comando, sem alterar nada", async () => {
    const antes = await central.gestor.findMany();
    expect(await comando(["gestora"], ["outra-senha", "outra-senha"])).toMatchObject({ codigo: 1, saida: expect.stringMatching(/Já existe um gestor/) });
    expect(await comando(["gestor2"], ["curta", "curta"])).toMatchObject({ codigo: 1, saida: expect.stringMatching(/mínimo 8/) });
    expect(await comando(["gestor 2"], ["outra-senha", "outra-senha"])).toMatchObject({ codigo: 1, saida: expect.stringMatching(/Usuário: use de 3/) });
    expect(await comando(["gestor2", "outra-senha"])).toMatchObject({ codigo: 2, saida: expect.stringMatching(/Uso:/) });
    expect(await central.gestor.findMany()).toEqual(antes);
  });
});
