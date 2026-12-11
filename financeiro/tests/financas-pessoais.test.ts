import { describe, expect, it } from "vitest";
import { dataDb } from "@/lib/datas";
import { dec } from "@/lib/dinheiro";
import { obterPrincipal } from "@/modulos/financas-pj/contas";
import { lancarOutraReceita, transferirParaPessoal } from "@/modulos/financas-pj/movimentos";
import {
  criarLinha,
  definirValor,
  definirValorPadrao,
  editarLinha,
  encerrarLinha,
  excluirLinha,
  garantirLinhaSalario,
  marcarPago,
  mesEditavel,
  moverLinha,
  percentual,
  planilhaDoAno,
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
