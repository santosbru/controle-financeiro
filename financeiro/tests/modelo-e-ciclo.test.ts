import { describe, expect, it } from "vitest";
import { dataDb } from "@/lib/datas";
import { dec } from "@/lib/dinheiro";
import { criarApontamento, editarApontamento, fecharMes, listarMes, mudarStatus } from "@/modulos/apontamentos/servico";
import { salvarValorHora } from "@/modulos/configuracoes/servico";
import { obterPrincipal, saldoConta } from "@/modulos/financas-pj/contas";
import { criarDespesaAvulsa, criarModelo, pagarDespesa } from "@/modulos/financas-pj/despesas";
import { confirmarRecebimento, registrarNota } from "@/modulos/financas-pj/faturamento";
import { painelPJ } from "@/modulos/financas-pj/extrato";
import { criarCaixinha, transferirEntreContas, transferirParaPessoal } from "@/modulos/financas-pj/movimentos";
import { criarLinha, definirValor, planilhaDoAno } from "@/modulos/financas-pessoais/servico";
import { emSP, usarBanco } from "./helpers";

const db = usarBanco();

describe("restrições do banco", () => {
  it("um faturamento por mês, uma despesa por modelo/mês, uma receita pessoal por movimentação", async () => {
    const f = { ano: 2027, mes: 3, minutos: 60, valorHora: "100", valor: "100" };
    await db.faturamento.create({ data: f });
    await expect(db.faturamento.create({ data: f })).rejects.toThrow();

    const ctx = { usuarioId: 1, agora: emSP("2027-03-10T10:00:00") };
    const m = await criarModelo(db, { descricao: "X", categoriaId: null, valor: dec("1"), diaVencimento: 1, periodicidade: "MENSAL", inicio: dataDb(2027, 1, 1), fim: null, ativa: true }, ctx);
    const desp = { modeloId: m.id, ano: 2027, mes: 3, descricao: "X", valor: "1", vencimento: dataDb(2027, 3, 1) };
    await db.despesa.create({ data: desp });
    await expect(db.despesa.create({ data: desp })).rejects.toThrow();

    const conta = await obterPrincipal(db);
    const mov = await db.movimentacao.create({ data: { grupo: "g", contaId: conta.id, data: dataDb(2027, 3, 1), valor: "-1", tipo: "TRANSF_PESSOAL", descricao: "x" } });
    await db.receitaPessoalPJ.create({ data: { movimentacaoId: mov.id, ano: 2027, mes: 3, valor: "1" } });
    await expect(db.receitaPessoalPJ.create({ data: { movimentacaoId: mov.id, ano: 2027, mes: 3, valor: "1" } })).rejects.toThrow();

    const linha = await criarLinha(db, { grupo: "DESPESA", tipoOrigem: "", descricao: "L", diaVencimento: null }, ctx);
    await db.valorMensalPessoal.create({ data: { linhaId: linha.id, ano: 2027, mes: 3, valor: "1" } });
    await expect(db.valorMensalPessoal.create({ data: { linhaId: linha.id, ano: 2027, mes: 3, valor: "1" } })).rejects.toThrow();
  });

  it("registra created_by e updated_by", async () => {
    const criar = { usuarioId: 7, agora: emSP("2027-03-10T10:00:00") };
    const a = await criarApontamento(db, { numeroChamado: "12345", data: dataDb(2027, 3, 10), inicio: "08:00", fim: "09:00", descricao: "x" }, criar);
    expect([a.createdBy, a.updatedBy]).toEqual([7, 7]);
    const b = await editarApontamento(db, a.id, { numeroChamado: "12345", data: dataDb(2027, 3, 10), inicio: "08:00", fim: "10:00", descricao: "x" }, { ...criar, usuarioId: 8 });
    expect([b.createdBy, b.updatedBy]).toEqual([7, 8]);
    const d = await criarDespesaAvulsa(db, { descricao: "D", categoriaId: null, valor: dec("1"), vencimento: dataDb(2027, 3, 10) }, criar);
    expect(d.createdBy).toBe(7);
    const l = await criarLinha(db, { grupo: "DESPESA", tipoOrigem: "", descricao: "L", diaVencimento: null }, criar);
    await definirValor(db, l.id, { ano: 2027, mes: 3 }, dec("5"), { ...criar, usuarioId: 9 });
    const v = await db.valorMensalPessoal.findFirstOrThrow();
    expect([v.createdBy, v.updatedBy]).toEqual([9, 9]);
  });
});

describe("ciclo completo", () => {
  it("apontamentos de março → fechamento → nota → recebimento em abril → despesa → caixinha → pessoal → Salário de abril", async () => {
    const mar = { usuarioId: 1, agora: emSP("2027-03-31T18:00:00") };
    await salvarValorHora(db, "100", 1);
    await criarApontamento(db, { numeroChamado: "12345", data: dataDb(2027, 3, 1), inicio: "08:00", fim: "18:00", descricao: "Projeto" }, mar);
    await criarApontamento(db, { numeroChamado: "12345", data: dataDb(2027, 3, 2), inicio: "08:00", fim: "13:00", descricao: "Projeto" }, mar);
    for (const a of await listarMes(db, { ano: 2027, mes: 3 })) await mudarStatus(db, a.id, "OK", null, mar);

    const abr = { usuarioId: 1, agora: emSP("2027-04-26T10:00:00") };
    const fat = await fecharMes(db, { ano: 2027, mes: 3 }, abr);
    expect(dec(fat.valor).toFixed(2)).toBe("1500.00");
    await registrarNota(db, fat.id, { numero: "42", dataEmissao: dataDb(2027, 4, 3) }, abr);
    await confirmarRecebimento(db, fat.id, dataDb(2027, 4, 15), abr);

    const principal = await obterPrincipal(db);
    const das = await criarDespesaAvulsa(db, { descricao: "DAS", categoriaId: null, valor: dec("90"), vencimento: dataDb(2027, 4, 20) }, abr);
    await pagarDespesa(db, das.id, dataDb(2027, 4, 20), abr);
    const reserva = await criarCaixinha(db, { nome: "Reserva" }, abr);
    await transferirEntreContas(db, { origemId: principal.id, destinoId: reserva.id, valor: dec("300"), data: dataDb(2027, 4, 21) }, abr);
    await transferirParaPessoal(db, { origemId: principal.id, valor: dec("1000"), data: dataDb(2027, 4, 22) }, abr);
    await transferirParaPessoal(db, { origemId: reserva.id, valor: dec("100"), data: dataDb(2027, 4, 23) }, abr);

    expect((await saldoConta(db, principal.id)).toFixed(2)).toBe("110.00");
    expect((await saldoConta(db, reserva.id)).toFixed(2)).toBe("200.00");
    const p = await planilhaDoAno(db, 2027, abr);
    const salario = p.receitas.find((l) => l.sistema === "SALARIO")!;
    expect(salario.celulas[3].valor?.toFixed(2)).toBe("1100.00");
    expect(p.totalReceitas[3].toFixed(2)).toBe("1100.00");
    expect(p.saldoAcumulado[3].toFixed(2)).toBe("1100.00");
    // Receitas do mês por caixa: o faturamento de março recebido em abril conta em abril, não em março.
    expect((await painelPJ(db, abr.agora)).receitasDoMes.toFixed(2)).toBe("1500.00");
    expect((await painelPJ(db, mar.agora)).receitasDoMes.toFixed(2)).toBe("0.00");
  });
});
