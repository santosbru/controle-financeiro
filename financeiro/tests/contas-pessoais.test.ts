import { describe, expect, it } from "vitest";
import { dataDb } from "@/lib/datas";
import { dec } from "@/lib/dinheiro";
import {
  criarContaPessoal,
  criarMovimentacaoContaPessoal,
  editarContaPessoal,
  editarMovimentacaoContaPessoal,
  excluirContaPessoal,
  excluirMovimentacaoContaPessoal,
  listarContasPessoais,
  saldoContaPessoal,
  totalNasContas,
} from "@/modulos/financas-pessoais/contas";
import {
  criarLinha,
  definirValor,
  despesasDoMes,
  marcarPago,
  painelPessoal,
  planilhaDoAno,
} from "@/modulos/financas-pessoais/servico";
import { emSP, usarBanco } from "./helpers";

const db = usarBanco();
const emMarco = { usuarioId: 1, agora: emSP("2027-03-10T10:00:00") };
const conta = (nome = "Reserva") => criarContaPessoal(db, { nome }, emMarco);
const guardar = (contaId: number, valor: string, dia = 5, descricao: string | null = null) =>
  criarMovimentacaoContaPessoal(db, contaId, { data: dataDb(2027, 3, dia), valor: dec(valor), tipo: "GUARDAR", descricao }, emMarco);
const resgatar = (contaId: number, valor: string, dia = 5) =>
  criarMovimentacaoContaPessoal(db, contaId, { data: dataDb(2027, 3, dia), valor: dec(valor), tipo: "RESGATAR" }, emMarco);

describe("Contas pessoais: saldo e movimentações", () => {
  it("começa em zero, Guardar soma e Resgatar subtrai", async () => {
    const c = await conta();
    expect((await saldoContaPessoal(db, c.id)).toFixed(2)).toBe("0.00");
    await guardar(c.id, "500");
    await resgatar(c.id, "300");
    expect((await saldoContaPessoal(db, c.id)).toFixed(2)).toBe("200.00");
  });

  it("recusa resgate acima do saldo e mantém o saldo", async () => {
    const c = await conta();
    await guardar(c.id, "200");
    await expect(resgatar(c.id, "300")).rejects.toThrow(/Saldo insuficiente/);
    expect((await saldoContaPessoal(db, c.id)).toFixed(2)).toBe("200.00");
  });

  it("recusa edição que deixaria o saldo negativo", async () => {
    const c = await conta();
    const g = await guardar(c.id, "500");
    await resgatar(c.id, "400");
    await expect(
      editarMovimentacaoContaPessoal(db, g.id, { data: dataDb(2027, 3, 5), valor: dec("300"), tipo: "GUARDAR", descricao: null }, emMarco),
    ).rejects.toThrow(/Saldo insuficiente/);
    expect((await saldoContaPessoal(db, c.id)).toFixed(2)).toBe("100.00");
  });

  it("recusa exclusão que deixaria o saldo negativo", async () => {
    const c = await conta();
    const g = await guardar(c.id, "100");
    await resgatar(c.id, "80");
    await expect(excluirMovimentacaoContaPessoal(db, g.id)).rejects.toThrow(/Saldo insuficiente/);
    expect((await saldoContaPessoal(db, c.id)).toFixed(2)).toBe("20.00");
  });

  it("histórico ordenado por data e id decrescentes", async () => {
    const c = await conta();
    await guardar(c.id, "10", 1, "primeiro");
    await guardar(c.id, "20", 2, "segundo");
    await guardar(c.id, "30", 2, "terceiro");
    const [l] = await listarContasPessoais(db);
    expect(l.movimentacoes.map((m) => m.descricao)).toEqual(["terceiro", "segundo", "primeiro"]);
  });

  it("aceita descrição opcional e valor positivo", async () => {
    const c = await conta();
    await guardar(c.id, "10");
    await expect(
      criarMovimentacaoContaPessoal(db, c.id, { data: dataDb(2027, 3, 1), valor: dec("0"), tipo: "GUARDAR" }, emMarco),
    ).rejects.toThrow(/maior que zero/);
  });
});

describe("Contas pessoais: inativação e exclusão", () => {
  it("não inativa nem exclui Conta com saldo", async () => {
    const c = await conta("Viagem");
    await guardar(c.id, "1200");
    await expect(editarContaPessoal(db, c.id, { nome: "Viagem", ativa: false }, emMarco)).rejects.toThrow(/saldo/);
    await expect(excluirContaPessoal(db, c.id)).rejects.toThrow(/saldo/);
  });

  it("com histórico e saldo zero só inativa", async () => {
    const c = await conta();
    await guardar(c.id, "100");
    await resgatar(c.id, "100");
    await expect(excluirContaPessoal(db, c.id)).rejects.toThrow(/histórico/);
    await editarContaPessoal(db, c.id, { nome: "Reserva", ativa: false }, emMarco);
    expect((await listarContasPessoais(db))[0].ativa).toBe(false);
  });

  it("sem histórico exclui", async () => {
    const c = await conta();
    await excluirContaPessoal(db, c.id);
    expect(await listarContasPessoais(db)).toHaveLength(0);
  });

  it("Conta inativa não recebe nem envia movimentações até ser reativada", async () => {
    const c = await conta();
    await editarContaPessoal(db, c.id, { nome: "Reserva", ativa: false }, emMarco);
    await expect(guardar(c.id, "50")).rejects.toThrow(/inativa/);
    await editarContaPessoal(db, c.id, { nome: "Reserva", ativa: true }, emMarco);
    await guardar(c.id, "50");
    expect((await saldoContaPessoal(db, c.id)).toFixed(2)).toBe("50.00");
  });

  it("total nas Contas soma os saldos", async () => {
    const a = await conta("A");
    const b = await conta("B");
    await guardar(a.id, "100");
    await guardar(b.id, "250");
    expect((await totalNasContas(db)).toFixed(2)).toBe("350.00");
  });
});

describe("Despesas do mês e Painel", () => {
  const despesa = (descricao: string, diaVencimento: number) =>
    criarLinha(db, { grupo: "DESPESA", tipoOrigem: "Casa", descricao, diaVencimento }, emMarco);

  it("lista somente despesas com valor no mês e calcula o status", async () => {
    const vencida = await despesa("Luz", 5);
    const paga = await despesa("Água", 8);
    const receita = await criarLinha(db, { grupo: "RECEITA", tipoOrigem: "Extra", descricao: "Freela", diaVencimento: null }, emMarco);
    await definirValor(db, vencida.id, { ano: 2027, mes: 3 }, dec("100"), emMarco);
    await definirValor(db, paga.id, { ano: 2027, mes: 3 }, dec("80"), emMarco);
    await definirValor(db, receita.id, { ano: 2027, mes: 3 }, dec("3000"), emMarco);
    await marcarPago(db, paga.id, { ano: 2027, mes: 3 }, true, emMarco);

    const lista = await despesasDoMes(db, { ano: 2027, mes: 3 }, emMarco);
    expect(lista).toHaveLength(2);
    expect(lista.map((d) => d.status).sort()).toEqual(["PAGO", "VENCIDO"]);
    expect(lista.every((d) => d.editavel)).toBe(true);
  });

  it("mês fora da janela fica somente leitura", async () => {
    const l = await despesa("Luz", 5);
    await definirValor(db, l.id, { ano: 2027, mes: 1 }, dec("100"), { usuarioId: 1, agora: emSP("2026-12-10T10:00:00") });
    const lista = await despesasDoMes(db, { ano: 2027, mes: 1 }, emMarco);
    expect(lista[0].editavel).toBe(false);
  });

  it("Painel traz totais, alertas de 5 dias e resumo pago × pendente", async () => {
    const vencida = await despesa("Luz", 5);
    const proxima = await despesa("Internet", 12);
    const distante = await despesa("Aluguel", 25);
    const paga = await despesa("Água", 8);
    const receita = await criarLinha(db, { grupo: "RECEITA", tipoOrigem: "Extra", descricao: "Freela", diaVencimento: null }, emMarco);
    for (const l of [vencida, proxima, distante, paga]) {
      await definirValor(db, l.id, { ano: 2027, mes: 3 }, dec("100"), emMarco);
    }
    await definirValor(db, receita.id, { ano: 2027, mes: 3 }, dec("1000"), emMarco);
    await marcarPago(db, paga.id, { ano: 2027, mes: 3 }, true, emMarco);

    const p = await painelPessoal(db, emMarco);
    expect(p.totalDespesas.toFixed(2)).toBe("400.00");
    expect(p.totalReceitas.toFixed(2)).toBe("1000.00");
    expect(p.resultado.toFixed(2)).toBe("600.00");
    expect(p.pagas.toFixed(2)).toBe("100.00");
    expect(p.pendentes.toFixed(2)).toBe("300.00");
    expect(p.quantidadePendentes).toBe(3);
    expect(p.alertas.map((d) => d.descricao).sort()).toEqual(["Internet", "Luz"]);
  });

  it("movimentar uma Conta não altera resultado nem saldo acumulado", async () => {
    const l = await despesa("Luz", 5);
    await definirValor(db, l.id, { ano: 2027, mes: 3 }, dec("100"), emMarco);
    const antes = await planilhaDoAno(db, 2027, emMarco);
    const c = await conta();
    await guardar(c.id, "500");

    const depois = await planilhaDoAno(db, 2027, emMarco);
    expect(depois.resultado[2].toFixed(2)).toBe(antes.resultado[2].toFixed(2));
    expect(depois.saldoAcumulado[2].toFixed(2)).toBe(antes.saldoAcumulado[2].toFixed(2));

    const p = await painelPessoal(db, emMarco);
    expect(p.totalNasContas.toFixed(2)).toBe("500.00");
    expect(p.saldoAcumulado.toFixed(2)).toBe(depois.saldoAcumulado[2].toFixed(2));
  });
});
