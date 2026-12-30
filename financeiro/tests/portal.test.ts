import { beforeEach, describe, expect, it } from "vitest";
import { decifrar } from "@/lib/cripto";
import { conectar as conectarSistema, confirmarCodigo } from "@/modulos/integracao/conexao";
import { obterIntegracao, salvarIntegracao } from "@/modulos/integracao/credenciais";
import { codificarSenha, criarPortal } from "@/modulos/integracao/portal";
import { desconectar } from "@/modulos/integracao/sessao";
import { emSP, usarBanco } from "./helpers";
import { CODIGO, criarLiveopsFalso, EMAIL, SENHA } from "./liveops-falso";
import { criarPortalFalso, lerCPassword, SENHA_ORBIT } from "./portal-falso";

const VETOR = "U2FsdGVkX18BAgMEBQYHCCpiZqmNmMKqu5QoVhFkWy4=";
const db = usarBanco();
const ctx = { usuarioId: 1, agora: emSP("2027-03-25T10:00:00") };
const DADOS = { email: EMAIL, senhaLiveops: SENHA, senhaOrbit: SENHA_ORBIT, liveopsUsuarioId: "10", liveopsRecursoId: "20" };

let falso: ReturnType<typeof criarPortalFalso>;

beforeEach(async () => {
  falso = criarPortalFalso();
  process.env.CHAVE_CREDENCIAIS = Buffer.alloc(32, 1).toString("base64");
  process.env.PORTAL_API_URL = falso.url;
  await salvarIntegracao(db, DADOS, 1);
});

const conectar = (agora = ctx.agora) => conectarSistema(db, "orbit", { ...ctx, agora }, falso.buscar);
const confirmar = (codigo: string, agora = ctx.agora) => confirmarCodigo(db, "orbit", codigo, { ...ctx, agora }, falso.buscar);
const conexao = async (agora = ctx.agora) => (await obterIntegracao(db, agora)).conexaoOrbit;
const minutosDepois = (n: number) => new Date(ctx.agora.getTime() + n * 60_000);
const jwt = (d: Date) => `x.${Buffer.from(JSON.stringify({ exp: d.getTime() / 1000 })).toString("base64url")}.y`;
const linha = () => db.configuracao.findUniqueOrThrow({ where: { id: 1 } });

describe("senha no formato do portal", () => {
  it("é igual à do OpenSSL e muda a cada envio", () => {
    expect(codificarSenha("sénha-orbit", Buffer.from([1, 2, 3, 4, 5, 6, 7, 8]))).toBe(VETOR);
    expect(codificarSenha("a")).not.toBe(codificarSenha("a"));
    expect(lerCPassword(codificarSenha("çé 123 "))).toBe("çé 123 ");
  });
});

describe("conexão com o portal", () => {
  it("conecta com senha e código, com o conteúdo certo", async () => {
    expect(await conectar()).toBe("codigo");
    expect(await conexao()).toEqual({ estado: "pendente", expiraEm: minutosDepois(10) });
    await confirmar(CODIGO);
    expect(await conexao()).toEqual({ estado: "ativa", expiraEm: null });
    const [a, b] = falso.estado.chamadas;
    expect([a.url, b.url]).toEqual([`${falso.url}/auth`, `${falso.url}/auth`]);
    expect(a.corpo).toEqual({ username: EMAIL, cPassword: expect.any(String) });
    expect(b.corpo).toEqual({ username: EMAIL, mfa_code: CODIGO, mfa_session: "mfa-orbit-1" });
    expect(a.init).toMatchObject({ method: "POST", redirect: "error" });
  });

  it("conecta direto quando o código não é exigido", async () => {
    falso.estado.exigeCodigo = false;
    expect(await conectar()).toBe("conectado");
    expect((await conexao()).estado).toBe("ativa");
  });

  it("guarda só o token e a chave, cifrados, e não devolve nada à tela", async () => {
    await conectar();
    await confirmar(CODIGO);
    const c = await linha();
    for (const t of [JSON.stringify(c), JSON.stringify(await obterIntegracao(db, ctx.agora))]) {
      expect(t).not.toMatch(/token-orbit|chave-orbit|mfa-orbit|123456/);
    }
    expect(JSON.parse(decifrar(c.sessaoOrbit!, "sessaoOrbit"))).toEqual({ tipo: "ativa", token: "token-orbit", chaveApi: "chave-orbit" });
  });

  it("a validade é a que vencer primeiro, com folga de 5 minutos", async () => {
    falso.estado.exigeCodigo = false;
    falso.estado.expirationDate = minutosDepois(120).toISOString();
    await conectar();
    expect((await conexao()).expiraEm).toEqual(minutosDepois(115));
    falso.estado.token = jwt(minutosDepois(60));
    await conectar();
    expect((await conexao()).expiraEm).toEqual(minutosDepois(55));
    falso.estado.expirationDate = "inválida";
    await conectar();
    expect((await conexao()).expiraEm).toEqual(minutosDepois(55));
  });

  it("código incorreto permite tentar de novo, com a sessão nova e o mesmo prazo", async () => {
    await conectar();
    await expect(confirmar("000000", minutosDepois(3))).rejects.toMatchObject({ tipo: "codigo", message: expect.stringMatching(/incorreto/) });
    expect(await conexao()).toEqual({ estado: "pendente", expiraEm: minutosDepois(10) });
    await confirmar(CODIGO);
    expect((await conexao()).estado).toBe("ativa");
  });

  it("pedir outro código substitui o anterior", async () => {
    await conectar();
    await conectar(minutosDepois(5));
    expect((await conexao()).expiraEm).toEqual(minutosDepois(15));
    await confirmar(CODIGO);
    expect((await conexao()).estado).toBe("ativa");
  });

  it("fora do prazo ou mal formado, não chama o portal", async () => {
    await conectar();
    await expect(confirmar("12345")).rejects.toThrow(/6 dígitos/);
    await expect(confirmar(CODIGO, minutosDepois(10))).rejects.toThrow(/prazo/);
    expect(falso.estado.chamadas).toHaveLength(1);
  });

  it.each([
    ["sessão do código expirada", 400, { message: "Sua sessão de autenticação expirou. Entre de novo." }, "prazo", "desconectado"],
    ["bloqueio", 400, { message: "Password attempts exceeded" }, "bloqueado", "desconectado"],
    ["bloqueio informado com 500", 500, { message: "Password attempts exceeded" }, "bloqueado", "desconectado"],
    ["outra recusa", 400, { message: "CodeMismatch" }, "codigo", "pendente"],
    ["fora do ar", 503, "", "inacessivel", "pendente"],
    ["barrado", 403, { message: "Forbidden" }, "inacessivel", "pendente"],
    ["resposta sem token nem código", 200, { data: {} }, "resposta", "pendente"],
    ["token sem a chave", 200, { token: "t", data: {} }, "resposta", "pendente"],
  ])("na confirmação, %s", async (_n, status, corpo, tipo, estado) => {
    await conectar();
    falso.estado.resposta = { status, corpo };
    await expect(confirmar(CODIGO)).rejects.toMatchObject({ tipo });
    expect((await conexao()).estado).toBe(estado);
  });

  it.each([
    ["senha errada", 400, { message: "Incorrect username or password." }, "login", /senha Orbit/],
    ["senha errada com 403", 403, { message: "Usuário ou senha inválidos" }, "login", /senha Orbit/],
    ["bloqueio", 400, { message: "Password attempts exceeded" }, "bloqueado", /Aguarde/],
    ["nova senha obrigatória", 400, { newPasswordRequired: true }, "login", /nova senha/],
    ["página de bloqueio", 403, "<html></html>", "inacessivel", /barrado/],
    ["fora do ar", 502, "", "inacessivel", /indisponível/],
    ["resposta que não é JSON", 200, "ok", "resposta", /inesperada/],
    ["outro usuário", 200, { token: "t", data: { pk: "p", username: "outro@exemplo.com" } }, "login", /usuário diferente/],
  ])("ao conectar, %s não deixa conexão", async (_n, status, corpo, tipo, mensagem) => {
    falso.estado.resposta = { status, corpo };
    await expect(conectar()).rejects.toMatchObject({ tipo, message: expect.stringMatching(mensagem) });
    expect((await conexao()).estado).toBe("desconectado");
  });

  it("nenhuma mensagem de erro leva senha, código, token ou sessão", async () => {
    const segredos = `${SENHA_ORBIT} ${CODIGO} token-orbit mfa-orbit-1`;
    for (const status of [400, 403, 500]) {
      falso.estado.resposta = null;
      await conectar();
      falso.estado.resposta = { status, corpo: { message: segredos } };
      for (const tentativa of [() => confirmar(CODIGO), () => conectar()]) {
        const e = (await tentativa().then(() => null, (x: Error) => x))!;
        expect(e.message).not.toMatch(/senha-orbit|123456|token-orbit|mfa-orbit/);
      }
    }
  });

  it("sem resposta, sem e-mail ou sem senha, explica o motivo", async () => {
    const mudo = (async () => {
      throw new Error("rede");
    }) as unknown as typeof fetch;
    await expect(conectarSistema(db, "orbit", ctx, mudo)).rejects.toThrow(/portal Orbit não respondeu/);
    await db.configuracao.update({ where: { id: 1 }, data: { senhaOrbit: null } });
    await expect(conectar()).rejects.toThrow(/senha Orbit/);
    expect(() => criarPortal({ url: "http://x.com", email: EMAIL, senha: "s" })).toThrow(/https/);
  });

  it("as conexões do LiveOps e do portal são independentes", async () => {
    const liveops = criarLiveopsFalso();
    process.env.LIVEOPS_API_URL = liveops.url;
    await conectarSistema(db, "liveops", ctx, liveops.buscar);
    await conectar();
    await confirmar(CODIGO);
    await desconectar(db, "orbit", 1);
    const c = await obterIntegracao(db, ctx.agora);
    expect([c.conexaoLiveops.estado, c.conexaoOrbit.estado]).toEqual(["ativa", "desconectado"]);
  });
});
