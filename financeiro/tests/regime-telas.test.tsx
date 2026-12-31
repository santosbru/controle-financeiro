import { globSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { acaoRemoverMudanca, acaoSalvarRegime, acaoSalvarVencimento } from "@/app/(app)/acoes";
import { acaoFechar } from "@/app/(app)/apontamentos/acoes";
import LayoutApp from "@/app/(app)/layout";
import * as pj from "@/app/(app)/pj/acoes";
import type { ItemMenu } from "@/components/shell";
import { entrarNaEmpresa } from "@/modulos/auth/empresa";
import { criarUsuario } from "@/modulos/auth/servico";
import { salvarValorHora } from "@/modulos/configuracoes/servico";
import { listarVigencias } from "@/modulos/regime/vigencias";
import { SCHEMA_TESTE } from "./banco";
import { cicloCompleto } from "./ciclo";
import { emSP, retrato, usarBanco, usarCentral } from "./helpers";
import { abrir, formulario, html, jar, redireciona, texto } from "./navegador";

vi.mock("next/headers", () => import("./navegador"));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const central = usarCentral();
const db = usarBanco();
const SENHA = "senha-de-teste";
const MAIO = emSP("2027-05-31T20:00:00");
const JUNHO = emSP("2027-06-01T00:10:00");
const sessao = { admin: "", maria: "" };
const usar = (usuario: "admin" | "maria") => jar.set("sessao", sessao[usuario]);

const pagina = (nome: string) => `src/app/(app)/${nome}/page.tsx`;
const INICIO = "src/app/(app)/page.tsx";
const PAGINAS_PJ = globSync("src/app/(app)/pj/**/page.tsx").map((p) => p.replaceAll("\\", "/"));
const RECUSA = redireciona("/\\?semAcesso=1");

const salvar = (campos: Parameters<typeof formulario>[0]) => acaoSalvarRegime(null, formulario(campos));
/** Espaço comum no lugar do que separa o R$ do valor. */
const limpo = (t?: string) => t?.replace(/\s/g, " ");

beforeAll(() => vi.useFakeTimers({ toFake: ["Date"], now: MAIO }));
afterAll(() => vi.useRealTimers());
beforeEach(async () => {
  vi.setSystemTime(MAIO);
  jar.clear();
  await central.empresa.create({ data: { codigo: "empresa", nome: "Empresa", schema: SCHEMA_TESTE, situacao: "ATIVA" } });
  const modulos = ["apontamentos", "financas-pj", "financas-pessoais"];
  for (const usuario of ["admin", "maria"] as const) {
    const u = await criarUsuario(db, { nome: usuario, usuario, senha: SENHA, modulos });
    if (usuario === "admin") await db.usuario.update({ where: { id: u.id }, data: { admin: true } });
    sessao[usuario] = await entrarNaEmpresa(central, { codigo: "empresa", usuario, senha: SENHA }, MAIO);
  }
  usar("admin");
});

/** Módulos no menu e nos cartões do início, para cada usuário. */
async function modulosDe(usuario: "admin" | "maria") {
  usar(usuario);
  const layout = (await LayoutApp({ children: null })) as React.ReactElement<{ itens: ItemMenu[] }>;
  const menu = layout.props.itens.map((i) => i.href).filter((href) => ["/apontamentos", "/pj", "/pessoal"].includes(href));
  const cartoes = [...(await html(await abrir(INICIO))).matchAll(/<a[^>]*href="(\/(?:apontamentos|pj|pessoal))"/g)].map((m) => m[1]);
  expect(cartoes).toEqual(menu);
  return menu;
}

describe("Finanças PJ conforme o regime atual", () => {
  it("segue disponível até a mudança marcada, some para todos no CLT e volta com os mesmos dados", async () => {
    await cicloCompleto(db);
    expect(await salvar({ regime: "CLT", salario: "4000", inicio: "2027-06", confirmado: 1 })).toMatchObject({ ok: expect.any(String) });
    expect(PAGINAS_PJ.length).toBeGreaterThanOrEqual(8);
    const painelPj = () => abrir(pagina("pj")).then(texto);

    for (const usuario of ["admin", "maria"] as const) {
      expect(await modulosDe(usuario), usuario).toEqual(["/apontamentos", "/pj", "/pessoal"]);
      for (const p of PAGINAS_PJ) await abrir(p);
    }
    const antes = await painelPj();
    expect(antes).toMatch(/110,00.*200,00/);

    vi.setSystemTime(JUNHO);
    for (const usuario of ["admin", "maria"] as const) {
      expect(await modulosDe(usuario), usuario).toEqual(["/apontamentos", "/pessoal"]);
      const dados = await retrato(db);
      for (const p of PAGINAS_PJ) await expect(abrir(p), `${usuario}: ${p}`).rejects.toMatchObject(RECUSA);
      for (const [nome, acao] of Object.entries(pj)) {
        expect(await acao(null, formulario({ id: 1, nome: "Invadida" })), `${usuario}: ${nome}`).toMatchObject({ erro: expect.stringMatching(/permissão/) });
      }
      expect(await texto(await abrir(INICIO, { semAcesso: "1" }))).toContain("No regime CLT, Finanças PJ fica indisponível para todos.");
      expect(await retrato(db)).toEqual(dados);
    }

    usar("admin");
    expect(await salvar({ regime: "PJ", valorHora: "120", inicio: "2027-06" })).toMatchObject({ ok: "PJ a partir de junho de 2027." });
    expect(await modulosDe("maria")).toEqual(["/apontamentos", "/pj", "/pessoal"]);
    expect((await painelPj()).replaceAll("junho", "maio")).toBe(antes);
  });

  it("a permissão do usuário continua valendo na PJ", async () => {
    await db.permissaoModulo.deleteMany({ where: { modulo: "financas-pj" } });
    expect(await modulosDe("maria")).toEqual(["/apontamentos", "/pessoal"]);
    await expect(abrir(pagina("pj"))).rejects.toMatchObject(RECUSA);
    expect(await modulosDe("admin")).toEqual(["/apontamentos", "/pj", "/pessoal"]);
  });
});

describe("Configurações", () => {
  const tela = () => abrir(pagina("configuracoes"));
  const campos = async () => [...(await html(await tela())).split("Histórico")[0].matchAll(/name="(valorHora|salario|inicio)"[^>]*?value="([^"]*)"/g)].map((m) => [m[1], m[2]]);

  it("mostra os campos do regime atual e mantém o valor da hora ao trocar", async () => {
    expect(await salvar({ regime: "PJ", valorHora: "100" })).toMatchObject({ ok: "Valor da hora salvo." });
    expect(await listarVigencias(db)).toEqual([]);
    expect(await campos()).toEqual([["valorHora", "100,00"]]);
    expect(await texto(await tela())).not.toContain("Histórico");

    expect(limpo((await salvar({ regime: "CLT", salario: "4.000,00", inicio: "2027-05" }))?.ok)).toBe("CLT com salário de R$ 4.000,00 a partir de maio de 2027.");
    expect(await campos()).toEqual([["salario", "4000,00"], ["inicio", "2027-05"]]);
    expect((await db.configuracao.findFirstOrThrow()).valorHora?.toFixed(2)).toBe("100.00");
  });

  it("recusa salário inválido e início fora do período sem mudar nada", async () => {
    for (const [mudanca, erro] of [
      [{ salario: "", inicio: "2027-06" }, /Salário: informe um valor/],
      [{ salario: "0", inicio: "2027-06" }, /Salário: deve ser maior que zero/],
      [{ salario: "-5", inicio: "2027-06" }, /Salário: deve ser maior que zero/],
      [{ salario: "4000", inicio: "" }, /A partir de: informe um mês válido/],
      [{ salario: "4000", inicio: "2027-13" }, /A partir de: informe um mês válido/],
      [{ salario: "4000", inicio: "2027-03" }, /Escolha abril de 2027, maio de 2027 ou um mês futuro/],
    ] as const) {
      expect(await salvar({ regime: "CLT", ...mudanca })).toMatchObject({ erro: expect.stringMatching(erro) });
    }
    expect(await salvar({ regime: "PJ", valorHora: "0", inicio: "2027-06" })).toMatchObject({ erro: expect.stringMatching(/Valor da hora: deve ser maior/) });
    expect(await listarVigencias(db)).toEqual([]);
  });

  it("com pendências na PJ, lista tudo e só salva com a confirmação", async () => {
    await cicloCompleto(db);
    const mudanca = { regime: "CLT", salario: "4000", inicio: "2027-06" };
    const r = await salvar(mudanca);
    expect(r?.ok ?? r?.erro).toBeUndefined();
    expect(r?.confirmar?.itens.map(limpo)).toEqual(["Saldo nas contas da PJ: R$ 310,00"]);
    expect(await listarVigencias(db)).toEqual([]);
    expect(await salvar({ ...mudanca, confirmado: 1 })).toMatchObject({ ok: expect.stringMatching(/a partir de junho de 2027\./) });
    expect(await listarVigencias(db)).toHaveLength(2);
  });

  it("mostra o histórico e remove só as mudanças do período", async () => {
    await db.vigenciaRegime.createMany({
      data: [
        { ano: 2000, mes: 1, regime: "PJ" },
        { ano: 2027, mes: 2, regime: "CLT", salario: "3000" },
        { ano: 2027, mes: 4, regime: "CLT", salario: "3500" },
        { ano: 2027, mes: 7, regime: "CLT", salario: "4000" },
      ],
    });
    expect(await texto(await tela())).toContain(
      "Histórico julho de 2027: CLT , R$ 4.000,00 Agendada Remover abril de 2027: CLT , R$ 3.500,00 Remover fevereiro de 2027: CLT , R$ 3.000,00 Início: PJ ",
    );
    expect(limpo((await salvar({ regime: "CLT", salario: "3600", inicio: "2027-05" }))?.ok)).toBe(
      "CLT com salário de R$ 3.600,00 a partir de maio de 2027, até a mudança de julho de 2027.",
    );
    const remover = (inicio: string) => acaoRemoverMudanca(null, formulario({ inicio }));
    expect(await remover("2027-07")).toMatchObject({ ok: "Mudança removida." });
    expect(await remover("2027-02")).toMatchObject({ erro: expect.stringMatching(/Escolha abril/) });
    expect((await listarVigencias(db)).map((v) => v.mes)).toEqual([1, 2, 4, 5]);
  });

  it("só o administrador muda o regime, o salário e o dia de vencimento", async () => {
    usar("maria");
    const antes = await retrato(db);
    await expect(tela()).rejects.toMatchObject(RECUSA);
    for (const acao of [acaoSalvarRegime, acaoRemoverMudanca, acaoSalvarVencimento]) {
      expect(await acao(null, formulario({ regime: "CLT", salario: 1, inicio: "2027-06", diaVencimentoPadrao: 3 }))).toMatchObject({ erro: expect.stringMatching(/permissão/) });
    }
    expect(await retrato(db)).toEqual(antes);
  });
});

describe("telas conforme o regime do mês", () => {
  const apontamentos = (ano: string, mes: string) => abrir(pagina("apontamentos"), { ano, mes }).then(texto);

  it("Apontamentos de um mês CLT mostra só as horas; o de um mês PJ, também valores e fechamento", async () => {
    await cicloCompleto(db);
    await salvar({ regime: "CLT", salario: "4000", inicio: "2027-05", confirmado: 1 });
    const daPj = /entram no faturamento|Valor\/hora|Valor do faturamento|Fechar mês|Fechamento de/;
    const maio = await apontamentos("2027", "5");
    expect(maio).toMatch(/Horas OK.*Novo apontamento.*Horas OK por chamado em maio de 2027.*Mês CLT/);
    expect(maio).not.toMatch(daPj);
    expect(await apontamentos("2027", "4")).toMatch(/entram no faturamento.*Fechamento de abril de 2027.*Valor\/hora.*Fechar mês/);
    expect(await apontamentos("2027", "3")).toMatch(/12345.*Cancelar fechamento/);
    expect(await acaoFechar(null, formulario({ ano: 2027, mes: 5 }))).toMatchObject({ erro: expect.stringMatching(/Este mês é CLT/) });
  });

  it("a linha Salário indica de onde vem o valor em cada mês", async () => {
    await salvarValorHora(db, "100", 1);
    await salvar({ regime: "CLT", salario: "4000", inicio: "2027-05" });
    const doMes = async (mes: string) => limpo(await html(await abrir(pagina("pessoal/despesas"), { ano: "2027", mes })))!;
    const origem = (h: string) => /Salário<span[^>]*>Sistema<\/span><\/td><td[^>]*>([^<]*)<\/td><td[^>]*><div[^>]*title="([^"]*)">([^<]*)</.exec(h)?.slice(1);
    expect(origem(await doMes("4"))).toEqual(["PJ", "Valor vindo de Finanças PJ (transferências para o pessoal). Corrija na PJ.", "—"]);
    expect(origem(await doMes("5"))).toEqual(["CLT", expect.stringMatching(/^Valor vindo do salário em Configurações/), "R$ 4.000,00"]);
    expect(await texto(await abrir(pagina("pessoal/planilha")))).toMatch(/Salário PJ e CLT Sistema /);
    expect(await texto(await abrir(pagina("pessoal/despesas"), { aba: "recorrentes" }))).toMatch(/Salário CLT R\$ 4\.000,00 valor do mês/);
    expect(await texto(await abrir(pagina("pessoal")))).toMatch(/Receitas de maio de 2027 R\$ 4\.000,00/);
  });

  it("o administrador é avisado enquanto o salário CLT não for informado", async () => {
    const AVISO = /o salário ainda não foi informado/;
    const avisos = async () => [AVISO.test(await texto(await abrir(INICIO))), AVISO.test(await texto(await abrir(pagina("pessoal/despesas"))))];
    expect(await avisos()).toEqual([false, false]);
    await db.vigenciaRegime.create({ data: { ano: 2000, mes: 1, regime: "CLT" } });
    expect(await avisos()).toEqual([true, true]);
    expect(await texto(await abrir(pagina("configuracoes")))).toContain("Início: CLT , salário não informado");
    usar("maria");
    expect(await avisos()).toEqual([false, false]);
    usar("admin");
    await salvar({ regime: "CLT", salario: "4000", inicio: "2027-05" });
    expect(await avisos()).toEqual([false, false]);
  });
});
