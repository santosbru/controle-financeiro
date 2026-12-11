"use server";

import { acao, int, intOuNull, txt } from "@/lib/acao";
import { lerData } from "@/lib/datas";
import { lerValor, lerValorPositivo } from "@/lib/dinheiro";
import type { Periodicidade } from "@/generated/prisma/enums";
import {
  cancelarDespesa,
  criarCategoria,
  criarDespesaAvulsa,
  criarModelo,
  editarCategoria,
  editarDespesa,
  editarModelo,
  excluirDespesaAvulsa,
  gerarDespesasDoMes,
  pagarDespesa,
  reativarDespesa,
} from "@/modulos/financas-pj/despesas";
import { confirmarRecebimento, registrarNota } from "@/modulos/financas-pj/faturamento";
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

const PJ = "financas-pj" as const;

// Faturamentos
export const acaoRegistrarNota = acao(PJ, async ({ db, ctx }, fd) => {
  await registrarNota(db, int(fd, "id"), { numero: txt(fd, "numero"), dataEmissao: lerData(txt(fd, "dataEmissao"), "Data de emissão") }, ctx);
  return "Nota fiscal registrada.";
});

export const acaoConfirmarRecebimento = acao(PJ, async ({ db, ctx }, fd) => {
  await confirmarRecebimento(db, int(fd, "id"), lerData(txt(fd, "data"), "Data do recebimento"), ctx);
  return "Recebimento confirmado: o valor entrou no saldo principal.";
});

// Categorias
export const acaoCriarCategoria = acao(PJ, async ({ db }, fd) => {
  await criarCategoria(db, txt(fd, "nome"));
  return "Categoria criada.";
});

export const acaoEditarCategoria = acao(PJ, async ({ db }, fd) => {
  await editarCategoria(db, int(fd, "id"), { nome: txt(fd, "nome"), ativa: fd.get("ativa") === "on" });
  return "Categoria atualizada.";
});

// Despesas recorrentes
const dadosModelo = (fd: FormData) => ({
  descricao: txt(fd, "descricao"),
  categoriaId: intOuNull(fd, "categoriaId"),
  valor: lerValorPositivo(txt(fd, "valor")),
  diaVencimento: int(fd, "diaVencimento"),
  periodicidade: txt(fd, "periodicidade") as Periodicidade,
  inicio: lerData(txt(fd, "inicio"), "Início"),
  fim: txt(fd, "fim") ? lerData(txt(fd, "fim"), "Término") : null,
  ativa: fd.get("ativa") === "on",
});

export const acaoCriarModelo = acao(PJ, async ({ db, ctx }, fd) => {
  await criarModelo(db, dadosModelo(fd), ctx);
  return "Despesa recorrente criada. Use “Gerar despesas do mês” para incluí-la no mês aberto.";
});

export const acaoEditarModelo = acao(PJ, async ({ db, ctx }, fd) => {
  await editarModelo(db, int(fd, "id"), dadosModelo(fd), ctx);
  return "Despesa recorrente atualizada (vale para as próximas gerações).";
});

// Despesas do mês
const dadosDespesa = (fd: FormData) => ({
  descricao: txt(fd, "descricao"),
  categoriaId: intOuNull(fd, "categoriaId"),
  valor: lerValorPositivo(txt(fd, "valor")),
  vencimento: lerData(txt(fd, "vencimento"), "Vencimento"),
});

export const acaoGerarDespesas = acao(PJ, async ({ db, ctx }, fd) => {
  const n = await gerarDespesasDoMes(db, { ano: int(fd, "ano"), mes: int(fd, "mes") }, ctx);
  return n ? `${n} despesa(s) gerada(s).` : "Nenhuma despesa nova: o mês já estava gerado.";
});

export const acaoCriarDespesa = acao(PJ, async ({ db, ctx }, fd) => {
  await criarDespesaAvulsa(db, dadosDespesa(fd), ctx);
  return "Despesa criada.";
});

export const acaoEditarDespesa = acao(PJ, async ({ db, ctx }, fd) => {
  await editarDespesa(db, int(fd, "id"), dadosDespesa(fd), ctx);
  return "Despesa atualizada.";
});

export const acaoPagarDespesa = acao(PJ, async ({ db, ctx }, fd) => {
  await pagarDespesa(db, int(fd, "id"), lerData(txt(fd, "data"), "Data do pagamento"), ctx);
});

export const acaoCancelarDespesa = acao(PJ, async ({ db, ctx }, fd) => {
  await cancelarDespesa(db, int(fd, "id"), ctx);
});

export const acaoReativarDespesa = acao(PJ, async ({ db, ctx }, fd) => {
  await reativarDespesa(db, int(fd, "id"), ctx);
});

export const acaoExcluirDespesa = acao(PJ, async ({ db }, fd) => {
  await excluirDespesaAvulsa(db, int(fd, "id"));
});

// Receitas, caixinhas e transferências
export const acaoOutraReceita = acao(PJ, async ({ db, ctx }, fd) => {
  await lancarOutraReceita(
    db,
    {
      descricao: txt(fd, "descricao"),
      categoriaId: intOuNull(fd, "categoriaId"),
      valor: lerValorPositivo(txt(fd, "valor")),
      data: lerData(txt(fd, "data")),
      observacao: txt(fd, "observacao"),
    },
    ctx,
  );
  return "Receita lançada no saldo principal.";
});

export const acaoCriarCaixinha = acao(PJ, async ({ db, ctx }, fd) => {
  await criarCaixinha(db, { nome: txt(fd, "nome"), descricao: txt(fd, "descricao") }, ctx);
  return "Caixinha criada.";
});

export const acaoEditarCaixinha = acao(PJ, async ({ db, ctx }, fd) => {
  await editarCaixinha(db, int(fd, "id"), { nome: txt(fd, "nome"), descricao: txt(fd, "descricao"), ativa: fd.get("ativa") === "on" }, ctx);
  return "Caixinha atualizada.";
});

export const acaoExcluirCaixinha = acao(PJ, async ({ db }, fd) => {
  await excluirCaixinha(db, int(fd, "id"));
  return "Caixinha excluída.";
});

export const acaoTransferir = acao(PJ, async ({ db, ctx }, fd) => {
  const valor = lerValorPositivo(txt(fd, "valor"));
  const data = lerData(txt(fd, "data"));
  const origemId = int(fd, "origemId");
  const destino = txt(fd, "destino");
  if (destino === "pessoal") {
    await transferirParaPessoal(db, { origemId, valor, data, descricao: txt(fd, "descricao") }, ctx);
    return "Transferência para o pessoal registrada: o valor aparece na linha Salário.";
  }
  await transferirEntreContas(db, { origemId, destinoId: Number(destino), valor, data, descricao: txt(fd, "descricao") }, ctx);
  return "Transferência registrada.";
});

// Correção de lançamentos
export const acaoEditarLancamento = acao(PJ, async ({ db, ctx }, fd) => {
  await editarLancamento(
    db,
    txt(fd, "grupo"),
    {
      valor: lerValorPositivo(txt(fd, "valor")),
      data: lerData(txt(fd, "data")),
      descricao: txt(fd, "descricao"),
      categoriaId: fd.has("categoriaId") ? intOuNull(fd, "categoriaId") : undefined,
    },
    ctx,
  );
  return "Lançamento corrigido.";
});

export const acaoExcluirLancamento = acao(PJ, async ({ db, ctx }, fd) => {
  await excluirLancamento(db, txt(fd, "grupo"), ctx);
  return "Lançamento excluído.";
});

export const acaoAjuste = acao(PJ, async ({ db, ctx }, fd) => {
  await ajustarLancamento(db, txt(fd, "grupo"), { diferenca: lerValor(txt(fd, "diferenca"), "Diferença"), descricao: txt(fd, "descricao") }, ctx);
  return "Ajuste lançado no mês atual.";
});
