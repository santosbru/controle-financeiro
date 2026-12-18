import { describe, expect, it } from "vitest";
import { dataDb } from "@/lib/datas";
import { dec } from "@/lib/dinheiro";
import { obterPrincipal } from "@/modulos/financas-pj/contas";
import { lancarOutraReceita, transferirParaPessoal } from "@/modulos/financas-pj/movimentos";
import {
  compromissosPessoais,
  criarLinha,
  definirCompromisso,
  definirValor,
  definirValorPadrao,
  editarLinha,
  encerrarLinha,
  excluirLinha,
  garantirLinhaSalario,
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
    await moverLinha(db, b.id, "cima");
    let p = await planilhaDoAno(db, 2027, emMarco);
    expect(p.despesas.map((l) => l.descricao)).toEqual(["Aluguel", "Internet"]);

    await definirValor(db, a.id, { ano: 2027, mes: 3 }, dec("100"), emMarco);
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
    expect((await mesDoAno(db, { ano: 2027, mes: 3 }, emMarco)).despesas.some((x) => x.linhaId === l.id)).toBe(true);
    const c = (await compromissosPessoais(db, emMarco)).despesas.find((x) => x.linhaId === l.id)!;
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
    expect((await planilhaDoAno(db, 2028, emMarco)).despesas.find((x) => x.id === l.id)!.celulas[0].valor).toBeNull();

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

  it("linha sem compromisso aparece para configuração e não conta como recorrência", async () => {
    const l = await despesa("Avulsa");
    await definirValor(db, l.id, { ano: 2027, mes: 3 }, dec("50"), emMarco);
    const c = await compromissosPessoais(db, emMarco);
    const item = c.despesas.find((x) => x.linhaId === l.id)!;
    expect(item.inicio).toBeNull();
    expect(item.fim).toBeNull();
    expect(item.valorPadrao).toBeNull();
    expect(item.totalContratado.toFixed(2)).toBe("0.00");
    expect(c.totalRecorrenteMes.toFixed(2)).toBe("0.00");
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

describe("visão do mês", () => {
  it("lista despesas e receitas do mês com percentual e totais", async () => {
    const aluguel = await despesa("Aluguel");
    await definirValor(db, aluguel.id, { ano: 2027, mes: 3 }, dec("1000"), emMarco);
    const semValor = await despesa("Sem valor");
    const freela = await criarLinha(
      db,
      { grupo: "RECEITA", tipoOrigem: "Extra", descricao: "Freela", diaVencimento: null },
      emMarco,
    );
    await definirValor(db, freela.id, { ano: 2027, mes: 3 }, dec("3000"), emMarco);
    const mes = await mesDoAno(db, { ano: 2027, mes: 3 }, emMarco);
    expect(mes.despesas.map((d) => d.descricao)).toContain("Aluguel");
    expect(mes.despesas.map((d) => d.descricao)).toContain(semValor.descricao);
    expect(mes.despesas.find((d) => d.descricao === "Aluguel")!.percentual).toBe("100%");
    expect(mes.despesas.find((d) => d.descricao === "Sem valor")!.valor).toBeNull();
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
