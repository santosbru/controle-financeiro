import { describe, expect, it } from "vitest";
import { dataDb } from "@/lib/datas";
import { dec } from "@/lib/dinheiro";
import { obterPrincipal } from "@/modulos/financas-pj/contas";
import { lancarOutraReceita, transferirParaPessoal } from "@/modulos/financas-pj/movimentos";
import {
  adicionarAvulsa,
  compromissosPessoais,
  criarLinha,
  definirCompromisso,
  definirValor,
  definirValorPadrao,
  editarLinha,
  encerrarLinha,
  excluirLinha,
  garantirLinhaSalario,
  linhaNoMes,
  marcarPago,
  mesDoAno,
  mesEditavel,
  moverLinha,
  percentual,
  planilhaDoAno,
  reabrirLinha,
  vencimento,
} from "@/modulos/financas-pessoais/servico";
import { emSP, usarBanco } from "./helpers";

const db = usarBanco();
const emMarco = { usuarioId: 1, agora: emSP("2027-03-10T10:00:00") };
const despesa = (descricao: string, diaVencimento: number | null = null) =>
  criarLinha(db, { grupo: "DESPESA", tipoOrigem: "Casa", descricao, diaVencimento }, emMarco);

describe("janela de edição", () => {
  it("março: fevereiro em diante; janeiro/2028 edita dezembro; fevereiro/2028 não", () => {
    const mar = emSP("2027-03-10T10:00:00");
    expect(mesEditavel({ ano: 2027, mes: 1 }, mar)).toBe(false);
    expect(mesEditavel({ ano: 2027, mes: 2 }, mar)).toBe(true);
    expect(mesEditavel({ ano: 2027, mes: 12 }, mar)).toBe(true);
    expect(mesEditavel({ ano: 2027, mes: 12 }, emSP("2028-01-05T10:00:00"))).toBe(true);
    expect(mesEditavel({ ano: 2027, mes: 12 }, emSP("2028-02-01T10:00:00"))).toBe(false);
  });

  it("recusa valor e status em mês bloqueado", async () => {
    const l = await despesa("Aluguel");
    await expect(definirValor(db, l.id, { ano: 2027, mes: 1 }, dec("1200"), emMarco)).rejects.toThrow(/bloqueado/);
    await definirValor(db, l.id, { ano: 2027, mes: 2 }, dec("1200"), emMarco);
    const emAbril = { usuarioId: 1, agora: emSP("2027-04-10T10:00:00") };
    await expect(marcarPago(db, l.id, { ano: 2027, mes: 2 }, true, emAbril)).rejects.toThrow(/bloqueado/);
  });
});

describe("linhas", () => {
  it("reordena, exclui sem histórico bloqueado e encerra com histórico", async () => {
    const a = await despesa("Internet");
    const b = await despesa("Aluguel");
    await definirValor(db, a.id, { ano: 2027, mes: 3 }, dec("100"), emMarco);
    await definirValor(db, b.id, { ano: 2027, mes: 3 }, dec("1000"), emMarco);
    await moverLinha(db, b.id, "cima", { ano: 2027, mes: 3 });
    let p = await planilhaDoAno(db, 2027, emMarco);
    expect(p.despesas.map((l) => l.descricao)).toEqual(["Aluguel", "Internet"]);

    await excluirLinha(db, a.id, emMarco.agora);

    const academia = await despesa("Academia");
    const emJan = { usuarioId: 1, agora: emSP("2027-01-10T10:00:00") };
    await definirValor(db, academia.id, { ano: 2027, mes: 1 }, dec("90"), emJan);
    await definirValor(db, academia.id, { ano: 2027, mes: 3 }, dec("90"), emMarco);
    await expect(excluirLinha(db, academia.id, emMarco.agora)).rejects.toThrow(/encerre/);
    await expect(encerrarLinha(db, academia.id, { ano: 2027, mes: 1 }, emMarco)).rejects.toThrow(/bloqueado/);
    await encerrarLinha(db, academia.id, { ano: 2027, mes: 2 }, emMarco);
    p = await planilhaDoAno(db, 2027, emMarco);
    const linha = p.despesas.find((l) => l.descricao === "Academia")!;
    expect(linha.celulas[0].valor?.toFixed(2)).toBe("90.00");
    expect(linha.celulas[2].visivel).toBe(false);
    expect(linha.celulas[2].valor).toBeNull();
    expect((await planilhaDoAno(db, 2028, emMarco)).despesas.some((l) => l.descricao === "Academia")).toBe(false);
  });

  it("reabre linha encerrada e exclui linha sem recorrência", async () => {
    const l = await despesa("Academia");
    await definirCompromisso(db, l.id, { valor: dec("90"), inicio: { ano: 2027, mes: 3 }, fim: null }, emMarco);
    await encerrarLinha(db, l.id, { ano: 2027, mes: 3 }, emMarco);
    expect((await mesDoAno(db, { ano: 2027, mes: 3 }, emMarco)).despesas.some((x) => x.linhaId === l.id)).toBe(false);

    await reabrirLinha(db, l.id, emMarco);
    // Reaberta sem nenhum valor: fica em Fora de uso até receber valor ou compromisso.
    expect((await mesDoAno(db, { ano: 2027, mes: 3 }, emMarco)).despesas.some((x) => x.linhaId === l.id)).toBe(false);
    const c = (await compromissosPessoais(db, emMarco)).foraDeUso.find((x) => x.linhaId === l.id)!;
    expect(c.situacao).toBe("ATIVO");
    expect(c.valorPadrao).toBeNull();
    expect(c.inicio).toBeNull();
    expect(c.fim).toBeNull();

    const avulsa = await despesa("Avulsa");
    await excluirLinha(db, avulsa.id, emMarco.agora);
    expect((await planilhaDoAno(db, 2027, emMarco)).despesas.some((x) => x.descricao === "Avulsa")).toBe(false);
  });
});

describe("valores recorrentes", () => {
  it("padrão preenche só futuros vazios; mudar o padrão não mexe nos digitados nem no passado", async () => {
    const emJunho = { usuarioId: 1, agora: emSP("2027-06-10T10:00:00") };
    const l = await criarLinha(db, { grupo: "DESPESA", tipoOrigem: "Casa", descricao: "Internet", diaVencimento: null }, emJunho);
    await definirValor(db, l.id, { ano: 2027, mes: 6 }, dec("95"), emJunho);
    await definirValorPadrao(db, l.id, dec("100"), emJunho);
    await definirValor(db, l.id, { ano: 2027, mes: 9 }, dec("80"), emJunho);
    await definirValorPadrao(db, l.id, dec("120"), emJunho);
    const p = await planilhaDoAno(db, 2027, emJunho);
    const c = p.despesas[0].celulas.map((x) => x.valor?.toFixed(2) ?? null);
    expect(c).toEqual([null, null, null, null, null, "95.00", "120.00", "120.00", "80.00", "120.00", "120.00", "120.00"]);
    const p28 = await planilhaDoAno(db, 2028, emJunho);
    expect(p28.despesas[0].celulas[11].valor?.toFixed(2)).toBe("120.00");
    const p29 = await planilhaDoAno(db, 2029, emJunho);
    expect(p29.despesas[0].celulas[0].valor?.toFixed(2)).toBe("120.00");
  });
});

describe("total do ano", () => {
  it("soma os meses de cada linha, dos grupos e do resultado", async () => {
    const l = await despesa("Luz");
    await definirValor(db, l.id, { ano: 2027, mes: 3 }, dec("300"), emMarco);
    await definirValor(db, l.id, { ano: 2027, mes: 5 }, dec("200.50"), emMarco);
    await definirValor(db, l.id, { ano: 2028, mes: 1 }, dec("999"), emMarco);

    const p = await planilhaDoAno(db, 2027, emMarco);
    expect(p.despesas.find((x) => x.id === l.id)!.totalAno.toFixed(2)).toBe("500.50");
    expect(p.totalAno.despesas.toFixed(2)).toBe("500.50");
    expect(p.totalAno.receitas.toFixed(2)).toBe("0.00");
    expect(p.totalAno.resultado.toFixed(2)).toBe("-500.50");
  });
});

describe("status, vencimento e percentual", () => {
  it("meses independentes, pendente continua no total, vencido calculado", async () => {
    const l = await despesa("Aluguel", 5);
    await definirValor(db, l.id, { ano: 2027, mes: 3 }, dec("1000"), emMarco);
    await definirValor(db, l.id, { ano: 2027, mes: 4 }, dec("1000"), emMarco);
    await marcarPago(db, l.id, { ano: 2027, mes: 4 }, true, emMarco);
    const p = await planilhaDoAno(db, 2027, emMarco);
    const [mar, abr] = [p.despesas[0].celulas[2], p.despesas[0].celulas[3]];
    expect(mar.pago).toBe(false);
    expect(mar.vencido).toBe(true); // venceu em 05/03, hoje é 10/03
    expect(abr.pago).toBe(true);
    expect(abr.pagoEm?.toISOString().slice(0, 10)).toBe("2027-03-10");
    expect(p.totalDespesas[2].toFixed(2)).toBe("1000.00");
  });

  it("dia 31 em abril vence 30/04; sem dia usa o padrão", () => {
    expect(vencimento(31, 10, { ano: 2027, mes: 4 }).toISOString().slice(0, 10)).toBe("2027-04-30");
    expect(vencimento(null, 10, { ano: 2027, mes: 4 }).toISOString().slice(0, 10)).toBe("2027-04-10");
    expect(vencimento(0, 10, { ano: 2027, mes: 4 }).toISOString().slice(0, 10)).toBe("2027-04-10");
  });

  it("R$ 240 em R$ 6.000 = 4%", () => {
    expect(percentual(dec("240"), dec("6000"))).toBe("4%");
    expect(percentual(null, dec("6000"))).toBe("");
  });
});

describe("compromissos: recorrência sem fim e parcelamento", () => {
  it("recorrência começa no mês escolhido e continua sem fim", async () => {
    const emJunho = { usuarioId: 1, agora: emSP("2027-06-10T10:00:00") };
    const l = await criarLinha(
      db,
      {
        grupo: "DESPESA",
        tipoOrigem: "Casa",
        descricao: "Internet",
        diaVencimento: null,
        inicio: { ano: 2027, mes: 6 },
        fim: null,
        valorPadrao: dec("50"),
      },
      emJunho,
    );
    const p = await planilhaDoAno(db, 2027, emJunho);
    const linha = p.despesas.find((x) => x.id === l.id)!;
    expect(linha.celulas.map((c) => c.valor?.toFixed(2) ?? null)).toEqual([
      null,
      null,
      null,
      null,
      null,
      "50.00",
      "50.00",
      "50.00",
      "50.00",
      "50.00",
      "50.00",
      "50.00",
    ]);
    const p28 = await planilhaDoAno(db, 2028, emJunho);
    expect(p28.despesas.find((x) => x.id === l.id)!.celulas[11].valor?.toFixed(2)).toBe("50.00");
  });

  it("parcelamento preenche só do início ao fim e calcula total e restante", async () => {
    const l = await criarLinha(
      db,
      {
        grupo: "DESPESA",
        tipoOrigem: "Casa",
        descricao: "Celular",
        diaVencimento: null,
        inicio: { ano: 2027, mes: 3 },
        fim: { ano: 2027, mes: 9 },
        valorPadrao: dec("261"),
      },
      emMarco,
    );
    const p = await planilhaDoAno(db, 2027, emMarco);
    const linha = p.despesas.find((x) => x.id === l.id)!;
    expect(linha.celulas.map((c) => c.valor?.toFixed(2) ?? null)).toEqual([
      null,
      null,
      "261.00",
      "261.00",
      "261.00",
      "261.00",
      "261.00",
      "261.00",
      "261.00",
      null,
      null,
      null,
    ]);
    expect((await planilhaDoAno(db, 2028, emMarco)).despesas.some((x) => x.id === l.id)).toBe(false);

    const c = await compromissosPessoais(db, emMarco);
    const item = c.despesas.find((x) => x.linhaId === l.id)!;
    expect(item.totalContratado.toFixed(2)).toBe("1827.00");
    expect(item.restante.toFixed(2)).toBe("1827.00");
    expect(item.situacao).toBe("ATIVO");
  });

  it("parcela paga sai do restante e fica congelada ao mudar o valor", async () => {
    const l = await criarLinha(
      db,
      {
        grupo: "DESPESA",
        tipoOrigem: "Casa",
        descricao: "TV",
        diaVencimento: null,
        inicio: { ano: 2027, mes: 3 },
        fim: { ano: 2027, mes: 10 },
        valorPadrao: dec("213"),
      },
      emMarco,
    );
    await marcarPago(db, l.id, { ano: 2027, mes: 3 }, true, emMarco);
    let c = await compromissosPessoais(db, emMarco);
    expect(c.despesas.find((x) => x.linhaId === l.id)!.restante.toFixed(2)).toBe("1491.00");

    await definirCompromisso(
      db,
      l.id,
      { valor: dec("300"), inicio: { ano: 2027, mes: 3 }, fim: { ano: 2027, mes: 10 } },
      emMarco,
    );
    const p = await planilhaDoAno(db, 2027, emMarco);
    const linha = p.despesas.find((x) => x.id === l.id)!;
    expect(linha.celulas[2].valor?.toFixed(2)).toBe("213.00"); // março pago não muda
    expect(linha.celulas[3].valor?.toFixed(2)).toBe("300.00");
    c = await compromissosPessoais(db, emMarco);
    expect(c.despesas.find((x) => x.linhaId === l.id)!.restante.toFixed(2)).toBe("2100.00");
  });

  it("alterar o fim retira os valores gerados depois do novo fim", async () => {
    const l = await criarLinha(
      db,
      {
        grupo: "DESPESA",
        tipoOrigem: "Casa",
        descricao: "TV",
        diaVencimento: null,
        inicio: { ano: 2027, mes: 3 },
        fim: { ano: 2027, mes: 9 },
        valorPadrao: dec("213"),
      },
      emMarco,
    );
    await definirCompromisso(
      db,
      l.id,
      { valor: dec("213"), inicio: { ano: 2027, mes: 3 }, fim: { ano: 2027, mes: 6 } },
      emMarco,
    );
    const p = await planilhaDoAno(db, 2027, emMarco);
    expect(p.despesas.find((x) => x.id === l.id)!.celulas[6].valor).toBeNull();
    expect(p.despesas.find((x) => x.id === l.id)!.celulas[5].valor?.toFixed(2)).toBe("213.00");
  });

  it("início antes da janela não preenche meses bloqueados", async () => {
    const l = await criarLinha(
      db,
      {
        grupo: "DESPESA",
        tipoOrigem: "Casa",
        descricao: "Notebook",
        diaVencimento: null,
        inicio: { ano: 2027, mes: 1 },
        fim: { ano: 2027, mes: 9 },
        valorPadrao: dec("100"),
      },
      emMarco,
    );
    const p = await planilhaDoAno(db, 2027, emMarco);
    const linha = p.despesas.find((x) => x.id === l.id)!;
    expect(linha.celulas[0].valor).toBeNull();
    expect(linha.celulas[1].valor?.toFixed(2)).toBe("100.00");
    expect(linha.celulas[2].valor?.toFixed(2)).toBe("100.00");
  });

  it("fim antes do início é recusado", async () => {
    await expect(
      criarLinha(
        db,
        {
          grupo: "DESPESA",
          tipoOrigem: "Casa",
          descricao: "Erro",
          diaVencimento: null,
          inicio: { ano: 2027, mes: 9 },
          fim: { ano: 2027, mes: 3 },
          valorPadrao: dec("10"),
        },
        emMarco,
      ),
    ).rejects.toThrow(/anterior ao início/);
  });

  it("parcelamento encerrado continua na lista e não conta no restante", async () => {
    const l = await criarLinha(
      db,
      {
        grupo: "DESPESA",
        tipoOrigem: "Casa",
        descricao: "Sofá",
        diaVencimento: null,
        inicio: { ano: 2027, mes: 1 },
        fim: { ano: 2027, mes: 3 },
        valorPadrao: dec("100"),
      },
      { usuarioId: 1, agora: emSP("2027-01-10T10:00:00") },
    );
    const emMaio = { usuarioId: 1, agora: emSP("2027-05-10T10:00:00") };
    const c = await compromissosPessoais(db, emMaio);
    const item = c.despesas.find((x) => x.linhaId === l.id)!;
    expect(item.situacao).toBe("ENCERRADO");
    expect(item.restante.toFixed(2)).toBe("0.00");
    expect(item.totalContratado.toFixed(2)).toBe("300.00");
  });

  it("divide compromisso recorrente mensal e dívida parcelada", async () => {
    await criarLinha(
      db,
      {
        grupo: "DESPESA",
        tipoOrigem: "Casa",
        descricao: "Internet",
        diaVencimento: null,
        inicio: { ano: 2027, mes: 3 },
        valorPadrao: dec("120"),
      },
      emMarco,
    );
    await criarLinha(
      db,
      {
        grupo: "DESPESA",
        tipoOrigem: "Casa",
        descricao: "Celular",
        diaVencimento: null,
        inicio: { ano: 2027, mes: 3 },
        fim: { ano: 2027, mes: 10 },
        valorPadrao: dec("200"),
      },
      emMarco,
    );
    const c = await compromissosPessoais(db, emMarco);
    expect(c.totalRecorrenteMes.toFixed(2)).toBe("120.00");
    expect(c.totalDividaRestante.toFixed(2)).toBe("1600.00");
  });

  it("Recorrentes separa compromissos, avulsas e linhas fora de uso", async () => {
    await garantirLinhaSalario(db);
    const avulsa = await despesa("Avulsa");
    await definirValor(db, avulsa.id, { ano: 2027, mes: 3 }, dec("50"), emMarco);
    await despesa("Vazia");
    const internet = await despesa("Internet");
    await definirCompromisso(db, internet.id, { valor: dec("120"), inicio: { ano: 2027, mes: 3 }, fim: null }, emMarco);
    const encerrada = await despesa("Encerrada");
    await definirValor(db, encerrada.id, { ano: 2027, mes: 2 }, dec("10"), emMarco);
    await encerrarLinha(db, encerrada.id, { ano: 2027, mes: 3 }, emMarco);
    let c = await compromissosPessoais(db, emMarco);
    expect(c.despesas.map((x) => x.descricao)).toEqual(["Internet"]);
    expect(c.receitas.map((x) => x.descricao)).toEqual(["Salário"]);
    expect(c.foraDeUso.map((x) => x.descricao)).toEqual(["Vazia", "Encerrada"]);
    expect(c.totalRecorrenteMes.toFixed(2)).toBe("120.00");
    expect(c.totalDividaRestante.toFixed(2)).toBe("0.00");

    await definirValor(db, avulsa.id, { ano: 2027, mes: 3 }, null, emMarco);
    await reabrirLinha(db, encerrada.id, emMarco);
    c = await compromissosPessoais(db, emMarco);
    expect(c.foraDeUso.map((x) => x.descricao)).toEqual(["Avulsa", "Vazia"]);
    const fev = await mesDoAno(db, { ano: 2027, mes: 2 }, emMarco);
    expect(fev.despesas.map((x) => x.descricao)).toEqual(["Encerrada"]);
  });

  it("recorrência futura aparece mas não entra no total do mês corrente", async () => {
    await criarLinha(
      db,
      {
        grupo: "DESPESA",
        tipoOrigem: "Casa",
        descricao: "Academia",
        diaVencimento: null,
        inicio: { ano: 2027, mes: 6 },
        valorPadrao: dec("90"),
      },
      emMarco,
    );
    const c = await compromissosPessoais(db, emMarco);
    expect(c.despesas.find((x) => x.descricao === "Academia")!.situacao).toBe("ATIVO");
    expect(c.totalRecorrenteMes.toFixed(2)).toBe("0.00");
    expect((await compromissosPessoais(db, { usuarioId: 1, agora: emSP("2027-06-10T10:00:00") })).totalRecorrenteMes.toFixed(2)).toBe("90.00");
  });
});

describe("compromissos na virada de ano", () => {
  const em = (dia: string) => ({ usuarioId: 1, agora: emSP(`${dia}T10:00:00`) });
  const em2026 = em("2026-12-25");
  const criar = (fim: { ano: number; mes: number } | null) =>
    criarLinha(
      db,
      {
        grupo: "DESPESA",
        tipoOrigem: "Casa",
        descricao: "Internet",
        diaVencimento: null,
        inicio: { ano: 2026, mes: 12 },
        fim,
        valorPadrao: dec("50"),
      },
      em2026,
    );
  const valores = async (id: number, ano: number, ctx: typeof em2026) =>
    (await planilhaDoAno(db, ano, ctx)).despesas
      .find((x) => x.id === id)!
      .celulas.map((c) => c.valor?.toFixed(2) ?? null);
  const cheio = (valor: string) => Array<string>(12).fill(valor);

  it("recorrência sem fim continua nos anos seguintes à criação", async () => {
    const l = await criar(null);
    expect(await valores(l.id, 2028, em("2027-01-10"))).toEqual(cheio("50.00"));
    expect(await valores(l.id, 2029, em("2029-01-10"))).toEqual(cheio("50.00"));
  });

  it("pular um ano na consulta não deixa buraco no saldo acumulado", async () => {
    await criar(null);
    const p = await planilhaDoAno(db, 2029, em("2027-01-10"));
    expect(p.saldoInicial.toFixed(2)).toBe("-1250.00"); // dez/2026 + 2027 + 2028
  });

  it("mês apagado ou digitado não é refeito ao consultar de novo", async () => {
    const l = await criar(null);
    const ctx = em("2027-01-10");
    await valores(l.id, 2028, ctx);
    await definirValor(db, l.id, { ano: 2028, mes: 12 }, null, ctx);
    await definirValor(db, l.id, { ano: 2028, mes: 5 }, dec("70"), ctx);
    const esperado: (string | null)[] = cheio("50.00");
    esperado[4] = "70.00";
    esperado[11] = null;
    expect(await valores(l.id, 2028, ctx)).toEqual(esperado);
    expect(await valores(l.id, 2028, em("2028-01-10"))).toEqual(esperado);
  });

  it("mudar o valor alcança os anos já gerados além do ano seguinte", async () => {
    const l = await criar(null);
    await valores(l.id, 2030, em2026);
    await definirCompromisso(db, l.id, { valor: dec("80"), inicio: { ano: 2026, mes: 12 }, fim: null }, em2026);
    expect(await valores(l.id, 2030, em2026)).toEqual(cheio("80.00"));
  });

  it("compromisso encerrado não volta a ser gerado", async () => {
    const l = await criar(null);
    await definirCompromisso(db, l.id, { valor: null, inicio: null, fim: null }, em2026);
    const p = await planilhaDoAno(db, 2028, em("2028-01-10"));
    expect(p.despesas.some((x) => x.id === l.id)).toBe(false);
  });

  it("parcelamento longo é gerado até o fim e entra inteiro na dívida", async () => {
    const l = await criar({ ano: 2029, mes: 3 });
    const c = (await compromissosPessoais(db, em2026)).despesas.find((x) => x.linhaId === l.id)!;
    expect(c.totalContratado.toFixed(2)).toBe("1400.00"); // 28 parcelas
    expect(c.restante.toFixed(2)).toBe("1400.00");
    expect(await valores(l.id, 2029, em2026)).toEqual([...Array(3).fill("50.00"), ...Array(9).fill(null)]);
  });

  it("parcelamento gerado só em parte antes da correção é completado", async () => {
    const l = await criar({ ano: 2029, mes: 3 });
    await db.valorMensalPessoal.deleteMany({ where: { linhaId: l.id, ano: { gt: 2027 } } });
    await db.linhaPessoal.update({ where: { id: l.id }, data: { geradoAteAno: 2027 } });
    const c = (await compromissosPessoais(db, em("2027-01-10"))).despesas.find((x) => x.linhaId === l.id)!;
    expect(c.totalContratado.toFixed(2)).toBe("1400.00");
  });
});

describe("linhas exibidas por período", () => {
  const m = (mes: number, ano = 2027) => ({ ano, mes });
  const linha = {
    sistema: null,
    valorPadrao: null,
    inicioAno: null,
    inicioMes: null,
    fimAno: null,
    fimMes: null,
    encerradaAno: null,
    encerradaMes: null,
  };
  const recorrente = { ...linha, valorPadrao: "50", inicioAno: 2027, inicioMes: 3 };
  const parcelada = { ...recorrente, fimAno: 2027, fimMes: 9 };

  it("regra de cada tipo de linha", () => {
    expect(linhaNoMes(linha, m(1), true)).toBe(true);
    expect(linhaNoMes(linha, m(2), false)).toBe(false);
    expect(linhaNoMes(recorrente, m(2), false)).toBe(false);
    expect(linhaNoMes(recorrente, m(3), false)).toBe(true);
    expect(linhaNoMes(recorrente, m(1, 2040), false)).toBe(true);
    expect(linhaNoMes(parcelada, m(9), false)).toBe(true);
    expect(linhaNoMes(parcelada, m(10), false)).toBe(false);
    expect(linhaNoMes(parcelada, m(11), true)).toBe(true);
    expect(linhaNoMes({ ...recorrente, encerradaAno: 2027, encerradaMes: 5 }, m(4), false)).toBe(true);
    expect(linhaNoMes({ ...recorrente, encerradaAno: 2027, encerradaMes: 5 }, m(5), false)).toBe(false);
    expect(linhaNoMes({ ...linha, sistema: "SALARIO" }, m(1), false)).toBe(true);
    expect(linhaNoMes({ ...linha, valorPadrao: "50" }, m(1), false)).toBe(true); // legado, sem início
  });

  const presente = { grupo: "DESPESA" as const, tipoOrigem: "Casa", descricao: "Presente", diaVencimento: null, valor: dec("80") };
  const nomes = async (mes: number, ano = 2027) => (await mesDoAno(db, m(mes, ano), emMarco)).despesas.map((x) => x.descricao);

  it("avulsa aparece só no mês lançado e os totais continuam iguais", async () => {
    await adicionarAvulsa(db, presente, m(3), emMarco);
    expect(await nomes(3)).toEqual(["Presente"]);
    expect(await nomes(2)).toEqual([]);
    expect(await nomes(4)).toEqual([]);
    const p28 = await planilhaDoAno(db, 2028, emMarco);
    expect(p28.despesas).toEqual([]);
    expect(p28.saldoInicial.toFixed(2)).toBe("-80.00");
    const p27 = await planilhaDoAno(db, 2027, emMarco);
    expect(p27.totalDespesas.map((t) => t.toNumber())).toEqual([0, 0, 80, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("parcelada some depois do fim; mês apagado do compromisso continua na lista", async () => {
    const l = await despesa("Celular");
    await definirCompromisso(db, l.id, { valor: dec("50"), inicio: m(3), fim: m(9) }, emMarco);
    await definirValor(db, l.id, m(4), null, emMarco);
    await definirValor(db, l.id, m(11), dec("20"), emMarco);
    expect(await nomes(2)).toEqual([]);
    expect(await nomes(4)).toEqual(["Celular"]);
    expect(await nomes(9)).toEqual(["Celular"]);
    expect(await nomes(10)).toEqual([]);
    expect(await nomes(11)).toEqual(["Celular"]);
  });

  it("cadastro recusado não cria linha", async () => {
    await expect(adicionarAvulsa(db, { ...presente, valor: dec("0") }, m(3), emMarco)).rejects.toThrow(/maior que zero/);
    await expect(adicionarAvulsa(db, presente, m(1), emMarco)).rejects.toThrow(/bloqueado/);
    expect(await db.linhaPessoal.count()).toBe(0);
  });

  it("reaproveita a avulsa idêntica em outro mês, mas não no mesmo mês nem com outro vencimento", async () => {
    const a = await adicionarAvulsa(db, presente, m(3), emMarco);
    const b = await adicionarAvulsa(db, { ...presente, descricao: " PRESENTE " }, m(4), emMarco);
    expect(b.id).toBe(a.id);
    const c = await adicionarAvulsa(db, { ...presente, valor: dec("30") }, m(3), emMarco);
    expect(c.id).not.toBe(a.id);
    const d = await adicionarAvulsa(db, { ...presente, diaVencimento: 20 }, m(5), emMarco);
    expect([a.id, c.id]).not.toContain(d.id);
    const p = await planilhaDoAno(db, 2027, emMarco);
    expect(p.despesas).toHaveLength(3);
    expect(p.despesas.find((x) => x.id === a.id)!.celulas[2].valor?.toFixed(2)).toBe("80.00");
  });

  it("não reaproveita linha recorrente nem encerrada", async () => {
    const r = await despesa("Presente");
    await definirCompromisso(db, r.id, { valor: dec("50"), inicio: m(6), fim: null }, emMarco);
    const e = await despesa("Presente");
    await encerrarLinha(db, e.id, m(4), emMarco);
    const nova = await adicionarAvulsa(db, presente, m(3), emMarco);
    expect([r.id, e.id]).not.toContain(nova.id);
  });

  it("mover ignora as linhas que não aparecem no mês", async () => {
    const a = await adicionarAvulsa(db, { ...presente, descricao: "A" }, m(3), emMarco);
    await adicionarAvulsa(db, { ...presente, descricao: "Oculta" }, m(5), emMarco);
    await adicionarAvulsa(db, { ...presente, descricao: "B" }, m(3), emMarco);
    await moverLinha(db, a.id, "baixo", m(3));
    expect(await nomes(3)).toEqual(["B", "A"]);
    await moverLinha(db, a.id, "cima", m(3));
    expect(await nomes(3)).toEqual(["A", "B"]);
    await moverLinha(db, a.id, "cima", m(3)); // já é a primeira
    expect(await nomes(3)).toEqual(["A", "B"]);
  });

  it("avulsa vira recorrente mantendo o valor lançado", async () => {
    const l = await adicionarAvulsa(db, { ...presente, descricao: "Academia", valor: dec("90") }, m(3), emMarco);
    await definirCompromisso(db, l.id, { valor: dec("100"), inicio: m(4), fim: null }, emMarco);
    const p = await planilhaDoAno(db, 2027, emMarco);
    expect(p.despesas[0].celulas.slice(1, 5).map((c) => c.valor?.toFixed(2) ?? null)).toEqual([null, "90.00", "100.00", "100.00"]);
    expect((await compromissosPessoais(db, emMarco)).despesas.map((x) => x.descricao)).toEqual(["Academia"]);
  });
});

describe("visão do mês", () => {
  it("lista despesas e receitas do mês com percentual e totais", async () => {
    const aluguel = await despesa("Aluguel");
    await definirValor(db, aluguel.id, { ano: 2027, mes: 3 }, dec("1000"), emMarco);
    await despesa("Sem valor");
    const freela = await criarLinha(
      db,
      { grupo: "RECEITA", tipoOrigem: "Extra", descricao: "Freela", diaVencimento: null },
      emMarco,
    );
    await definirValor(db, freela.id, { ano: 2027, mes: 3 }, dec("3000"), emMarco);
    const mes = await mesDoAno(db, { ano: 2027, mes: 3 }, emMarco);
    expect(mes.despesas.map((d) => d.descricao)).toContain("Aluguel");
    expect(mes.despesas.map((d) => d.descricao)).not.toContain("Sem valor");
    expect(mes.despesas.find((d) => d.descricao === "Aluguel")!.percentual).toBe("100%");
    expect(mes.receitas.map((r) => r.descricao)).toContain("Freela");
    expect(mes.totalDespesas.toFixed(2)).toBe("1000.00");
    expect(mes.totalReceitas.toFixed(2)).toBe("3000.00");
    expect(mes.resultado.toFixed(2)).toBe("2000.00");
    expect(mes.editavel).toBe(true);
  });

  it("Salário aparece nas receitas e nos compromissos como sistema", async () => {
    const ctx = { usuarioId: 1, agora: emSP("2027-04-26T10:00:00") };
    await lancarOutraReceita(db, { descricao: "x", categoriaId: null, valor: dec("6000"), data: dataDb(2027, 4, 1) }, ctx);
    const principal = await obterPrincipal(db);
    await transferirParaPessoal(db, { origemId: principal.id, valor: dec("4000"), data: dataDb(2027, 4, 16) }, ctx);
    const mes = await mesDoAno(db, { ano: 2027, mes: 4 }, ctx);
    const salario = mes.receitas.find((r) => r.sistema === "SALARIO")!;
    expect(salario.valor?.toFixed(2)).toBe("4000.00");
    expect(salario.editavel).toBe(false);
    const c = await compromissosPessoais(db, ctx);
    const item = c.receitas.find((r) => r.sistema === "SALARIO")!;
    expect(item.situacao).toBe("SISTEMA");
    expect(item.valorMesAtual?.toFixed(2)).toBe("4000.00");
  });
});

describe("linha Salário e saldo acumulado", () => {
  it("soma as transferências do mês e não aceita edição manual", async () => {
    const ctx = { usuarioId: 1, agora: emSP("2027-04-26T10:00:00") };
    await lancarOutraReceita(db, { descricao: "x", categoriaId: null, valor: dec("6000"), data: dataDb(2027, 4, 1) }, ctx);
    const principal = await obterPrincipal(db);
    await transferirParaPessoal(db, { origemId: principal.id, valor: dec("4000"), data: dataDb(2027, 4, 16) }, ctx);
    await transferirParaPessoal(db, { origemId: principal.id, valor: dec("1000"), data: dataDb(2027, 4, 25) }, ctx);
    const p = await planilhaDoAno(db, 2027, ctx);
    const sal = p.receitas.find((l) => l.sistema === "SALARIO")!;
    expect(sal.celulas[3].valor?.toFixed(2)).toBe("5000.00");
    expect(sal.celulas[3].editavel).toBe(false);
    const linha = await garantirLinhaSalario(db);
    await expect(definirValor(db, linha.id, { ano: 2027, mes: 4 }, dec("1"), ctx)).rejects.toThrow(/Finanças PJ/);
    await expect(excluirLinha(db, linha.id, ctx.agora)).rejects.toThrow(/Finanças PJ/);
    await expect(editarLinha(db, linha.id, { tipoOrigem: "x", descricao: "y", diaVencimento: null }, ctx)).rejects.toThrow(/Finanças PJ/);
  });

  it("resultado, saldo começa em zero e dezembro passa para janeiro", async () => {
    const emDez = { usuarioId: 1, agora: emSP("2027-12-10T10:00:00") };
    const r = await criarLinha(db, { grupo: "RECEITA", tipoOrigem: "Extra", descricao: "Freela", diaVencimento: null }, emDez);
    const d = await criarLinha(db, { grupo: "DESPESA", tipoOrigem: "Casa", descricao: "Luz", diaVencimento: null }, emDez);
    await definirValor(db, r.id, { ano: 2027, mes: 11 }, dec("3000"), emDez);
    await definirValor(db, r.id, { ano: 2027, mes: 12 }, dec("1000"), emDez);
    await definirValor(db, d.id, { ano: 2027, mes: 12 }, dec("500"), emDez);
    const p = await planilhaDoAno(db, 2027, emDez);
    expect(p.saldoInicial.toFixed(2)).toBe("0.00");
    expect(p.resultado[11].toFixed(2)).toBe("500.00");
    expect(p.saldoAcumulado[11].toFixed(2)).toBe("3500.00");
    const p28 = await planilhaDoAno(db, 2028, emDez);
    expect(p28.saldoInicial.toFixed(2)).toBe("3500.00");
  });
});

describe("mudança de valor do compromisso", () => {
  const emFevereiro = { usuarioId: 1, agora: emSP("2027-02-10T10:00:00") };
  const inicio = { ano: 2027, mes: 2 };

  async function compromisso(grupo: "DESPESA" | "RECEITA", valor: string, fim: { ano: number; mes: number } | null = null) {
    const l = await criarLinha(db, { grupo, tipoOrigem: "Casa", descricao: "Compromisso", diaVencimento: null }, emFevereiro);
    await definirCompromisso(db, l.id, { valor: dec(valor), inicio, fim }, emFevereiro);
    return l;
  }

  /** Valores de fevereiro a julho de 2027. */
  async function valores(id: number) {
    const p = await planilhaDoAno(db, 2027, emMarco);
    const linha = [...p.despesas, ...p.receitas].find((x) => x.id === id)!;
    return linha.celulas.slice(1, 7).map((c) => c.valor?.toFixed(2) ?? null);
  }

  it.each(["DESPESA", "RECEITA"] as const)("%s: mês corrente e anterior não mudam, só os futuros", async (grupo) => {
    const l = await compromisso(grupo, "100");
    await definirCompromisso(db, l.id, { valor: dec("120"), inicio, fim: null }, emMarco);
    expect(await valores(l.id)).toEqual(["100.00", "100.00", "120.00", "120.00", "120.00", "120.00"]);
  });

  it("a mesma regra vale ao mudar só o valor padrão", async () => {
    const l = await compromisso("DESPESA", "100");
    await definirValorPadrao(db, l.id, dec("120"), emMarco);
    expect(await valores(l.id)).toEqual(["100.00", "100.00", "120.00", "120.00", "120.00", "120.00"]);
  });

  it("parcelamento: só as parcelas futuras mudam", async () => {
    const fim = { ano: 2027, mes: 6 };
    const l = await compromisso("DESPESA", "100", fim);
    await definirCompromisso(db, l.id, { valor: dec("120"), inicio, fim }, emMarco);
    expect(await valores(l.id)).toEqual(["100.00", "100.00", "120.00", "120.00", "120.00", null]);
  });

  it("mês futuro já pago mantém o valor", async () => {
    const l = await compromisso("DESPESA", "100");
    await marcarPago(db, l.id, { ano: 2027, mes: 4 }, true, emMarco);
    await definirCompromisso(db, l.id, { valor: dec("120"), inicio, fim: null }, emMarco);
    expect(await valores(l.id)).toEqual(["100.00", "100.00", "100.00", "120.00", "120.00", "120.00"]);
  });
});

describe("totais de Recorrentes", () => {
  it("receitas não entram no compromisso mensal nem na dívida", async () => {
    const inicio = { ano: 2027, mes: 3 };
    const base = { tipoOrigem: "Casa", diaVencimento: null, inicio };
    await criarLinha(db, { ...base, grupo: "DESPESA", descricao: "Internet", valorPadrao: dec("100") }, emMarco);
    await criarLinha(db, { ...base, grupo: "RECEITA", descricao: "Aluguel", valorPadrao: dec("2000") }, emMarco);
    await criarLinha(db, { ...base, grupo: "RECEITA", descricao: "Venda", valorPadrao: dec("500"), fim: { ano: 2027, mes: 5 } }, emMarco);
    const c = await compromissosPessoais(db, emMarco);
    expect(c.totalRecorrenteMes.toFixed(2)).toBe("100.00");
    expect(c.totalDividaRestante.toFixed(2)).toBe("0.00");
    expect(c.receitas.map((x) => x.descricao)).toEqual(expect.arrayContaining(["Aluguel", "Venda"]));
  });
});
