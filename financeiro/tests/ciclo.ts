import type { Db } from "@/lib/db";
import { dataDb } from "@/lib/datas";
import { dec } from "@/lib/dinheiro";
import { criarApontamento, fecharMes, listarMes, mudarStatus } from "@/modulos/apontamentos/servico";
import { salvarValorHora } from "@/modulos/configuracoes/servico";
import { obterPrincipal } from "@/modulos/financas-pj/contas";
import { criarDespesaAvulsa, pagarDespesa } from "@/modulos/financas-pj/despesas";
import { confirmarRecebimento, registrarNota } from "@/modulos/financas-pj/faturamento";
import { criarCaixinha, transferirEntreContas, transferirParaPessoal } from "@/modulos/financas-pj/movimentos";
import { emSP } from "./helpers";

/**
 * Do apontamento ao pessoal: março vale R$ 1.500,00 e é recebido em abril, quando saem uma despesa de
 * R$ 90,00, R$ 300,00 para uma caixinha e R$ 1.100,00 para o pessoal.
 */
export async function cicloCompleto(db: Db) {
  const mar = { usuarioId: 1, agora: emSP("2027-03-31T18:00:00") };
  await salvarValorHora(db, "100", 1);
  await criarApontamento(db, { numeroChamado: "12345", data: dataDb(2027, 3, 1), inicio: "08:00", fim: "18:00", descricao: "Projeto" }, mar);
  await criarApontamento(db, { numeroChamado: "12345", data: dataDb(2027, 3, 2), inicio: "08:00", fim: "13:00", descricao: "Projeto" }, mar);
  for (const a of await listarMes(db, { ano: 2027, mes: 3 })) await mudarStatus(db, a.id, "OK", null, mar);

  const abr = { usuarioId: 1, agora: emSP("2027-04-26T10:00:00") };
  const fat = await fecharMes(db, { ano: 2027, mes: 3 }, abr);
  await registrarNota(db, fat.id, { numero: "42", dataEmissao: dataDb(2027, 4, 3) }, abr);
  await confirmarRecebimento(db, fat.id, dataDb(2027, 4, 15), abr);

  const principal = await obterPrincipal(db);
  const das = await criarDespesaAvulsa(db, { descricao: "DAS", categoriaId: null, valor: dec("90"), vencimento: dataDb(2027, 4, 20) }, abr);
  await pagarDespesa(db, das.id, dataDb(2027, 4, 20), abr);
  const reserva = await criarCaixinha(db, { nome: "Reserva" }, abr);
  await transferirEntreContas(db, { origemId: principal.id, destinoId: reserva.id, valor: dec("300"), data: dataDb(2027, 4, 21) }, abr);
  await transferirParaPessoal(db, { origemId: principal.id, valor: dec("1000"), data: dataDb(2027, 4, 22) }, abr);
  await transferirParaPessoal(db, { origemId: reserva.id, valor: dec("100"), data: dataDb(2027, 4, 23) }, abr);
  return { principal, reserva, fat, mar, abr };
}
