import { globSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as geral from "@/app/(app)/acoes";
import * as ap from "@/app/(app)/apontamentos/acoes";
import * as pessoal from "@/app/(app)/pessoal/acoes";
import * as pj from "@/app/(app)/pj/acoes";
import { entrar } from "@/app/(publico)/acoes";
import type { Estado } from "@/lib/acao";
import { gerarHash } from "@/modulos/auth/credenciais";
import { OUTRO_SCHEMA, SCHEMA_TESTE } from "./banco";
import { emSP, retrato, usarBanco, usarCentral, usarOutraEmpresa } from "./helpers";
import { abrir, formulario, html, jar, redireciona } from "./navegador";

// Duas empresas com os mesmos ids em todas as tabelas. As telas e as ações reais rodam na sessão da
// empresa A: nada da B pode aparecer, contar nas somas ou mudar.

vi.mock("next/headers", () => import("./navegador"));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const central = usarCentral();
const a = usarBanco();
const b = usarOutraEmpresa();

type Acao = (prev: Estado, fd: FormData) => Promise<Estado>;
type Campos = Parameters<typeof formulario>[0];
type Passo = [Acao, Campos];

const SENHA = "senha-de-teste";
const FEV = { ano: 2027, mes: 2 };
const MAR = { ano: 2027, mes: 3 };
const sessao = { a: "", b: "" };

const usarSessao = (empresa: "a" | "b") => jar.set("sessao", sessao[empresa]);

async function executar([acao, campos]: Passo) {
  const r = await acao(null, formulario(campos));
  expect(r, `${JSON.stringify(campos)} → ${r?.erro}`).toMatchObject({ ok: expect.any(String) });
}

/** Preenche a empresa da sessão atual. A mesma sequência gera os mesmos ids nas duas empresas. */
async function preencher(marca: string, n: number) {
  const linha = { tipoOrigem: "Tipo", descricao: `Avulsa ${marca}`, diaVencimento: 12 };
  const passos: Passo[] = [
    [geral.acaoSalvarRegime, { regime: "PJ", valorHora: 100 + n }],
    [geral.acaoSalvarRegime, { regime: "CLT", salario: 4000 + n, inicio: "2027-05" }],
    [geral.acaoSalvarVencimento, { diaVencimentoPadrao: 5 + n }],
    [geral.acaoSalvarIntegracao, { email: `${marca}@exemplo.com`, senhaLiveops: "x", senhaOrbit: "y", liveopsUsuarioId: n, liveopsRecursoId: n }],
    [geral.acaoCriarUsuario, { nome: `Colega ${marca}`, usuario: "colega", senha: SENHA, confirmacao: SENHA, modulos: ["apontamentos"] }],
    [ap.acaoCriar, { numeroChamado: 100 + n, data: "2027-02-10", inicio: "08:00", fim: `1${n}:00`, descricao: `Fevereiro ${marca}` }],
    [ap.acaoStatus, { id: 1, status: "OK" }],
    [ap.acaoFechar, FEV],
    [ap.acaoCriar, { numeroChamado: 200 + n, data: "2027-03-10", inicio: "08:00", fim: `1${n}:00`, descricao: `Março ${marca}` }],
    [pj.acaoRegistrarNota, { id: 1, numero: `NF ${marca}`, dataEmissao: "2027-03-01" }],
    [pj.acaoConfirmarRecebimento, { id: 1, data: "2027-03-15" }],
    [pj.acaoCriarCategoria, { nome: `Categoria ${marca}` }],
    [pj.acaoCriarModelo, { descricao: `Modelo ${marca}`, categoriaId: 1, valor: 50 + n, diaVencimento: 5, periodicidade: "MENSAL", inicio: "2027-01-01", ativa: "on" }],
    [pj.acaoGerarDespesas, MAR],
    [pj.acaoPagarDespesa, { id: 1, data: "2027-03-16" }],
    [pj.acaoCriarDespesa, { descricao: `Despesa ${marca}`, categoriaId: 1, valor: 30 + n, vencimento: "2027-03-22" }],
    [pj.acaoOutraReceita, { descricao: `Receita ${marca}`, categoriaId: 1, valor: 500 + n, data: "2027-03-02" }],
    [pj.acaoCriarCaixinha, { nome: `Caixinha ${marca}`, descricao: marca }],
    [pj.acaoCriarCaixinha, { nome: `Vazia ${marca}` }],
    [pj.acaoTransferir, { origemId: 1, destino: 2, valor: 40 + n, data: "2027-03-17", descricao: `Guardar ${marca}` }],
    [pj.acaoTransferir, { origemId: 1, destino: "pessoal", valor: 200 + n, data: "2027-03-18", descricao: `Salário ${marca}` }],
    [pessoal.acaoAdicionarAvulsa, { ...MAR, ...linha, grupo: "DESPESA", valor: 25 + n }],
    [pessoal.acaoCriarCompromisso, { ...linha, descricao: `Compromisso ${marca}`, grupo: "DESPESA", valor: 60 + n, inicio: "2027-03" }],
    [pessoal.acaoCriarContaPessoal, { nome: `Reserva ${marca}`, descricao: marca }],
    [pessoal.acaoMovimentarContaPessoal, { contaId: 1, data: "2027-03-10", valor: 80 + n, tipo: "GUARDAR", descricao: `Guardado ${marca}` }],
  ];
  for (const passo of passos) await executar(passo);
}

/** Preenche a B e deixa janeiro aberto nela: um SQL direto na empresa errada acusaria esse mês na A. */
async function preencherOutra() {
  usarSessao("b");
  await preencher("Marca-b", 2);
  await executar([ap.acaoCriar, { numeroChamado: 1, data: "2027-01-10", inicio: "08:00", fim: "09:00", descricao: "Janeiro Marca-b" }]);
}

const paginas = globSync("src/app/(app)/**/page.tsx").map((p) => p.replaceAll("\\", "/")).sort();

/** HTML de todas as telas da empresa da sessão atual. */
async function telas() {
  const todas: Record<string, string> = {};
  for (const [pagina, busca] of [...paginas.map((p) => [p, {}] as const), ["src/app/(app)/pessoal/despesas/page.tsx", { aba: "recorrentes" }] as const]) {
    todas[`${pagina} ${JSON.stringify(busca)}`] = await html(await abrir(pagina, busca));
  }
  return todas;
}

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: emSP("2027-03-20T12:00:00") });
  vi.stubEnv("CHAVE_CREDENCIAIS", Buffer.alloc(32, 1).toString("base64"));
});
afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  jar.clear();
  const senhaHash = await gerarHash(SENHA);
  for (const [empresa, db, schema] of [["a", a, SCHEMA_TESTE], ["b", b, OUTRO_SCHEMA]] as const) {
    await central.empresa.create({ data: { codigo: `empresa-${empresa}`, nome: empresa, schema, situacao: "ATIVA" } });
    await db.usuario.create({ data: { nome: `Admin Marca-${empresa}`, usuario: "admin", senhaHash, admin: true } });
    await expect(entrar(null, formulario({ empresa: `empresa-${empresa}`, usuario: "admin", senha: SENHA }))).rejects.toMatchObject(redireciona("/"));
    sessao[empresa] = jar.get("sessao")!;
  }
});

describe("sem sessão", () => {
  it("nenhuma tela ou ação chega ao banco", async () => {
    jar.clear();
    expect(paginas.length).toBeGreaterThanOrEqual(17);
    for (const pagina of paginas) await expect(abrir(pagina), pagina).rejects.toMatchObject(redireciona("/login"));
    for (const [nome, acao] of Object.entries({ ...geral, ...ap, ...pj, ...pessoal })) {
      await expect((acao as Acao)(null, new FormData()), nome).rejects.toMatchObject(redireciona("/login"));
    }
  });
});

describe("duas empresas com os mesmos ids", () => {
  it("as telas de uma não mostram nem somam dados da outra", async () => {
    usarSessao("a");
    await preencher("Marca-a", 1);
    const antes = await telas();
    await preencherOutra();
    usarSessao("a");
    const depois = await telas();

    expect(depois).toEqual(antes);
    for (const [tela, html] of Object.entries(depois)) {
      expect(html, tela).not.toMatch(/Marca-b/i);
      if (!tela.includes("/senha/")) expect(html, tela).toMatch(/Marca-a/i);
    }
  });

  const linha = { tipoOrigem: "Outro", descricao: "Alterada", diaVencimento: 20 };
  const apontamento = { id: 2, numeroChamado: 999, data: "2027-03-11", inicio: "13:00", fim: "14:00", descricao: "Alterado" };
  const modelo = { descricao: "Alterado", valor: 1, diaVencimento: 9, periodicidade: "ANUAL", inicio: "2027-01-01", ativa: "on" };
  const modulos: Record<string, Passo[]> = {
    Apontamentos: [
      [ap.acaoEditar, apontamento],
      [ap.acaoStatus, { id: 2, status: "OK" }],
      [ap.acaoFechar, MAR],
      [ap.acaoCancelarFechamento, MAR],
      [ap.acaoExcluir, { id: 2 }],
    ],
    "Finanças PJ": [
      [pj.acaoEditarCategoria, { id: 1, nome: "Alterada", ativa: "on" }],
      [pj.acaoEditarModelo, { id: 1, ...modelo }],
      [pj.acaoGerarDespesas, { ano: 2027, mes: 1 }],
      [pj.acaoEditarDespesa, { id: 2, descricao: "Alterada", valor: 2, vencimento: "2027-03-23" }],
      [pj.acaoCancelarDespesa, { id: 2 }],
      [pj.acaoReativarDespesa, { id: 2 }],
      [pj.acaoExcluirDespesa, { id: 2 }],
      [pj.acaoEditarCaixinha, { id: 2, nome: "Alterada", ativa: "on" }],
      [pj.acaoTransferir, { origemId: 2, destino: 1, valor: 5, data: "2027-03-19", descricao: "Volta" }],
      [pj.acaoTransferir, { origemId: 2, destino: "pessoal", valor: 5, data: "2027-03-19", descricao: "Pessoal" }],
      [pj.acaoExcluirCaixinha, { id: 3 }],
    ],
    "Finanças pessoais": [
      [pessoal.acaoValor, { ...MAR, linhaId: 1, valor: 99 }],
      [pessoal.acaoPago, { ...MAR, linhaId: 1, pago: 1 }],
      [pessoal.acaoEditarLinha, { id: 1, ...linha }],
      [pessoal.acaoMoverLinha, { ...MAR, id: 2, direcao: "cima" }],
      [pessoal.acaoEditarCompromisso, { id: 2, valor: 70, inicio: "2027-03", fim: "2027-10" }],
      [pessoal.acaoEncerrarCompromisso, { id: 2 }],
      [pessoal.acaoEncerrarLinha, { id: 2, aPartirDe: "2027-04" }],
      [pessoal.acaoReabrirLinha, { id: 2 }],
      [pessoal.acaoExcluirLinha, { id: 1 }],
      [pessoal.acaoEditarContaPessoal, { id: 1, nome: "Alterada", ativa: "on" }],
      [pessoal.acaoEditarMovimentacaoContaPessoal, { id: 1, data: "2027-03-12", valor: 8, tipo: "GUARDAR" }],
      [pessoal.acaoExcluirMovimentacaoContaPessoal, { id: 1 }],
      [pessoal.acaoExcluirContaPessoal, { id: 1 }],
    ],
    "Usuários e configurações": [
      [geral.acaoSalvarRegime, { regime: "PJ", valorHora: 1 }],
      [geral.acaoSalvarRegime, { regime: "CLT", salario: 1, inicio: "2027-04", confirmado: 1 }],
      [geral.acaoRemoverMudanca, { inicio: "2027-04" }],
      [geral.acaoSalvarVencimento, { diaVencimentoPadrao: 28 }],
      [geral.acaoSalvarIntegracao, { email: "alterado@exemplo.com", senhaLiveops: "nova", liveopsUsuarioId: 9 }],
      [geral.acaoRemoverSenhaIntegracao, { sistema: "liveops" }],
      [geral.acaoAtualizarUsuario, { id: 2, nome: "Alterado", modulos: ["financas-pj"], ativo: "on" }],
      [geral.acaoRedefinirSenha, { id: 2, senha: "outra-senha-2" }],
      [geral.acaoTrocarSenha, { atual: SENHA, nova: "outra-senha-1", confirmacao: "outra-senha-1" }],
    ],
  };

  it("alterar e excluir muda só a empresa da sessão, em cada módulo", async () => {
    usarSessao("a");
    await preencher("Marca-a", 1);
    await preencherOutra();

    usarSessao("a");
    const deB = await retrato(b);
    let deA = await retrato(a);
    for (const [modulo, passos] of Object.entries(modulos)) {
      for (const passo of passos) {
        const qual = `${modulo}: ${JSON.stringify(passo[1])}`;
        await executar(passo);
        const [novaA, novaB] = await Promise.all([retrato(a), retrato(b)]);
        expect(novaA, `${qual} não mudou a empresa da sessão`).not.toEqual(deA);
        expect(novaB, `${qual} mudou a outra empresa`).toEqual(deB);
        deA = novaA;
      }
    }
  });

  it("lançamento da outra empresa não é encontrado, nem pelo grupo dele", async () => {
    await preencherOutra();
    const deB = await retrato(b);
    const { grupo } = await b.movimentacao.findFirstOrThrow({ where: { tipo: "TRANSF_PESSOAL" } });
    usarSessao("a");
    for (const passo of [
      [pj.acaoEditarLancamento, { grupo, valor: 1, data: "2027-03-19", descricao: "Alterado" }],
      [pj.acaoAjuste, { grupo, diferenca: 1, descricao: "Alterado" }],
      [pj.acaoExcluirLancamento, { grupo }],
    ] as Passo[]) {
      expect(await passo[0](null, formulario(passo[1]))).toMatchObject({ erro: expect.any(String) });
    }
    expect(await retrato(b)).toEqual(deB);
  });

  it("o limite de quatro usuários vale para cada empresa", async () => {
    const criar = (usuario: string) =>
      geral.acaoCriarUsuario(null, formulario({ nome: usuario, usuario, senha: SENHA, confirmacao: SENHA }));
    usarSessao("a");
    for (const usuario of ["bia", "caio", "duda"]) expect(await criar(usuario)).toMatchObject({ ok: "Usuário criado." });
    expect(await criar("edu")).toMatchObject({ erro: expect.stringMatching(/limite é de 4/) });
    usarSessao("b");
    expect(await criar("edu")).toMatchObject({ ok: "Usuário criado." });
    expect([await a.usuario.count(), await b.usuario.count()]).toEqual([4, 2]);
  });
});
