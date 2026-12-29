import { describe, expect, it } from "vitest";
import { dataDb } from "@/lib/datas";
import { dec } from "@/lib/dinheiro";
import { criarApontamento, fecharMes, listarMes, mudarStatus } from "@/modulos/apontamentos/servico";
import { salvarValorHora } from "@/modulos/configuracoes/servico";
import { obterPrincipal, saldoConta } from "@/modulos/financas-pj/contas";
import {
  cancelarDespesa,
  criarDespesaAvulsa,
  criarModelo,
  destaque,
  editarModelo,
  gerarDespesasDoMes,
  pagarDespesa,
} from "@/modulos/financas-pj/despesas";
import { extrato, painelPJ } from "@/modulos/financas-pj/extrato";
import { confirmarRecebimento, listarFaturamentos, registrarNota, situacao } from "@/modulos/financas-pj/faturamento";
import {
  ajustarLancamento,
  criarCaixinha,
  editarCaixinha,
  editarLancamento,
  excluirCaixinha,
  excluirLancamento,
  lancarOutraReceita,
  transferirEntreContas,
  transferirParaPessoal,
} from "@/modulos/financas-pj/movimentos";
import { emSP, usarBanco } from "./helpers";

const db = usarBanco();
const ctx = { usuarioId: 1, agora: emSP("2027-04-20T10:00:00") };

async function receita(valor: string, dia = 1, mes = 4) {
  return lancarOutraReceita(db, { descricao: "Receita", categoriaId: null, valor: dec(valor), data: dataDb(2027, mes, dia) }, ctx);
}

async function saldoPrincipal() {
  return (await saldoConta(db, (await obterPrincipal(db)).id)).toFixed(2);
}

/** Março/2027 apontado (10h × R$ 100) e fechado. */
async function faturamentoMarco() {
  await salvarValorHora(db, "100", 1);
  await criarApontamento(db, { numeroChamado: "12345", data: dataDb(2027, 3, 10), inicio: "08:00", fim: "18:00", descricao: "x" }, ctx);
  for (const a of await listarMes(db, { ano: 2027, mes: 3 })) await mudarStatus(db, a.id, "OK", null, ctx);
  return fecharMes(db, { ano: 2027, mes: 3 }, ctx);
}

describe("faturamento e recebimento", () => {
  it("previsão no dia 15 do mês seguinte e atraso depois disso", async () => {
    const f = { ano: 2027, mes: 3, recebidoEm: null };
    expect(situacao(f, emSP("2027-04-15T23:00:00"))).toBe("AGUARDANDO");
    expect(situacao(f, emSP("2027-04-16T08:00:00"))).toBe("ATRASADO");
    expect(situacao({ ...f, recebidoEm: dataDb(2027, 4, 20) }, emSP("2027-05-01T08:00:00"))).toBe("RECEBIDO");
  });

  it("exige nota fiscal, recebe integral uma única vez", async () => {
    const fat = await faturamentoMarco();
    await expect(confirmarRecebimento(db, fat.id, dataDb(2027, 4, 15), ctx)).rejects.toThrow(/nota fiscal/);
    await registrarNota(db, fat.id, { numero: "123", dataEmissao: dataDb(2027, 4, 3) }, ctx);
    await expect(registrarNota(db, fat.id, { numero: "124", dataEmissao: dataDb(2027, 4, 3) }, ctx)).rejects.toThrow(/já tem nota/);
    await confirmarRecebimento(db, fat.id, dataDb(2027, 4, 15), ctx);
    expect(await saldoPrincipal()).toBe("1000.00");
    await expect(confirmarRecebimento(db, fat.id, dataDb(2027, 4, 15), ctx)).rejects.toThrow(/já foi confirmado/);
    const [l] = await listarFaturamentos(db, ctx.agora);
    expect(l.situacao).toBe("RECEBIDO");
    // recebimento não aceita ajuste
    const mov = await db.movimentacao.findFirstOrThrow({ where: { tipo: "FATURAMENTO" } });
    await expect(ajustarLancamento(db, mov.grupo, { diferenca: dec(10) }, ctx)).rejects.toThrow();
  });
});

describe("despesas", () => {
  it("geração idempotente, último dia do mês e despesa anual", async () => {
    await criarModelo(db, { descricao: "Contador", categoriaId: null, valor: dec("300"), diaVencimento: 31, periodicidade: "MENSAL", inicio: dataDb(2027, 1, 1), fim: null, ativa: true }, ctx);
    await criarModelo(db, { descricao: "Anuidade", categoriaId: null, valor: dec("500"), diaVencimento: 10, periodicidade: "ANUAL", inicio: dataDb(2026, 3, 1), fim: null, ativa: true }, ctx);
    expect(await gerarDespesasDoMes(db, { ano: 2027, mes: 2 }, ctx)).toBe(1);
    expect(await gerarDespesasDoMes(db, { ano: 2027, mes: 2 }, ctx)).toBe(0);
    const fev = await db.despesa.findFirstOrThrow({ where: { ano: 2027, mes: 2 } });
    expect(fev.vencimento.toISOString().slice(0, 10)).toBe("2027-02-28");
    await gerarDespesasDoMes(db, { ano: 2027, mes: 3 }, ctx);
    expect(await db.despesa.count({ where: { ano: 2027, mes: 3 } })).toBe(2); // contador + anuidade
    await gerarDespesasDoMes(db, { ano: 2026, mes: 12 }, ctx);
    expect(await db.despesa.count({ where: { ano: 2026, mes: 12 } })).toBe(0); // antes do início do contador
  });

  it("inativar o modelo para a geração futura sem mexer nas geradas", async () => {
    const m = await criarModelo(db, { descricao: "Software", categoriaId: null, valor: dec("50"), diaVencimento: 5, periodicidade: "MENSAL", inicio: dataDb(2027, 1, 1), fim: null, ativa: true }, ctx);
    await gerarDespesasDoMes(db, { ano: 2027, mes: 4 }, ctx);
    await editarModelo(db, m.id, { descricao: "Software", categoriaId: null, valor: dec("50"), diaVencimento: 5, periodicidade: "MENSAL", inicio: dataDb(2027, 1, 1), fim: null, ativa: false }, ctx);
    expect(await gerarDespesasDoMes(db, { ano: 2027, mes: 5 }, ctx)).toBe(0);
    expect(await db.despesa.count({ where: { ano: 2027, mes: 4 } })).toBe(1);
  });

  it("pagamento debita o principal, recusa saldo insuficiente e pagamento repetido", async () => {
    const d = await criarDespesaAvulsa(db, { descricao: "DAS", categoriaId: null, valor: dec("200"), vencimento: dataDb(2027, 4, 20) }, ctx);
    await expect(pagarDespesa(db, d.id, dataDb(2027, 4, 20), ctx)).rejects.toThrow(/Saldo insuficiente/);
    expect((await db.despesa.findUniqueOrThrow({ where: { id: d.id } })).status).toBe("PENDENTE");
    await receita("250");
    await pagarDespesa(db, d.id, dataDb(2027, 4, 20), ctx);
    expect(await saldoPrincipal()).toBe("50.00");
    await expect(pagarDespesa(db, d.id, dataDb(2027, 4, 20), ctx)).rejects.toThrow(/já foi paga/);
    await expect(cancelarDespesa(db, d.id, ctx)).rejects.toThrow(/pendentes/);
  });

  it("pagamentos concorrentes não deixam o saldo negativo", async () => {
    await receita("100");
    const a = await criarDespesaAvulsa(db, { descricao: "A", categoriaId: null, valor: dec("80"), vencimento: dataDb(2027, 4, 20) }, ctx);
    const b = await criarDespesaAvulsa(db, { descricao: "B", categoriaId: null, valor: dec("80"), vencimento: dataDb(2027, 4, 20) }, ctx);
    const r = await Promise.allSettled([pagarDespesa(db, a.id, dataDb(2027, 4, 20), ctx), pagarDespesa(db, b.id, dataDb(2027, 4, 20), ctx)]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await saldoPrincipal()).toBe("20.00");
  });

  it("destaca vencidas e próximas do vencimento", () => {
    const agora = emSP("2027-04-20T10:00:00");
    expect(destaque({ status: "PENDENTE", vencimento: dataDb(2027, 4, 19) }, agora)).toBe("VENCIDA");
    expect(destaque({ status: "PENDENTE", vencimento: dataDb(2027, 4, 25) }, agora)).toBe("PROXIMA");
    expect(destaque({ status: "PENDENTE", vencimento: dataDb(2027, 4, 26) }, agora)).toBeNull();
    expect(destaque({ status: "PAGO", vencimento: dataDb(2027, 4, 1) }, agora)).toBeNull();
  });
});

describe("caixinhas e transferências", () => {
  it("transferências nos dois sentidos, sem saldo negativo; caixinha com saldo não é inativada", async () => {
    await receita("1000");
    const principal = await obterPrincipal(db);
    const cx = await criarCaixinha(db, { nome: "Impostos" }, ctx);
    await transferirEntreContas(db, { origemId: principal.id, destinoId: cx.id, valor: dec("300"), data: dataDb(2027, 4, 2) }, ctx);
    await expect(
      transferirEntreContas(db, { origemId: cx.id, destinoId: principal.id, valor: dec("301"), data: dataDb(2027, 4, 3) }, ctx),
    ).rejects.toThrow(/Saldo insuficiente/);
    expect(await saldoPrincipal()).toBe("700.00");
    await expect(editarCaixinha(db, cx.id, { nome: "Impostos", ativa: false }, ctx)).rejects.toThrow(/com saldo/);
    await expect(excluirCaixinha(db, cx.id)).rejects.toThrow(/com saldo/);
    await transferirEntreContas(db, { origemId: cx.id, destinoId: principal.id, valor: dec("300"), data: dataDb(2027, 4, 3) }, ctx);
    await expect(excluirCaixinha(db, cx.id)).rejects.toThrow(/histórico/);
    await editarCaixinha(db, cx.id, { nome: "Impostos", ativa: false }, ctx);
    const vazia = await criarCaixinha(db, { nome: "Nova" }, ctx);
    await excluirCaixinha(db, vazia.id);
  });

  it("transferência para o pessoal gera receita na linha Salário do mês", async () => {
    await receita("1000");
    const principal = await obterPrincipal(db);
    await transferirParaPessoal(db, { origemId: principal.id, valor: dec("600"), data: dataDb(2027, 4, 5) }, ctx);
    expect(await saldoPrincipal()).toBe("400.00");
    const r = await db.receitaPessoalPJ.findMany();
    expect(r).toHaveLength(1);
    expect([r[0].ano, r[0].mes, dec(r[0].valor).toFixed(2)]).toEqual([2027, 4, "600.00"]);
    await expect(transferirParaPessoal(db, { origemId: principal.id, valor: dec("401"), data: dataDb(2027, 4, 5) }, ctx)).rejects.toThrow(/Saldo insuficiente/);
  });
});

describe("correção de lançamentos", () => {
  it("edição no mesmo mês recalcula saldo, despesa e Salário", async () => {
    await receita("1000");
    const principal = await obterPrincipal(db);
    const d = await criarDespesaAvulsa(db, { descricao: "DAS", categoriaId: null, valor: dec("100"), vencimento: dataDb(2027, 4, 10) }, ctx);
    await pagarDespesa(db, d.id, dataDb(2027, 4, 10), ctx);
    const pag = await db.movimentacao.findFirstOrThrow({ where: { despesaId: d.id } });
    await editarLancamento(db, pag.grupo, { valor: dec("150"), data: dataDb(2027, 4, 11), descricao: "DAS" }, ctx);
    expect(await saldoPrincipal()).toBe("850.00");
    const d2 = await db.despesa.findUniqueOrThrow({ where: { id: d.id } });
    expect(dec(d2.valor).toFixed(2)).toBe("150.00");

    const tp = await transferirParaPessoal(db, { origemId: principal.id, valor: dec("500"), data: dataDb(2027, 4, 12) }, ctx);
    await editarLancamento(db, tp.grupo, { valor: dec("450"), data: dataDb(2027, 4, 12), descricao: "Pessoal" }, ctx);
    expect(dec((await db.receitaPessoalPJ.findFirstOrThrow()).valor).toFixed(2)).toBe("450.00");
    await expect(editarLancamento(db, tp.grupo, { valor: dec("5000"), data: dataDb(2027, 4, 12), descricao: "x" }, ctx)).rejects.toThrow(/Saldo insuficiente/);
    await expect(editarLancamento(db, tp.grupo, { valor: dec("10"), data: dataDb(2027, 3, 31), descricao: "x" }, ctx)).rejects.toThrow(/somente leitura/);

    await excluirLancamento(db, pag.grupo, ctx);
    expect((await db.despesa.findUniqueOrThrow({ where: { id: d.id } })).status).toBe("PENDENTE");
    expect(await saldoPrincipal()).toBe("550.00");
  });

  it("mês anterior só por ajuste (pagamento lançado R$ 50 a menos)", async () => {
    await receita("1000", 1, 3);
    const d = await criarDespesaAvulsa(db, { descricao: "Aluguel", categoriaId: null, valor: dec("200"), vencimento: dataDb(2027, 3, 10) }, ctx);
    await pagarDespesa(db, d.id, dataDb(2027, 3, 10), ctx);
    const pag = await db.movimentacao.findFirstOrThrow({ where: { despesaId: d.id } });
    await expect(editarLancamento(db, pag.grupo, { valor: dec("250"), data: dataDb(2027, 4, 1), descricao: "x" }, ctx)).rejects.toThrow(/ajuste/);
    await expect(excluirLancamento(db, pag.grupo, ctx)).rejects.toThrow(/ajuste/);
    await ajustarLancamento(db, pag.grupo, { diferenca: dec("50") }, ctx);
    expect(await saldoPrincipal()).toBe("750.00");
    const aj = await db.movimentacao.findFirstOrThrow({ where: { tipo: "AJUSTE" } });
    expect(aj.data.toISOString().slice(0, 10)).toBe("2027-04-20");
    expect(dec(aj.valor).toFixed(2)).toBe("-50.00");
    // o original de março segue igual
    expect(dec((await db.movimentacao.findUniqueOrThrow({ where: { id: pag.id } })).valor).toFixed(2)).toBe("-200.00");
    await expect(ajustarLancamento(db, pag.grupo, { diferenca: dec("5000") }, ctx)).rejects.toThrow(/Saldo insuficiente/);
  });

  it("ajuste de transferência ao pessoal entra no Salário do mês do ajuste", async () => {
    await receita("1000", 1, 3);
    const principal = await obterPrincipal(db);
    const tp = await transferirParaPessoal(db, { origemId: principal.id, valor: dec("500"), data: dataDb(2027, 3, 5) }, ctx);
    await ajustarLancamento(db, tp.grupo, { diferenca: dec("-100") }, ctx);
    expect(await saldoPrincipal()).toBe("600.00");
    const abr = await db.receitaPessoalPJ.findFirstOrThrow({ where: { ano: 2027, mes: 4 } });
    expect(dec(abr.valor).toFixed(2)).toBe("-100.00");
  });
});

describe("extrato e painel", () => {
  it("saldo acumulado considera tudo mesmo com filtro; receitas do mês por caixa", async () => {
    await receita("1000", 5, 3);
    await receita("200", 2, 4);
    const d = await criarDespesaAvulsa(db, { descricao: "Luz", categoriaId: null, valor: dec("100"), vencimento: dataDb(2027, 4, 10) }, ctx);
    await pagarDespesa(db, d.id, dataDb(2027, 4, 10), ctx);
    const e = await extrato(db, { de: dataDb(2027, 4, 1), tipo: "PAGAMENTO_DESPESA" });
    expect(e.linhas).toHaveLength(1);
    expect(e.linhas[0].saldoApos.toFixed(2)).toBe("1100.00");
    expect(e.saldoAtual.toFixed(2)).toBe("1100.00");
    const p = await painelPJ(db, ctx.agora);
    expect(p.receitasDoMes.toFixed(2)).toBe("200.00");
    expect(p.saldoPrincipal.toFixed(2)).toBe("1100.00");
  });
});

describe("correção com caixinha inativa", () => {
  /** Caixinha que recebeu e devolveu R$ 100 no mês informado e depois foi inativada. */
  async function caixinhaInativa(mes: number) {
    await receita("1000", 1, 3);
    const principal = await obterPrincipal(db);
    const cx = await criarCaixinha(db, { nome: "Impostos" }, ctx);
    await transferirEntreContas(db, { origemId: principal.id, destinoId: cx.id, valor: dec("100"), data: dataDb(2027, mes, 2) }, ctx);
    const devolucao = await transferirEntreContas(db, { origemId: cx.id, destinoId: principal.id, valor: dec("100"), data: dataDb(2027, mes, 3) }, ctx);
    await editarCaixinha(db, cx.id, { nome: "Impostos", ativa: false }, ctx);
    const saldos = async () => [await saldoPrincipal(), (await saldoConta(db, cx.id)).toFixed(2)];
    const reativar = () => editarCaixinha(db, cx.id, { nome: "Impostos", ativa: true }, ctx);
    return { devolucao, saldos, reativar };
  }

  it("recusa excluir e aceita depois de reativar", async () => {
    const { devolucao, saldos, reativar } = await caixinhaInativa(4);
    await expect(excluirLancamento(db, devolucao, ctx)).rejects.toThrow(/inativa.*Reative/);
    expect(await saldos()).toEqual(["1000.00", "0.00"]);
    await reativar();
    await excluirLancamento(db, devolucao, ctx);
    expect(await saldos()).toEqual(["900.00", "100.00"]);
  });

  it("recusa editar e aceita depois de reativar", async () => {
    const { devolucao, saldos, reativar } = await caixinhaInativa(4);
    const editar = () => editarLancamento(db, devolucao, { valor: dec("60"), data: dataDb(2027, 4, 3), descricao: "x" }, ctx);
    await expect(editar()).rejects.toThrow(/inativa.*Reative/);
    expect(await saldos()).toEqual(["1000.00", "0.00"]);
    await reativar();
    await editar();
    expect(await saldos()).toEqual(["960.00", "40.00"]);
  });

  it("recusa ajustar e aceita depois de reativar", async () => {
    const { devolucao, saldos, reativar } = await caixinhaInativa(3);
    const ajustar = () => ajustarLancamento(db, devolucao, { diferenca: dec("-40") }, ctx);
    await expect(ajustar()).rejects.toThrow(/inativa.*Reative/);
    expect(await saldos()).toEqual(["1000.00", "0.00"]);
    await reativar();
    await ajustar();
    expect(await saldos()).toEqual(["960.00", "40.00"]);
  });
});

describe("limite do ajuste", () => {
  /** Transferência de R$ 300 ao pessoal em março, com R$ 700 restantes no principal. */
  async function transferenciaDeMarco() {
    await receita("1000", 1, 3);
    const principal = await obterPrincipal(db);
    const t = await transferirParaPessoal(db, { origemId: principal.id, valor: dec("300"), data: dataDb(2027, 3, 5) }, ctx);
    return t.grupo;
  }
  const ajustar = (grupo: string, v: string) => ajustarLancamento(db, grupo, { diferenca: dec(v) }, ctx);
  const salarioAbril = async () =>
    dec((await db.receitaPessoalPJ.aggregate({ where: { ano: 2027, mes: 4 }, _sum: { valor: true } }))._sum.valor).toFixed(2);

  it("recusa ajuste maior que o lançamento e aceita anular", async () => {
    const t = await transferenciaDeMarco();
    await expect(ajustar(t, "-1000")).rejects.toThrow(/abaixo de zero.*300,00/);
    await expect(ajustar(t, "-300.01")).rejects.toThrow(/abaixo de zero/);
    expect([await saldoPrincipal(), await salarioAbril()]).toEqual(["700.00", "0.00"]);
    await ajustar(t, "-300");
    expect([await saldoPrincipal(), await salarioAbril()]).toEqual(["1000.00", "-300.00"]);
  });

  it("considera os ajustes anteriores, inclusive simultâneos", async () => {
    const t = await transferenciaDeMarco();
    await ajustar(t, "-200");
    await expect(ajustar(t, "-150")).rejects.toThrow(/abaixo de zero.*100,00/);
    const r = await Promise.allSettled([ajustar(t, "-60"), ajustar(t, "-60")]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await saldoPrincipal()).toBe("960.00");
  });

  it("vale para transferência com caixinha, mesmo com saldo para cobrir", async () => {
    await receita("1000", 1, 3);
    const principal = await obterPrincipal(db);
    const cx = await criarCaixinha(db, { nome: "Reserva" }, ctx);
    const transferir = (v: string) =>
      transferirEntreContas(db, { origemId: principal.id, destinoId: cx.id, valor: dec(v), data: dataDb(2027, 3, 2) }, ctx);
    const t = await transferir("300");
    await transferir("500");
    await expect(ajustar(t, "-301")).rejects.toThrow(/abaixo de zero/);
    await ajustar(t, "-300");
    expect([await saldoPrincipal(), (await saldoConta(db, cx.id)).toFixed(2)]).toEqual(["500.00", "500.00"]);
  });

  it("vale ao editar um ajuste", async () => {
    const t = await transferenciaDeMarco();
    const a = await ajustar(t, "-200");
    const editar = (v: string) => editarLancamento(db, a, { valor: dec(v), data: dataDb(2027, 4, 20), descricao: "Ajuste" }, ctx);
    await expect(editar("301")).rejects.toThrow(/abaixo de zero.*100,00/);
    expect(await saldoPrincipal()).toBe("900.00");
    await editar("300");
    expect(await saldoPrincipal()).toBe("1000.00");
  });

  it("vale ao excluir um ajuste", async () => {
    const t = await transferenciaDeMarco();
    const aumento = await ajustar(t, "200");
    const anulacao = await ajustar(t, "-500");
    await expect(excluirLancamento(db, aumento, ctx)).rejects.toThrow(/abaixo de zero/);
    expect(await saldoPrincipal()).toBe("1000.00");
    await excluirLancamento(db, anulacao, ctx);
    await excluirLancamento(db, aumento, ctx);
    expect(await saldoPrincipal()).toBe("700.00");
  });
});
