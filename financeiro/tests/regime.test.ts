import { describe, expect, it } from "vitest";
import { type AnoMes, dataDb } from "@/lib/datas";
import { dec } from "@/lib/dinheiro";
import type { ErroConfirmacao } from "@/lib/erros";
import { criarApontamento, fecharMes, mudarStatus, resumoFechamento } from "@/modulos/apontamentos/servico";
import { salvarValorHora } from "@/modulos/configuracoes/servico";
import { obterPrincipal } from "@/modulos/financas-pj/contas";
import { criarDespesaAvulsa } from "@/modulos/financas-pj/despesas";
import { transferirParaPessoal } from "@/modulos/financas-pj/movimentos";
import { compromissosPessoais, definirValor, garantirLinhaSalario, mesDoAno, painelPessoal, planilhaDoAno } from "@/modulos/financas-pessoais/servico";
import { definirRegime, removerMudanca } from "@/modulos/regime/mudanca";
import { listarVigencias, regimeAtual, vigenciaDoMes } from "@/modulos/regime/vigencias";
import { cicloCompleto } from "./ciclo";
import { emSP, retrato, usarBanco } from "./helpers";

const db = usarBanco();
const em = (dia: string) => ({ usuarioId: 1, agora: emSP(dia.length > 10 ? dia : `${dia}T10:00:00`) });
const mes = (m: number, ano = 2027) => ({ ano, mes: m });
const MAIO = em("2027-05-10");

const clt = (inicio: AnoMes, salario = "4.000,00", ctx = MAIO) => definirRegime(db, { regime: "CLT", salario, inicio, confirmado: true }, ctx);
const pj = (inicio: AnoMes, ctx = MAIO) => definirRegime(db, { regime: "PJ", inicio }, ctx);

/** Regime de cada mês, com o salário no CLT. */
async function valendo(...meses: AnoMes[]) {
  const vigencias = await listarVigencias(db);
  return meses.map((m) => vigenciaDoMes(vigencias, m)).map((v) => (v.salario ? `${v.regime} ${v.salario}` : v.regime));
}

async function apontar(dia: number, m: AnoMes, status: "OK" | "PENDENTE" = "OK") {
  const ctx = { usuarioId: 1, agora: emSP("2027-12-31T10:00:00") };
  const a = await criarApontamento(db, { numeroChamado: "7", data: dataDb(m.ano, m.mes, dia), inicio: "08:00", fim: "10:00", descricao: "Trabalho" }, ctx);
  if (status === "OK") await mudarStatus(db, a.id, "OK", null, ctx);
}

describe("regime e salário de cada mês", () => {
  it("sem nenhuma vigência, todos os meses são PJ", async () => {
    expect(await valendo(mes(1, 2000), mes(5), mes(12, 2100))).toEqual(["PJ", "PJ", "PJ"]);
    expect(await regimeAtual(db, MAIO.agora)).toBe("PJ");
  });

  it("uma mudança vale do mês de início em diante, e um reajuste não altera os meses anteriores", async () => {
    await clt(mes(4));
    expect(await valendo(mes(3), mes(4), mes(1, 2028))).toEqual(["PJ", "CLT 4000", "CLT 4000"]);
    await clt(mes(6), "4500");
    await pj(mes(9));
    expect(await valendo(mes(3), mes(5), mes(6), mes(8), mes(9))).toEqual(["PJ", "CLT 4000", "CLT 4500", "CLT 4500", "PJ"]);
  });

  it("outra mudança no mesmo mês substitui a anterior, e repetir o que já vale não cria outra", async () => {
    await clt(mes(5));
    await clt(mes(5), "4200");
    const antes = await listarVigencias(db);
    expect(antes.map((v) => [v.ano, v.mes, v.regime])).toEqual([[2000, 1, "PJ"], [2027, 5, "CLT"]]);
    await clt(mes(7), "4200");
    await pj(mes(4));
    expect(await listarVigencias(db)).toEqual(antes);
  });

  it("informa a próxima mudança marcada, até a qual a nova vale", async () => {
    await clt(mes(8));
    expect(await clt(mes(5), "3000")).toMatchObject(mes(8));
    expect(await valendo(mes(5), mes(7), mes(8))).toEqual(["CLT 3000", "CLT 3000", "CLT 4000"]);
    expect(await clt(mes(9), "5000")).toBeUndefined();
  });

  it("o início pode ser o mês anterior, o corrente ou um futuro, no horário de São Paulo", async () => {
    await expect(clt(mes(3))).rejects.toThrow("Escolha abril de 2027, maio de 2027 ou um mês futuro.");
    expect(await listarVigencias(db)).toEqual([]);
    for (const m of [mes(4), mes(5), mes(12, 2028)]) await clt(m, `${m.mes}`);
    // 31/05 às 23:30 em São Paulo já é junho em UTC.
    await clt(mes(4), "1", em("2027-05-31T23:30:00"));
    await expect(clt(mes(4), "2", em("2027-06-01T00:10:00"))).rejects.toThrow("Escolha maio de 2027, junho de 2027 ou");
    await expect(clt(mes(11), "2", em("2028-01-05"))).rejects.toThrow("Escolha dezembro de 2027, janeiro de 2028 ou");
    await clt(mes(12), "3", em("2028-01-05"));
  });

  it("recusa salário vazio, zero, negativo ou com mais de duas casas, e regime desconhecido", async () => {
    for (const salario of ["", "0", "0,00", "-1", "abc", "10,999"]) await expect(clt(mes(5), salario), salario).rejects.toThrow(/Salário/);
    await expect(definirRegime(db, { regime: "MEI", inicio: mes(5) }, MAIO)).rejects.toThrow("escolha PJ ou CLT");
    expect(await listarVigencias(db)).toEqual([]);
  });
});

describe("remover uma mudança", () => {
  it("voltam a valer o regime e o salário de antes dela", async () => {
    await clt(mes(6));
    await removerMudanca(db, { inicio: mes(6) }, MAIO);
    expect(await valendo(mes(5), mes(6), mes(12))).toEqual(["PJ", "PJ", "PJ"]);

    await clt(mes(5));
    await clt(mes(6), "4500");
    await removerMudanca(db, { inicio: mes(6) }, MAIO);
    expect(await valendo(mes(5), mes(6))).toEqual(["CLT 4000", "CLT 4000"]);
  });

  it("não remove o regime inicial, uma mudança antiga nem uma que já foi removida", async () => {
    await db.vigenciaRegime.create({ data: { ...mes(5), regime: "CLT" } });
    await expect(removerMudanca(db, { inicio: mes(5) }, MAIO)).rejects.toThrow("regime inicial");
    await clt(mes(6));
    await expect(removerMudanca(db, { inicio: mes(6) }, em("2027-08-02"))).rejects.toThrow("Escolha julho de 2027");
    await expect(removerMudanca(db, { inicio: mes(7) }, MAIO)).rejects.toThrow("já foi removida");
    expect(await valendo(mes(5), mes(6))).toEqual(["CLT", "CLT 4000"]);
  });
});

describe("mês faturado", () => {
  const ABRIL = em("2027-04-26");

  it("não vira CLT por mudança nem por remoção", async () => {
    await cicloCompleto(db);
    const antes = await retrato(db);
    await expect(clt(mes(3), "4000", ABRIL)).rejects.toThrow("março de 2027 já foi faturado e não pode virar CLT");
    expect(await retrato(db)).toEqual(antes);
    await clt(mes(4), "4000", ABRIL);
    expect(await valendo(mes(3), mes(4))).toEqual(["PJ", "CLT 4000"]);
  });

  it("a remoção de uma volta para PJ é recusada se o mês já foi faturado", async () => {
    await db.vigenciaRegime.createMany({ data: [{ ...mes(1, 2000), regime: "CLT" }, { ...mes(3), regime: "PJ" }] });
    await cicloCompleto(db);
    await expect(removerMudanca(db, { inicio: mes(3), confirmado: true }, ABRIL)).rejects.toThrow("março de 2027 já foi faturado");
    expect(await valendo(mes(2), mes(3))).toEqual(["CLT", "PJ"]);
  });
});

describe("pendências da PJ ao mudar para CLT", () => {
  const ABRIL = em("2027-04-26");
  const pedir = (d: { inicio: AnoMes; regime?: string }, ctx = ABRIL) =>
    definirRegime(db, { regime: "CLT", salario: "4000", ...d }, ctx).then(() => null, (e: ErroConfirmacao) => e.itens ?? Promise.reject(e));

  it("sem pendência nem saldo, salva sem pedir confirmação", async () => {
    await obterPrincipal(db);
    expect(await pedir({ inicio: mes(4) })).toBeNull();
    expect(await valendo(mes(4))).toEqual(["CLT 4000"]);
  });

  it("lista o que está em aberto e só salva depois da confirmação", async () => {
    await salvarValorHora(db, "100", 1);
    await apontar(5, mes(2));
    await fecharMes(db, mes(2), ABRIL);
    await apontar(5, mes(3));
    await apontar(5, mes(4), "PENDENTE");
    for (const valor of ["90", "0.5"]) {
      await criarDespesaAvulsa(db, { descricao: "DAS", categoriaId: null, valor: dec(valor), vencimento: dataDb(2027, 4, 20) }, ABRIL);
    }
    const conta = await obterPrincipal(db);
    await db.movimentacao.create({ data: { grupo: "g", contaId: conta.id, data: dataDb(2027, 4, 1), valor: "1234.5", tipo: "OUTRA_RECEITA", descricao: "Receita" } });

    const antes = await retrato(db);
    expect((await pedir({ inicio: mes(4) }))?.map((i) => i.replace(/\s/g, " "))).toEqual([
      "Apontamentos de março de 2027 sem fechamento",
      "Apontamentos de abril de 2027 sem fechamento",
      "Faturamento de fevereiro de 2027 a receber: R$ 200,00",
      "Despesas pendentes: 2, no total de R$ 90,50",
      "Saldo nas contas da PJ: R$ 1.234,50",
    ]);
    expect(await retrato(db)).toEqual(antes);
    await clt(mes(4), "4000", ABRIL);
    expect(await valendo(mes(3), mes(4))).toEqual(["PJ", "CLT 4000"]);

    // Já no CLT, um reajuste não muda o regime de nenhum mês e não pede confirmação.
    await definirRegime(db, { regime: "CLT", salario: "4100", inicio: mes(4) }, ABRIL);
    // Cancelar uma volta para PJ também transforma meses PJ em CLT.
    await pj(mes(5), ABRIL);
    await expect(removerMudanca(db, { inicio: mes(5) }, ABRIL)).rejects.toMatchObject({ name: "ErroConfirmacao" });
    await removerMudanca(db, { inicio: mes(5), confirmado: true }, ABRIL);
    expect(await valendo(mes(5))).toEqual(["CLT 4100"]);
  });

  it("mês CLT com apontamentos não é pendência", async () => {
    await clt(mes(4), "4000", ABRIL);
    await apontar(5, mes(4));
    await pj(mes(5), ABRIL);
    expect(await pedir({ inicio: mes(6) })).toBeNull();
  });
});

describe("fechamento conforme o regime do mês", () => {
  it("um mês CLT mostra as horas, sem valores, e não pode ser fechado", async () => {
    await salvarValorHora(db, "100", 1);
    await clt(mes(4));
    await apontar(5, mes(4));
    await apontar(6, mes(4), "PENDENTE");
    expect(await resumoFechamento(db, mes(4))).toMatchObject({
      regime: "CLT",
      valorHora: null,
      valor: null,
      total: 2,
      minutos: 120,
      porStatus: { OK: { minutos: 120 }, PENDENTE: { minutos: 120 } },
      porChamado: [{ numeroChamado: "7", minutos: 120 }],
    });
    await expect(fecharMes(db, mes(4), MAIO)).rejects.toThrow("Este mês é CLT");
    expect(await db.faturamento.count()).toBe(0);
  });

  it("um mês PJ que ficou aberto continua com valores e pode ser fechado depois da mudança para CLT", async () => {
    await salvarValorHora(db, "100", 1);
    await apontar(5, mes(3));
    await clt(mes(4));
    await apontar(5, mes(4));
    const r = await resumoFechamento(db, mes(3));
    expect([r.regime, r.valorHora?.toFixed(2), r.valor?.toFixed(2)]).toEqual(["PJ", "100.00", "200.00"]);
    expect(dec((await fecharMes(db, mes(3), MAIO)).valor).toFixed(2)).toBe("200.00");
  });

  it("de volta à PJ, os meses CLT não impedem o fechamento, e os meses PJ abertos impedem", async () => {
    await salvarValorHora(db, "100", 1);
    await apontar(5, mes(3));
    await clt(mes(4));
    await apontar(5, mes(4));
    await pj(mes(5));
    await apontar(5, mes(5));
    expect((await resumoFechamento(db, mes(5))).anterioresAbertos).toEqual([mes(3)]);
    await expect(fecharMes(db, mes(5), MAIO)).rejects.toThrow("Feche antes o mês 03/2027");
    await fecharMes(db, mes(3), MAIO);
    await fecharMes(db, mes(5), MAIO);
    expect(await db.faturamento.findMany({ select: { ano: true, mes: true }, orderBy: { mes: "asc" } })).toEqual([mes(3), mes(5)]);
  });

  it("fechar o mês e transformá-lo em CLT ao mesmo tempo nunca dá certo nos dois", async () => {
    await salvarValorHora(db, "100", 1);
    for (const m of [mes(4), mes(5)]) {
      await apontar(5, m);
      const r = await Promise.allSettled(m.mes === 4 ? [fecharMes(db, m, MAIO), clt(m)] : [clt(m, "9"), fecharMes(db, m, MAIO)]);
      expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
      expect(await db.faturamento.count({ where: m })).toBe((await valendo(m))[0] === "PJ" ? 1 : 0);
      await db.faturamento.deleteMany();
      await db.vigenciaRegime.deleteMany();
      await db.apontamento.deleteMany();
    }
  });
});

describe("salário na linha Salário", () => {
  const textos = (valores: ({ toFixed(n: number): string } | null)[]) => valores.map((v) => v?.toFixed(2) ?? null);
  const salarioDoAno = async (ano: number, ctx = MAIO) => {
    const p = await planilhaDoAno(db, ano, ctx);
    return textos(p.receitas.find((l) => l.sistema)!.celulas.map((c) => c.valor));
  };

  it("sem apontamentos, o salário CLT aparece na Anual, no Mês, em Recorrentes e nos totais do Painel", async () => {
    await clt(mes(5));
    await clt(mes(7), "4.500,50");
    const [n, a, b] = [null, "4000.00", "4500.50"];
    expect(await salarioDoAno(2027)).toEqual([n, n, n, n, a, a, b, b, b, b, b, b]);
    expect(await salarioDoAno(2026)).toEqual(Array(12).fill(n));

    const doMes = await mesDoAno(db, mes(7), MAIO);
    expect(textos([doMes.receitas[0].valor, doMes.totalReceitas, doMes.resultado, doMes.saldoAcumulado])).toEqual([b, b, b, "12500.50"]);
    expect(doMes.receitas[0]).toMatchObject({ tipoOrigem: "CLT", editavel: false });
    expect((await mesDoAno(db, mes(4), MAIO)).receitas[0]).toMatchObject({ tipoOrigem: "PJ", valor: null });

    const recorrentes = await compromissosPessoais(db, MAIO);
    expect(recorrentes.receitas).toMatchObject([{ tipoOrigem: "CLT", situacao: "SISTEMA" }]);
    expect(textos([recorrentes.receitas[0].valorMesAtual])).toEqual([a]);
    const painel = await painelPessoal(db, MAIO);
    expect(textos([painel.totalReceitas, painel.resultado, painel.saldoAcumulado])).toEqual([a, a, a]);
  });

  it("em mês CLT, soma as transferências da PJ do mesmo mês", async () => {
    const { principal } = await cicloCompleto(db);
    expect((await salarioDoAno(2027, em("2027-04-26")))[3]).toBe("1100.00");
    await clt(mes(4), "4000", em("2027-04-26"));
    expect(await salarioDoAno(2027)).toEqual([null, null, null, "5100.00", ...Array(8).fill("4000.00")]);
    await transferirParaPessoal(db, { origemId: principal.id, valor: dec("10"), data: dataDb(2027, 4, 24) }, em("2027-04-26"));
    expect((await mesDoAno(db, mes(4), MAIO)).totalReceitas.toFixed(2)).toBe("5110.00");
  });

  it("os salários dos anos anteriores entram no saldo que inicia o ano", async () => {
    const OUTUBRO = em("2027-10-10");
    await clt(mes(10), "4000", OUTUBRO);
    await clt(mes(12), "4500", OUTUBRO);
    await pj(mes(3, 2028), OUTUBRO);
    const saldo = async (ano: number) => (await planilhaDoAno(db, ano, OUTUBRO)).saldoInicial.toFixed(2);
    expect([await saldo(2027), await saldo(2028), await saldo(2029), await saldo(2031)]).toEqual(["0.00", "12500.00", "21500.00", "21500.00"]);
    expect((await salarioDoAno(2028, OUTUBRO)).slice(0, 4)).toEqual(["4500.00", "4500.00", null, null]);
  });

  it("CLT sem salário informado deixa a linha vazia", async () => {
    await db.vigenciaRegime.create({ data: { ...mes(1, 2000), regime: "CLT" } });
    expect(await salarioDoAno(2027)).toEqual(Array(12).fill(null));
    const p = await planilhaDoAno(db, 2027, MAIO);
    expect([p.receitas[0].tipoOrigem, p.saldoInicial.toFixed(2)]).toEqual(["CLT", "0.00"]);
  });

  it("a origem na Anual mostra os dois regimes quando o ano tem os dois, e a linha não aceita valor digitado", async () => {
    await clt(mes(5));
    const p = await planilhaDoAno(db, 2027, MAIO);
    expect(p.receitas[0]).toMatchObject({ descricao: "Salário", tipoOrigem: "PJ e CLT" });
    const { id } = await garantirLinhaSalario(db);
    await expect(definirValor(db, id, mes(5), dec("1"), MAIO)).rejects.toThrow(/vem de Finanças PJ ou, no CLT, do salário em Configurações/);
  });
});
