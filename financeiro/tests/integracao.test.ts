import { beforeEach, describe, expect, it } from "vitest";
import { cifrar, decifrar } from "@/lib/cripto";
import { dataDb, dataIso } from "@/lib/datas";
import { diaNaoUtil, pascoa } from "@/lib/feriados";
import { criarApontamento, editarApontamento, fecharMes, mudarStatus } from "@/modulos/apontamentos/servico";
import { salvarValorHora } from "@/modulos/configuracoes/servico";
import { obterIntegracao, removerSenha, salvarIntegracao } from "@/modulos/integracao/credenciais";
import { abrirLiveops, conectar as conectarSistema, confirmarCodigo, validadeDoToken } from "@/modulos/integracao/conexao";
import { criarLiveops } from "@/modulos/integracao/liveops";
import { AVISO_NAO_CONFIRMADO, registrarNoLiveops } from "@/modulos/integracao/registrar";
import { desconectar } from "@/modulos/integracao/sessao";
import { emSP, usarBanco } from "./helpers";
import { CODIGO, criarLiveopsFalso, EMAIL, SENHA } from "./liveops-falso";

const db = usarBanco();
const ctx = { usuarioId: 1, agora: emSP("2027-03-25T10:00:00") };
const MAR = { ano: 2027, mes: 3 };
const CHAVE = Buffer.alloc(32, 1).toString("base64");
const OUTRA_CHAVE = Buffer.alloc(32, 2).toString("base64");
const DADOS = { email: EMAIL, senhaLiveops: SENHA, senhaOrbit: "senha-orbit", liveopsUsuarioId: "10", liveopsRecursoId: "20" };

let falso: ReturnType<typeof criarLiveopsFalso>;

beforeEach(() => {
  falso = criarLiveopsFalso();
  process.env.CHAVE_CREDENCIAIS = CHAVE;
  process.env.LIVEOPS_API_URL = falso.url;
});

const ap = (dia: number, inicio = "08:00", fim = "12:00", numeroChamado = "12345", mes = 3) =>
  criarApontamento(db, { numeroChamado, data: dataDb(2027, mes, dia), inicio, fim, descricao: 'Ajuste <b> & "teste"' }, ctx);
const ler = (id: number) => db.apontamento.findUniqueOrThrow({ where: { id } });
const registrar = (...ids: number[]) => registrarNoLiveops(db, MAR, ids, ctx, falso.buscar);
const conectar = (agora = ctx.agora) => conectarSistema(db, "liveops", { ...ctx, agora }, falso.buscar);
const confirmar = (codigo: string, agora = ctx.agora) => confirmarCodigo(db, "liveops", codigo, { ...ctx, agora }, falso.buscar);
const conexao = async (agora = ctx.agora) => (await obterIntegracao(db, agora)).conexaoLiveops;
const minutosDepois = (n: number) => new Date(ctx.agora.getTime() + n * 60_000);
const jwt = (exp: number) => `x.${Buffer.from(JSON.stringify({ exp })).toString("base64url")}.y`;
const ZERO = { lancados: 0, recusados: 0, naoEnviados: 0, naoConfirmados: 0 };

describe("cifragem", () => {
  it("vai e volta, sem repetir o resultado", () => {
    const a = cifrar("çé 123 ", "x");
    expect(a).not.toContain("123");
    expect(cifrar("çé 123 ", "x")).not.toBe(a);
    expect(decifrar(a, "x")).toBe("çé 123 ");
  });

  it("recusa chave errada, chave ausente, outro campo e texto adulterado", () => {
    const a = cifrar("segredo", "x");
    expect(() => decifrar(a, "y")).toThrow(/CHAVE_CREDENCIAIS mudou/);
    expect(() => decifrar(a.slice(0, -4) + "AAAA", "x")).toThrow(/mudou/);
    expect(() => decifrar("lixo", "x")).toThrow(/mudou/);
    process.env.CHAVE_CREDENCIAIS = OUTRA_CHAVE;
    expect(() => decifrar(a, "x")).toThrow(/mudou/);
    process.env.CHAVE_CREDENCIAIS = "";
    expect(() => cifrar("segredo", "x")).toThrow(/Defina CHAVE_CREDENCIAIS/);
  });
});

describe("dias não úteis", () => {
  it("calcula a Páscoa", () => {
    expect([2019, 2026, 2027, 2038].map((a) => dataIso(pascoa(a)))).toEqual(["2019-04-21", "2026-04-05", "2027-03-28", "2038-04-25"]);
  });

  it("reconhece fim de semana, feriados fixos e móveis", () => {
    const nao = [[2027, 3, 6], [2027, 3, 7], [2026, 12, 25], [2026, 11, 20], [2026, 2, 16], [2026, 2, 17], [2026, 4, 3], [2026, 6, 4], [2027, 3, 26], [2027, 5, 27]];
    for (const [a, m, d] of nao) expect(diaNaoUtil(dataDb(a, m, d)), `${d}/${m}/${a}`).toBe(true);
    for (const [a, m, d] of [[2027, 3, 10], [2026, 12, 24], [2026, 2, 18]]) expect(diaNaoUtil(dataDb(a, m, d))).toBe(false);
  });
});

describe("credenciais", () => {
  it("guarda cifrado e não devolve as senhas para a tela", async () => {
    await salvarIntegracao(db, DADOS, 1);
    const c = await db.configuracao.findUniqueOrThrow({ where: { id: 1 } });
    expect(JSON.stringify(c)).not.toContain(SENHA);
    const tela = await obterIntegracao(db);
    expect(tela).toEqual({ email: EMAIL, temSenhaLiveops: true, temSenhaOrbit: true, liveopsUsuarioId: 10, liveopsRecursoId: 20, temChave: true, conexaoLiveops: { estado: "desconectado", expiraEm: null }, conexaoOrbit: { estado: "desconectado", expiraEm: null } });
  });

  it("senha em branco mantém a atual e cada uma pode ser removida", async () => {
    await salvarIntegracao(db, DADOS, 1);
    const antes = await db.configuracao.findUniqueOrThrow({ where: { id: 1 } });
    await salvarIntegracao(db, { ...DADOS, senhaLiveops: "", senhaOrbit: "nova" }, 1);
    const depois = await db.configuracao.findUniqueOrThrow({ where: { id: 1 } });
    expect(depois.senhaLiveops).toBe(antes.senhaLiveops);
    expect(depois.senhaOrbit).not.toBe(antes.senhaOrbit);
    await removerSenha(db, "liveops", 1);
    expect(await obterIntegracao(db)).toMatchObject({ temSenhaLiveops: false, temSenhaOrbit: true });
    await expect(conectar()).rejects.toThrow(/senha do LiveOps/);
  });

  it("valida e-mail, ids e chave", async () => {
    await expect(salvarIntegracao(db, { ...DADOS, email: "x" }, 1)).rejects.toThrow(/E-mail/);
    for (const id of ["0", "-1", "1.5", "abc", "99999999999"]) {
      await expect(salvarIntegracao(db, { ...DADOS, liveopsUsuarioId: id }, 1)).rejects.toThrow(/inteiro positivo/);
    }
    process.env.CHAVE_CREDENCIAIS = "";
    await expect(salvarIntegracao(db, DADOS, 1)).rejects.toThrow(/CHAVE_CREDENCIAIS/);
    expect((await obterIntegracao(db)).temChave).toBe(false);
  });
});

describe("cliente do LiveOps", () => {
  const cliente = (extra = {}) =>
    criarLiveops({ url: falso.url, email: EMAIL, senha: SENHA, usuarioId: 10, recursoId: 20, fetch: falso.buscar, ...extra });

  it("exige endereço https", () => {
    expect(() => cliente({ url: undefined })).toThrow(/LIVEOPS_API_URL/);
    expect(() => cliente({ url: "http://liveops.exemplo.com" })).toThrow(/https/);
    expect(() => cliente({ url: "x" })).toThrow(/inválido/);
  });

  it("distingue login recusado, indisponível e resposta inesperada", async () => {
    await expect(cliente({ senha: "errada" }).entrar()).rejects.toMatchObject({ tipo: "login" });
    falso.estado.interferir = () => ({ corpo: { access_token: "t", userName: "outro@exemplo.com" } });
    await expect(cliente().entrar()).rejects.toMatchObject({ tipo: "login" });
    falso.estado.interferir = () => ({ status: 503 });
    await expect(cliente().entrar()).rejects.toMatchObject({ tipo: "inacessivel" });
    falso.estado.interferir = () => ({ corpo: "<html>" });
    await expect(cliente().entrar()).rejects.toMatchObject({ tipo: "resposta" });
    falso.estado.interferir = () => ({ corpo: { outro: 1 } });
    await expect(cliente().entrar()).rejects.toMatchObject({ tipo: "resposta" });
  });

  it("desiste quando o tempo esgota", async () => {
    const lento = ((_u: string, i: RequestInit) =>
      new Promise((_r, rejeitar) => i.signal!.addEventListener("abort", () => rejeitar(i.signal!.reason)))) as unknown as typeof fetch;
    await expect(cliente({ fetch: lento, tempoMs: 20 }).entrar()).rejects.toMatchObject({ tipo: "inacessivel" });
  });

  it("não deixa senha nem token na mensagem de recusa", async () => {
    const c = cliente({ token: "token-secreto" });
    falso.estado.interferir = () => ({ status: 400, corpo: { ExceptionMessage: `Inválido ${SENHA} token-secreto` } });
    await expect(c.buscarChamado("12345")).rejects.toThrow("O LiveOps recusou (400): Inválido *** ***");
  });

  it("pede o relatório no formato esperado e não segue redirecionamento", async () => {
    const c = cliente({ token: "token-secreto" });
    await c.horasNoDia(dataDb(2027, 3, 31), "12345");
    const { init } = falso.estado.chamadas.at(-1)!;
    expect(JSON.parse(String(init.body))).toEqual({
      StartDate: "Wed Dec 31 1969",
      EndDate: "Wed Dec 31 1969",
      StartDateAloc: "Wed Mar 31 2027",
      EndDateAloc: "Thu Apr 01 2027",
      ShowZeroEntry: false,
      TechnicalResourceId: 20,
    });
    expect(init.redirect).toBe("error");
  });
});

describe("conexão com código", () => {
  beforeEach(async () => {
    falso.estado.exigeCodigo = true;
    await salvarIntegracao(db, DADOS, 1);
  });

  it("conecta com senha e código, com o conteúdo certo", async () => {
    expect(await conectar()).toBe("codigo");
    expect(await conexao()).toEqual({ estado: "pendente", expiraEm: minutosDepois(10) });
    await confirmar(CODIGO);
    expect(await conexao()).toEqual({ estado: "ativa", expiraEm: null });
    const envios = falso.estado.chamadas.map((c) => Object.fromEntries(new URLSearchParams(String(c.init.body))));
    const comum = { grant_type: "password", username: EMAIL, language: "br", loginType: "2" };
    expect(envios).toEqual([
      { ...comum, password: SENHA },
      { ...comum, password: "", mfa_code: CODIGO, mfa_session: "mfa-secreta-1" },
    ]);
  });

  it("conecta direto quando o código não é exigido", async () => {
    falso.estado.exigeCodigo = false;
    expect(await conectar()).toBe("conectado");
    expect((await conexao()).estado).toBe("ativa");
  });

  it("guarda token e sessão cifrados e não os devolve para a tela", async () => {
    await conectar();
    for (const passo of [async () => {}, () => confirmar(CODIGO)]) {
      await passo();
      const banco = JSON.stringify(await db.configuracao.findUniqueOrThrow({ where: { id: 1 } }));
      for (const texto of [banco, JSON.stringify(await obterIntegracao(db, ctx.agora))]) {
        expect(texto).not.toMatch(/token-secreto|mfa-secreta|123456/);
      }
    }
  });

  it("código incorreto permite tentar de novo, com a sessão nova e o mesmo prazo", async () => {
    await conectar();
    await expect(confirmar("000000", minutosDepois(3))).rejects.toMatchObject({ tipo: "codigo" });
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

  it("recusa código mal formado, sem conexão iniciada ou fora do prazo, sem chamar o LiveOps", async () => {
    await expect(confirmar(CODIGO)).rejects.toThrow(/prazo/);
    await conectar();
    const chamadas = falso.estado.chamadas.length;
    for (const c of ["", "12345", "1234567", "12345a"]) await expect(confirmar(c)).rejects.toThrow(/6 dígitos/);
    await expect(confirmar(CODIGO, minutosDepois(10))).rejects.toThrow(/prazo/);
    expect((await conexao(minutosDepois(10))).estado).toBe("desconectado");
    expect(falso.estado.chamadas).toHaveLength(chamadas);
  });

  it.each([
    ["ERROR.MFA_SESSION_EXPIRED", "prazo", "desconectado"],
    ["ERROR.MFA_BLOCKED", "bloqueado", "desconectado"],
    ["invalid_grant", "login", "desconectado"],
    ["ERROR.MFA_UNAVAILABLE", "codigo", "pendente"],
  ])("na confirmação, %s", async (error, tipo, estado) => {
    await conectar();
    falso.estado.interferir = () => ({ status: 400, corpo: { error, error_description: "" } });
    await expect(confirmar(CODIGO)).rejects.toMatchObject({ tipo });
    expect((await conexao()).estado).toBe(estado);
  });

  it("fora do ar na confirmação mantém o código pendente", async () => {
    await conectar();
    falso.estado.interferir = () => ({ status: 503 });
    await expect(confirmar(CODIGO)).rejects.toMatchObject({ tipo: "inacessivel" });
    falso.estado.interferir = null;
    await confirmar(CODIGO);
    expect((await conexao()).estado).toBe("ativa");
  });

  it("usa a duração informada pelo LiveOps, com folga de 5 minutos", async () => {
    falso.estado.interferir = () => ({ corpo: { access_token: "t", userName: EMAIL, expires_in: 28800 } });
    await conectar();
    expect(await conexao()).toEqual({ estado: "ativa", expiraEm: minutosDepois(475) });
    expect((await conexao(minutosDepois(475))).estado).toBe("expirada");
  });

  it("mostra o nome do erro do login, mas nenhum outro texto da resposta", async () => {
    falso.estado.interferir = () => ({ status: 400, corpo: { error: "ERROR.LOGIN.OUTRO", error_description: "detalhe interno" } });
    await expect(conectar()).rejects.toThrow(/recusou o login \(400, ERROR\.LOGIN\.OUTRO\)/);
    falso.estado.interferir = () => ({ status: 400, corpo: { error: "texto livre com senha-do-liveops" } });
    await expect(conectar()).rejects.toThrow(/recusou o login \(400, sem detalhe\)/);
  });

  it("página de bloqueio não é tratada como senha errada e mantém o código pendente", async () => {
    falso.estado.interferir = () => ({ status: 403, corpo: "<html>Just a moment...</html>" });
    await expect(conectar()).rejects.toMatchObject({ tipo: "inacessivel", message: expect.stringMatching(/barrado.*403/) });
    falso.estado.interferir = null;
    await conectar();
    falso.estado.interferir = () => ({ status: 403, corpo: "<html>Just a moment...</html>" });
    await expect(confirmar(CODIGO)).rejects.toMatchObject({ tipo: "inacessivel" });
    expect((await conexao()).estado).toBe("pendente");
  });

  it.each([
    ["ERROR.LOGIN.BLOCKED", "bloqueado"],
    ["ERROR.MFA_BLOCKED", "bloqueado"],
    ["ERROR.MFA_UNAVAILABLE", "inacessivel"],
    ["ERROR.MFA_REQUIRED", "resposta"],
    ["invalid_grant", "login"],
  ])("ao conectar, %s sem sessão não deixa conexão", async (error, tipo) => {
    falso.estado.interferir = () => ({ status: 400, corpo: { error } });
    await expect(conectar()).rejects.toMatchObject({ tipo });
    expect((await conexao()).estado).toBe("desconectado");
  });

  it("nenhuma mensagem de erro leva senha, código, token ou sessão", async () => {
    await conectar();
    const segredos = `${SENHA} ${CODIGO} token-secreto mfa-secreta-1`;
    for (const error of ["ERROR.MFA_INVALID_CODE", "ERROR.MFA_BLOCKED", "outro"]) {
      await conectar();
      falso.estado.interferir = () => ({ status: 400, corpo: { error, error_description: segredos, Message: segredos } });
      const e = await confirmar(CODIGO).catch((x: Error) => x);
      expect(String((e as Error).message)).not.toMatch(/senha-do-liveops|123456|token-secreto|mfa-secreta/);
      falso.estado.interferir = null;
    }
  });

  it("lê a validade do token, com folga, e ignora token sem validade", async () => {
    expect(validadeDoToken("token-secreto")).toBeNull();
    expect(validadeDoToken(`x.${Buffer.from("{}").toString("base64url")}.y`)).toBeNull();
    falso.estado.exigeCodigo = false;
    falso.estado.token = jwt(minutosDepois(60).getTime() / 1000);
    await conectar();
    expect(await conexao()).toEqual({ estado: "ativa", expiraEm: minutosDepois(55) });
    expect((await conexao(minutosDepois(55))).estado).toBe("expirada");
    await expect(abrirLiveops(db, { ...ctx, agora: minutosDepois(55) }, falso.buscar)).rejects.toThrow(/expirou/);
  });

  it("trocar e-mail ou senha, remover a senha e desconectar encerram só a sessão certa", async () => {
    falso.estado.exigeCodigo = false;
    const semSenhas = { ...DADOS, senhaLiveops: "", senhaOrbit: "" };
    const orbit = async () => (await db.configuracao.findUniqueOrThrow({ where: { id: 1 } })).sessaoOrbit;
    const abrirDuas = async () => {
      await salvarIntegracao(db, DADOS, 1);
      await conectar();
      await db.configuracao.update({ where: { id: 1 }, data: { sessaoOrbit: "x" } });
    };
    const casos: [() => Promise<unknown>, string, string | null][] = [
      [() => salvarIntegracao(db, { ...semSenhas, liveopsUsuarioId: "11" }, 1), "ativa", "x"],
      [() => salvarIntegracao(db, { ...semSenhas, senhaLiveops: "nova" }, 1), "desconectado", "x"],
      [() => salvarIntegracao(db, { ...semSenhas, senhaOrbit: "nova" }, 1), "ativa", null],
      [() => salvarIntegracao(db, { ...semSenhas, email: "outra@exemplo.com" }, 1), "desconectado", null],
      [() => removerSenha(db, "liveops", 1), "desconectado", "x"],
      [() => desconectar(db, "orbit", 1), "ativa", null],
      [() => desconectar(db, "liveops", 1), "desconectado", "x"],
    ];
    for (const [mudar, liveops, doOrbit] of casos) {
      await abrirDuas();
      await mudar();
      expect([(await conexao()).estado, await orbit()]).toEqual([liveops, doOrbit]);
    }
    await expect(desconectar(db, "outro", 1)).rejects.toThrow(/inválido/);
  });

  it("não grava a sessão se a senha mudou enquanto o LiveOps respondia", async () => {
    falso.estado.interferir = async () => {
      falso.estado.interferir = null;
      await salvarIntegracao(db, { ...DADOS, senhaLiveops: "nova" }, 1);
    };
    await expect(conectar()).rejects.toThrow(/foi alterada/);
    expect((await conexao()).estado).toBe("desconectado");
  });

  it("chave trocada mostra desconectado e pede as senhas", async () => {
    await conectar();
    process.env.CHAVE_CREDENCIAIS = OUTRA_CHAVE;
    expect((await conexao()).estado).toBe("desconectado");
    await expect(confirmar(CODIGO)).rejects.toThrow(/Informe as senhas de novo/);
  });
});

describe("registrar no LiveOps", () => {
  beforeEach(async () => {
    await salvarIntegracao(db, DADOS, 1);
    await conectar();
    falso.estado.chamadas.length = 0;
  });

  it("lança só os escolhidos, com o conteúdo certo", async () => {
    const [a, b] = [await ap(10), await ap(11)];
    expect(await registrar(a.id)).toEqual({ ...ZERO, lancados: 1 });
    const lido = await ler(a.id);
    expect(lido).toMatchObject({ status: "LANCADO", avisoIntegracao: null });
    expect(lido.lancadoEm).toBeInstanceOf(Date);
    expect((await ler(b.id)).status).toBe("PENDENTE");
    expect(falso.estado.entradas).toHaveLength(1);
    expect(falso.estado.entradas[0].json).toMatchObject({
      ticketId: 12346,
      technicalResourceId: 20,
      projectId: 77,
      areaId: 5,
      isPrivate: true,
      ticketEntryDescription: "Ajuste &lt;b&gt; &amp; &quot;teste&quot;",
      ticketEntryHourMode: 2,
      entryDateAllocate: "2027-03-10T00:00:00.000Z",
      ticketEntryHour: {
        hourType: 0,
        hourProfile: 2,
        morningStartHour: "2027-03-10T08:00:00.000Z",
        morningEndHour: "2027-03-10T12:00:00.000Z",
        afternoonStartHour: null,
      },
    });
  });

  it("lança vários do mesmo dia e chamado, com horas quebradas", async () => {
    const ids = [(await ap(10, "08:00", "08:20")).id, (await ap(10, "09:00", "09:50")).id, (await ap(10, "13:00", "17:10")).id];
    expect(await registrar(...ids)).toEqual({ ...ZERO, lancados: 3 });
  });

  it.each([
    ["chamado inexistente", () => delete falso.estado.chamados["12345"], /não encontrado/],
    ["chamado finalizado", () => (falso.estado.chamados["12345"].TicketStatusId = 8), /finalizado/],
    ["conta não alocada", () => (falso.estado.alocado = false), /alocada/],
  ])("não envia: %s", async (_nome, preparar, motivo) => {
    const a = await ap(10);
    preparar();
    expect(await registrar(a.id)).toEqual({ ...ZERO, naoEnviados: 1 });
    const lido = await ler(a.id);
    expect(lido.status).toBe("PENDENTE");
    expect(lido.avisoIntegracao).toMatch(motivo);
    expect(falso.estado.entradas).toHaveLength(0);
  });

  it("não envia outro mês sem permissão do chamado", async () => {
    falso.estado.chamados["12345"].EnablePreviousDate = false;
    const a = await ap(10, "08:00", "12:00", "12345", 2);
    await registrarNoLiveops(db, { ano: 2027, mes: 2 }, [a.id], ctx, falso.buscar);
    expect((await ler(a.id)).avisoIntegracao).toMatch(/outro mês/);
    const b = await ap(10);
    expect((await registrar(b.id)).lancados).toBe(1);
  });

  it("um item com problema não impede os outros", async () => {
    const [a, b] = [await ap(10, "20:00", "24:00"), await ap(11)];
    expect(await registrar(a.id, b.id)).toEqual({ ...ZERO, naoEnviados: 1, lancados: 1 });
    expect((await ler(a.id)).avisoIntegracao).toMatch(/24:00/);
  });

  it("não duplica horas que já estão no LiveOps", async () => {
    falso.estado.entradas.push({ chamado: "12345", dia: "2027-03-10", criada: "2027-03-20", horas: 4, json: {} });
    const [a, b] = [await ap(10), await ap(11)];
    expect(await registrar(a.id, b.id)).toEqual({ ...ZERO, naoEnviados: 1, lancados: 1 });
    expect(await ler(a.id)).toMatchObject({ status: "PENDENTE", avisoIntegracao: expect.stringMatching(/duplicidade/) });
  });

  it("dois envios simultâneos geram um lançamento", async () => {
    const a = await ap(10);
    // Segura as duas execuções até ambas terminarem as conferências.
    let chegaram = 0;
    let liberar = () => {};
    const juntos = new Promise<void>((r) => (liberar = r));
    falso.estado.interferir = async (rota) => {
      if (rota.includes("ticketEntryHours") && chegaram < 2) {
        if (++chegaram === 2) liberar();
        await juntos;
      }
    };
    const r = await Promise.all([registrar(a.id), registrar(a.id)]);
    expect(falso.estado.entradas).toHaveLength(1);
    expect(r.reduce((s, x) => s + x.lancados, 0)).toBe(1);
    expect((await ler(a.id)).status).toBe("LANCADO");
  });

  it("recusa vira Com Erro com o motivo", async () => {
    const a = await ap(10);
    falso.estado.interferir = (rota) => (rota.endsWith("/entry") ? { status: 400, corpo: { ExceptionMessage: "Período bloqueado" } } : undefined);
    expect(await registrar(a.id)).toEqual({ ...ZERO, recusados: 1 });
    expect(await ler(a.id)).toMatchObject({ status: "COM_ERRO", avisoIntegracao: null, motivoErro: expect.stringContaining("Período bloqueado") });
  });

  it.each([
    ["conexão cai", () => { throw new TypeError("fetch failed"); }],
    ["erro 500", () => ({ status: 500 })],
  ])("resultado incerto fica Lançado com aviso e não é reenviado: %s", async (_n, falha) => {
    const a = await ap(10);
    falso.estado.interferir = (rota) => (rota.endsWith("/entry") ? falha() : undefined);
    expect(await registrar(a.id)).toEqual({ ...ZERO, naoConfirmados: 1 });
    expect(await ler(a.id)).toMatchObject({ status: "LANCADO", avisoIntegracao: AVISO_NAO_CONFIRMADO, lancadoEm: null });
    await expect(registrar(a.id)).rejects.toThrow(/Selecione/);
  });

  it("sem as horas no relatório, fica sem confirmação", async () => {
    const a = await ap(10);
    falso.estado.relatorioVazio = true;
    expect(await registrar(a.id)).toEqual({ ...ZERO, naoConfirmados: 1 });
    expect((await ler(a.id)).status).toBe("LANCADO");
  });

  it("reutiliza a sessão, sem novo login", async () => {
    await registrar((await ap(10)).id);
    await registrar((await ap(11)).id);
    expect(falso.estado.entradas).toHaveLength(2);
    expect(falso.estado.chamadas.filter((c) => c.rota === "/v2/auth")).toHaveLength(0);
  });

  it("sessão expira no meio do lote: mantém o que foi lançado e deixa o resto pendente", async () => {
    const [a, b, c] = [await ap(10), await ap(11), await ap(12)];
    let buscas = 0;
    falso.estado.interferir = (rota) => {
      if (rota.endsWith("listwithcount") && ++buscas === 2) falso.estado.sessaoExpirada = true;
    };
    expect(await registrar(a.id, b.id, c.id)).toEqual({ ...ZERO, lancados: 1, naoEnviados: 2 });
    expect(buscas).toBe(2);
    expect((await ler(a.id)).status).toBe("LANCADO");
    for (const x of [b, c]) {
      expect(await ler(x.id)).toMatchObject({ status: "PENDENTE", avisoIntegracao: expect.stringMatching(/Conecte de novo/) });
    }
    expect((await conexao()).estado).toBe("desconectado");
  });

  it("sessão recusada no próprio envio volta para Pendente e pode ser lançada depois", async () => {
    const [a, b] = [await ap(10), await ap(11)];
    falso.estado.interferir = (rota) => (rota.endsWith("/entry") ? { status: 401 } : undefined);
    expect(await registrar(a.id, b.id)).toEqual({ ...ZERO, naoEnviados: 2 });
    expect(falso.estado.chamadas.filter((c) => c.rota.endsWith("/entry"))).toHaveLength(1);
    expect(await ler(a.id)).toMatchObject({ status: "PENDENTE", motivoErro: null, avisoIntegracao: expect.stringMatching(/Conecte de novo/) });
    falso.estado.interferir = null;
    await expect(registrar(a.id)).rejects.toThrow(/Conecte ao LiveOps/);
    await conectar();
    expect(await registrar(a.id)).toEqual({ ...ZERO, lancados: 1 });
  });

  it("sessão expira logo depois do envio: fica sem confirmação, não volta para Pendente", async () => {
    const [a, b] = [await ap(10), await ap(11)];
    falso.estado.interferir = (rota) => {
      if (rota.endsWith("ticketEntryHours") && falso.estado.entradas.length) return { status: 401 };
    };
    expect(await registrar(a.id, b.id)).toEqual({ ...ZERO, naoConfirmados: 1, naoEnviados: 1 });
    expect(await ler(a.id)).toMatchObject({ status: "LANCADO", avisoIntegracao: AVISO_NAO_CONFIRMADO });
    expect((await ler(b.id)).status).toBe("PENDENTE");
  });

  it("falta de conexão ou de configuração não muda nada nem inicia login", async () => {
    const a = await ap(10);
    const antes = await ler(a.id);
    await desconectar(db, "liveops", 1);
    await expect(registrar(a.id)).rejects.toThrow(/Conecte ao LiveOps/);
    falso.estado.exigeCodigo = true;
    await conectar();
    await expect(registrar(a.id)).rejects.toThrow(/Conecte ao LiveOps/);
    await confirmar(CODIGO);
    falso.estado.chamadas.length = 0;
    await salvarIntegracao(db, { ...DADOS, senhaLiveops: "", senhaOrbit: "", liveopsRecursoId: "" }, 1);
    await expect(registrar(a.id)).rejects.toThrow(/recurso técnico/);
    process.env.CHAVE_CREDENCIAIS = OUTRA_CHAVE;
    await expect(registrar(a.id)).rejects.toThrow(/Informe as senhas de novo/);
    expect(falso.estado.chamadas).toHaveLength(0);
    expect(await ler(a.id)).toEqual(antes);
  });

  it("LiveOps fora do ar no meio: para de consultar e deixa os demais pendentes", async () => {
    const ids = [(await ap(10)).id, (await ap(11)).id, (await ap(12)).id];
    falso.estado.interferir = (rota) => (rota.endsWith("listwithcount") ? { status: 503 } : undefined);
    expect(await registrar(...ids)).toEqual({ ...ZERO, naoEnviados: 3 });
    expect(falso.estado.chamadas.filter((c) => c.rota.endsWith("listwithcount"))).toHaveLength(1);
  });

  it("mês fechado é recusado sem chamar o LiveOps", async () => {
    const a = await ap(10);
    await mudarStatus(db, a.id, "OK", null, ctx);
    await salvarValorHora(db, "100", 1);
    await fecharMes(db, MAR, ctx);
    await expect(registrar(a.id)).rejects.toThrow(/fechado/);
    expect(falso.estado.chamadas).toHaveLength(0);
  });

  it("editar ou mudar o status limpa o aviso; Com Erro para Lançado não reenvia", async () => {
    const a = await ap(10);
    const comAviso = () => db.apontamento.update({ where: { id: a.id }, data: { avisoIntegracao: "x" } });
    await comAviso();
    await editarApontamento(db, a.id, { numeroChamado: "12345", data: a.data, inicio: "08:00", fim: "11:00", descricao: "y" }, ctx);
    expect((await ler(a.id)).avisoIntegracao).toBeNull();
    await comAviso();
    await mudarStatus(db, a.id, "COM_ERRO", "Reprovado", ctx);
    await mudarStatus(db, a.id, "LANCADO", null, ctx);
    expect(await ler(a.id)).toMatchObject({ avisoIntegracao: null, motivoErro: null, status: "LANCADO" });
    await expect(registrar(a.id)).rejects.toThrow(/Selecione/);
    expect(falso.estado.entradas).toHaveLength(0);
  });
});
