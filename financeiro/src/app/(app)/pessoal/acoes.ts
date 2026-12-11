"use server";

import { acao, int, intOuNull, txt } from "@/lib/acao";
import { lerData } from "@/lib/datas";
import { lerValor, lerValorPositivo } from "@/lib/dinheiro";
import type { GrupoPessoal, TipoMovimentacaoContaPessoal } from "@/generated/prisma/enums";
import {
  criarLinha,
  definirValor,
  definirValorPadrao,
  editarLinha,
  encerrarLinha,
  excluirLinha,
  marcarPago,
  moverLinha,
  reabrirLinha,
} from "@/modulos/financas-pessoais/servico";
import {
  criarContaPessoal,
  criarMovimentacaoContaPessoal,
  editarContaPessoal,
  editarMovimentacaoContaPessoal,
  excluirContaPessoal,
  excluirMovimentacaoContaPessoal,
} from "@/modulos/financas-pessoais/contas";

const P = "financas-pessoais" as const;
const mes = (fd: FormData) => ({ ano: int(fd, "ano"), mes: int(fd, "mes") });

export const acaoValor = acao(P, async ({ db, ctx }, fd) => {
  const t = txt(fd, "valor");
  await definirValor(db, int(fd, "linhaId"), mes(fd), t ? lerValor(t) : null, ctx);
});

export const acaoPago = acao(P, async ({ db, ctx }, fd) => {
  await marcarPago(db, int(fd, "linhaId"), mes(fd), txt(fd, "pago") === "1", ctx);
});

export const acaoCriarLinha = acao(P, async ({ db, ctx }, fd) => {
  await criarLinha(
    db,
    { grupo: txt(fd, "grupo") as GrupoPessoal, tipoOrigem: txt(fd, "tipoOrigem"), descricao: txt(fd, "descricao"), diaVencimento: intOuNull(fd, "diaVencimento") },
    ctx,
  );
  return "Linha criada.";
});

export const acaoEditarLinha = acao(P, async ({ db, ctx }, fd) => {
  await editarLinha(db, int(fd, "id"), { tipoOrigem: txt(fd, "tipoOrigem"), descricao: txt(fd, "descricao"), diaVencimento: intOuNull(fd, "diaVencimento") }, ctx);
  const padrao = txt(fd, "valorPadrao");
  if (fd.has("valorPadrao")) await definirValorPadrao(db, int(fd, "id"), padrao ? lerValor(padrao, "Valor padrão") : null, ctx);
  return "Linha atualizada.";
});

export const acaoMoverLinha = acao(P, async ({ db }, fd) => {
  await moverLinha(db, int(fd, "id"), txt(fd, "direcao") === "cima" ? "cima" : "baixo");
});

export const acaoExcluirLinha = acao(P, async ({ db, agora }, fd) => {
  await excluirLinha(db, int(fd, "id"), agora);
  return "Linha excluída.";
});

export const acaoEncerrarLinha = acao(P, async ({ db, ctx }, fd) => {
  const [ano, m] = txt(fd, "aPartirDe").split("-").map(Number);
  await encerrarLinha(db, int(fd, "id"), { ano, mes: m }, ctx);
  return "Linha encerrada.";
});

export const acaoReabrirLinha = acao(P, async ({ db, ctx }, fd) => {
  await reabrirLinha(db, int(fd, "id"), ctx);
  return "Linha reaberta.";
});

// Contas pessoais (reservas)
const movimentacao = (fd: FormData) => ({
  data: lerData(txt(fd, "data"), "Data"),
  valor: lerValorPositivo(txt(fd, "valor")),
  tipo: txt(fd, "tipo") as TipoMovimentacaoContaPessoal,
  descricao: txt(fd, "descricao"),
});

export const acaoCriarContaPessoal = acao(P, async ({ db, ctx }, fd) => {
  await criarContaPessoal(db, { nome: txt(fd, "nome"), descricao: txt(fd, "descricao") }, ctx);
  return "Conta criada.";
});

export const acaoEditarContaPessoal = acao(P, async ({ db, ctx }, fd) => {
  await editarContaPessoal(
    db,
    int(fd, "id"),
    { nome: txt(fd, "nome"), descricao: txt(fd, "descricao"), ativa: fd.get("ativa") === "on" },
    ctx,
  );
  return "Conta atualizada.";
});

export const acaoExcluirContaPessoal = acao(P, async ({ db }, fd) => {
  await excluirContaPessoal(db, int(fd, "id"));
  return "Conta excluída.";
});

export const acaoMovimentarContaPessoal = acao(P, async ({ db, ctx }, fd) => {
  await criarMovimentacaoContaPessoal(db, int(fd, "contaId"), movimentacao(fd), ctx);
  return "Movimentação registrada.";
});

export const acaoEditarMovimentacaoContaPessoal = acao(P, async ({ db, ctx }, fd) => {
  await editarMovimentacaoContaPessoal(db, int(fd, "id"), movimentacao(fd), ctx);
  return "Movimentação atualizada.";
});

export const acaoExcluirMovimentacaoContaPessoal = acao(P, async ({ db }, fd) => {
  await excluirMovimentacaoContaPessoal(db, int(fd, "id"));
  return "Movimentação excluída.";
});
