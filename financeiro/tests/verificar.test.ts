import { beforeEach, describe, expect, it, vi } from "vitest";
import { dataDb } from "@/lib/datas";
import { criarApontamento, fecharMes, mudarStatus } from "@/modulos/apontamentos/servico";
import { salvarValorHora } from "@/modulos/configuracoes/servico";
import { conectar } from "@/modulos/integracao/conexao";
import { obterIntegracao, salvarIntegracao } from "@/modulos/integracao/credenciais";
import { criarPortal } from "@/modulos/integracao/portal";
import { AVISO_NAO_CONFIRMADO } from "@/modulos/integracao/registrar";
import { descreverVerificacao, verificarNoPortal } from "@/modulos/integracao/verificar";
import { emSP, usarBanco } from "./helpers";
import { EMAIL, SENHA } from "./liveops-falso";
import { criarPortalFalso, lancamentoPortal, SENHA_ORBIT } from "./portal-falso";

const sessao = vi.hoisted(() => ({ usuario: null as unknown }));
vi.mock("@/lib/sessao", () => ({ getSessao: async () => ({ usuario: sessao.usuario, db }) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ origin: "http://localhost", host: "localhost" }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const db = usarBanco();
const ctx = { usuarioId: 1, agora: emSP("2027-03-25T10:00:00") };
const MAR = { ano: 2027, mes: 3 };
const ZERO = { aprovados: 0, aguardando: 0, comErro: 0, semCorrespondencia: 0, alterados: 0, naoVerificados: 0, falha: null };

let falso: ReturnType<typeof criarPortalFalso>;

beforeEach(async () => {
  falso = criarPortalFalso();
  falso.estado.exigeCodigo = false;
  process.env.CHAVE_CREDENCIAIS = Buffer.alloc(32, 1).toString("base64");
  process.env.PORTAL_API_URL = falso.url;
  await salvarIntegracao(db, { email: EMAIL, senhaLiveops: SENHA, senhaOrbit: SENHA_ORBIT, liveopsUsuarioId: "10", liveopsRecursoId: "20" }, 1);
  await conectar(db, "orbit", ctx, falso.buscar);
  falso.estado.chamadas = [];
});

const ap = async (dia: number, inicio = "08:00", fim = "12:00", avisoIntegracao: string | null = null) => {
  const a = await criarApontamento(db, { numeroChamado: "12345", data: dataDb(2027, 3, dia), inicio, fim, descricao: "Teste" }, ctx);
  await db.apontamento.update({ where: { id: a.id }, data: { status: "LANCADO", avisoIntegracao } });
  return a.id;
};
const noPortal = (dia: number, extra: Record<string, unknown> = {}, inicio = "08:00", fim = "12:00") =>
  falso.estado.lancamentos.push(lancamentoPortal(`2027-03-${String(dia).padStart(2, "0")}`, inicio, fim, extra));
const ler = (id: number) => db.apontamento.findUniqueOrThrow({ where: { id } });
const verificar = () => verificarNoPortal(db, MAR, ctx, falso.buscar);
const conexao = async () => (await obterIntegracao(db, ctx.agora)).conexaoOrbit.estado;

describe("consulta do portal", () => {
  const cliente = (tempoMs?: number, buscar = falso.buscar) =>
    criarPortal({ url: falso.url, email: EMAIL, senha: SENHA_ORBIT, sessao: { token: "token-orbit", chaveApi: "chave-orbit" }, fetch: buscar, tempoMs });
  const consultar = () => cliente().lancamentosDoDia(dataDb(2027, 3, 10));

  it("lê o dia, só com GET e a sessão nos cabeçalhos", async () => {
    noPortal(10, {}, "20:00", "00:00");
    noPortal(11);
    expect(await consultar()).toEqual([
      { inicioMin: 1200, fimMin: 1440, status: "WAITING_APPROVAL", numeroChamado: "12345", motivo: null },
    ]);
    const [c] = falso.estado.chamadas;
    expect(c.url).toBe(`${falso.url}/officeservice/api/time-sheet/release-by-day?release_date=2027-03-10`);
    expect(c.init).toMatchObject({ method: "GET", redirect: "error", body: undefined });
  });

  it("dia sem lançamentos devolve lista vazia", async () => {
    expect(await consultar()).toEqual([]);
    falso.estado.respostaDoDia["2027-03-10"] = { status: 200, corpo: { data: null } };
    expect(await consultar()).toEqual([]);
  });

  it.each([
    ["sessão expirada", 401, { message: "Unauthorized" }, "sessao"],
    ["barrado", 403, "<html></html>", "inacessivel"],
    ["muitas consultas", 429, {}, "inacessivel"],
    ["recusa", 400, { message: "token-orbit" }, "recusado"],
    ["fora do ar", 503, "", "inacessivel"],
    ["resposta que não é JSON", 200, "ok", "resposta"],
    ["sem a lista", 200, {}, "resposta"],
    ["campo renomeado", 200, { data: [{ release_date: "2027-03-10", start: "08:00:00", end_at: "12:00:00", status: "APPROVED" }] }, "resposta"],
  ])("%s", async (_n, status, corpo, tipo) => {
    falso.estado.respostaDoDia["2027-03-10"] = { status, corpo };
    await expect(consultar()).rejects.toMatchObject({ tipo, message: expect.not.stringMatching(/token-orbit|chave-orbit/) });
  });

  it("desiste quando o tempo esgota", async () => {
    const lento = ((_u: string, i: RequestInit) =>
      new Promise((_r, x) => i.signal!.addEventListener("abort", () => x(new Error("tempo"))))) as unknown as typeof fetch;
    await expect(cliente(20, lento).lancamentosDoDia(dataDb(2027, 3, 10))).rejects.toMatchObject({ tipo: "inacessivel" });
  });
});

describe("verificar no portal", () => {
  it("aprovado vira OK e limpa o aviso", async () => {
    const id = await ap(10, "08:00", "12:00", AVISO_NAO_CONFIRMADO);
    noPortal(10, { status: "APPROVED", time_sheet_approval: { description: null, manager_name: "Fulano" } });
    expect(await verificar()).toEqual({ ...ZERO, aprovados: 1 });
    expect(await ler(id)).toMatchObject({ status: "OK", avisoIntegracao: null, motivoErro: null });
  });

  it.each(["WAITING_APPROVAL", "PROCESSING"])("%s continua Lançado, sem o aviso antigo", async (status) => {
    const id = await ap(10, "08:00", "12:00", "Não encontrado no portal com esta data e horário.");
    noPortal(10, { status });
    expect(await verificar()).toEqual({ ...ZERO, aguardando: 1 });
    expect(await ler(id)).toMatchObject({ status: "LANCADO", avisoIntegracao: null });
  });

  it.each([
    ["reprovado com motivo", { status: "DISAPPROVED", time_sheet_approval: { description: "Horas  a mais\n token-orbit" } }, "Reprovado no portal: Horas a mais ***"],
    ["reprovado sem motivo", { status: "DISAPPROVED" }, "Reprovado no portal, sem motivo informado."],
    ["erro com texto", { status: "ERROR_BUDGET_HOUR", error: { msg: "Sem saldo" } }, "Portal: erro no orçamento de horas (Sem saldo)"],
    ["erro em lista", { status: "ERROR_COST_VALUE", time_sheet_errors: [{ description: "Sem custo" }] }, "Portal: erro no valor de custo (Sem custo)"],
    ["erro em formato desconhecido", { status: "ERROR_IN_APPROVAL", time_sheet_errors: "x", error: 5 }, "Portal: erro na aprovação"],
    ["erro novo", { status: "ERROR_NOVO" }, "Portal: ERROR_NOVO"],
  ])("%s vira Com Erro", async (_n, extra, motivoErro) => {
    const id = await ap(10);
    noPortal(10, extra);
    expect(await verificar()).toEqual({ ...ZERO, comErro: 1 });
    expect(await ler(id)).toMatchObject({ status: "COM_ERRO", motivoErro, avisoIntegracao: null });
  });

  it.each([
    ["nada no dia", [], /Não encontrado/],
    ["outro horário", [{ fim: "12:30" }], /Não encontrado/],
    ["dois iguais", [{}, {}], /mais de um/],
    ["outro chamado", [{ description: "999 - Outro" }], /chamado 999/],
    ["status desconhecido", [{ status: "APPROVED_PARTIAL" }], /desconhecido no portal \(APPROVED_PARTIAL\)/],
    ["status vazio", [{ status: null }], /não informado/],
  ])("%s: continua Lançado com aviso", async (_n, itens, aviso) => {
    const id = await ap(10);
    for (const { fim, ...extra } of itens as Record<string, string>[]) noPortal(10, { status: "APPROVED", ...extra }, "08:00", fim);
    expect(await verificar()).toEqual({ ...ZERO, semCorrespondencia: 1 });
    expect(await ler(id)).toMatchObject({ status: "LANCADO", avisoIntegracao: expect.stringMatching(aviso) });
  });

  it("não encontrado mantém o aviso de envio não confirmado", async () => {
    const id = await ap(10, "08:00", "12:00", AVISO_NAO_CONFIRMADO);
    await verificar();
    expect((await ler(id)).avisoIntegracao).toBe(AVISO_NAO_CONFIRMADO);
  });

  it("consulta uma vez por dia e só os Lançado do mês", async () => {
    const [a, b] = [await ap(10), await ap(10, "13:00", "17:00")];
    const pendente = await ap(11);
    await mudarStatus(db, pendente, "PENDENTE", null, ctx);
    noPortal(10, { status: "APPROVED" });
    noPortal(10, { status: "DISAPPROVED" }, "13:00", "17:00");
    noPortal(11, { status: "APPROVED" });
    expect(await verificar()).toEqual({ ...ZERO, aprovados: 1, comErro: 1 });
    expect(falso.estado.consultas).toEqual(["2027-03-10"]);
    expect([(await ler(a)).status, (await ler(b)).status, (await ler(pendente)).status]).toEqual(["OK", "COM_ERRO", "PENDENTE"]);
  });

  it.each(["PENDENTE", "LANCADO"] as const)("não sobrescreve uma mudança manual para %s durante a consulta", async (status) => {
    const id = await ap(10);
    noPortal(10, { status: "APPROVED" });
    falso.estado.aoConsultar = () => mudarStatus(db, id, status, null, ctx);
    expect(await verificar()).toEqual({ ...ZERO, alterados: 1 });
    expect((await ler(id)).status).toBe(status);
  });

  it("sessão expira no meio: mantém o que já foi verificado, para e pede nova conexão", async () => {
    const ids = [await ap(10), await ap(11), await ap(12)];
    for (const d of [10, 11, 12]) noPortal(d, { status: "APPROVED" });
    falso.estado.respostaDoDia["2027-03-11"] = { status: 401, corpo: {} };
    const r = await verificar();
    expect(r).toMatchObject({ aprovados: 1, naoVerificados: 2, falha: expect.stringMatching(/Conecte de novo/) });
    expect(falso.estado.consultas).toEqual(["2027-03-10", "2027-03-11"]);
    expect(await Promise.all(ids.map(async (i) => (await ler(i)).status))).toEqual(["OK", "LANCADO", "LANCADO"]);
    expect(await conexao()).toBe("desconectado");
  });

  it("portal cai no meio: mantém o que já foi verificado, para e deixa o resto Lançado", async () => {
    const ids = [await ap(10), await ap(11), await ap(12)];
    for (const d of [10, 11, 12]) noPortal(d, { status: "APPROVED" });
    falso.estado.respostaDoDia["2027-03-11"] = { status: 503, corpo: "" };
    expect(await verificar()).toMatchObject({ aprovados: 1, naoVerificados: 2, falha: expect.stringMatching(/indisponível/) });
    expect(falso.estado.consultas).toEqual(["2027-03-10", "2027-03-11"]);
    expect(await Promise.all(ids.map(async (i) => (await ler(i)).status))).toEqual(["OK", "LANCADO", "LANCADO"]);
    expect(await conexao()).toBe("ativa");
  });

  it("falha de um só dia não impede os outros", async () => {
    await ap(10);
    const id = await ap(11);
    noPortal(11, { status: "APPROVED" });
    falso.estado.respostaDoDia["2027-03-10"] = { status: 200, corpo: "x" };
    expect(await verificar()).toMatchObject({ aprovados: 1, naoVerificados: 1, falha: expect.stringMatching(/inesperada/) });
    expect((await ler(id)).status).toBe("OK");
    expect(await conexao()).toBe("ativa");
  });

  it("portal fora do ar: informa a causa, consulta uma vez e não muda nada", async () => {
    const ids = [await ap(10), await ap(11)];
    const antes = await Promise.all(ids.map(ler));
    falso.estado.respostaDoDia["2027-03-10"] = { status: 503, corpo: "" };
    await expect(verificar()).rejects.toThrow(/indisponível/);
    expect(falso.estado.consultas).toHaveLength(1);
    expect(await Promise.all(ids.map(ler))).toEqual(antes);
  });

  it("sem conexão, com ela expirada, sem Lançado ou com o mês fechado, não chama o portal", async () => {
    await expect(verificar()).rejects.toThrow(/Não há apontamentos Lançado/);
    const id = await ap(10);
    const antes = await ler(id);
    await db.configuracao.update({ where: { id: 1 }, data: { sessaoOrbitExpiraEm: ctx.agora } });
    await expect(verificar()).rejects.toThrow(/portal Orbit expirou\. Conecte ao portal Orbit/);
    await db.configuracao.update({ where: { id: 1 }, data: { sessaoOrbit: null } });
    await expect(verificar()).rejects.toThrow(/Conecte ao portal Orbit em Configurações/);
    expect(await ler(id)).toEqual(antes);
    await mudarStatus(db, id, "OK", null, ctx);
    await salvarValorHora(db, "100", 1);
    await fecharMes(db, MAR, ctx);
    await expect(verificar()).rejects.toThrow(/fechado/);
    expect(falso.estado.chamadas).toHaveLength(0);
  });

  it("descreve o resultado", () => {
    expect(descreverVerificacao({ ...ZERO, aprovados: 2 })).toBe("Portal: 2 aprovado(s).");
    expect(descreverVerificacao({ ...ZERO, aguardando: 1, comErro: 1, naoVerificados: 3, falha: "Motivo." })).toBe(
      "Portal: 0 aprovado(s), 1 aguardando aprovação, 1 reprovado(s) ou com erro, 3 não verificado(s). Veja o motivo em cada linha. Motivo.",
    );
  });
});

describe("permissão", () => {
  it("quem não é administrador não registra nem verifica, mesmo chamando direto", async () => {
    const id = await ap(10);
    const antes = await ler(id);
    const externo = vi.spyOn(globalThis, "fetch");
    const { acaoRegistrarLiveops, acaoVerificarPortal } = await import("@/app/(app)/apontamentos/acoes");
    const fd = new FormData();
    for (const [k, v] of [["ano", "2027"], ["mes", "3"], ["ids", String(id)]]) fd.set(k, v);
    sessao.usuario = { id: 2, nome: "Maria", usuario: "maria", admin: false, modulos: ["apontamentos"] };
    for (const acao of [acaoRegistrarLiveops, acaoVerificarPortal]) {
      expect(await acao(null, fd)).toMatchObject({ erro: expect.stringMatching(/permissão/) });
    }
    expect(externo).not.toHaveBeenCalled();
    externo.mockRestore();
    expect(await ler(id)).toEqual(antes);
  });
});
