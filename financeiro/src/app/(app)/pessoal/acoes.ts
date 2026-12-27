"use server";

import { acao, int, intOuNull, txt } from "@/lib/acao";
import { type AnoMes, lerData, nomeMes } from "@/lib/datas";
import { lerValor, lerValorPositivo } from "@/lib/dinheiro";
import { falhar } from "@/lib/erros";
import type { GrupoPessoal, TipoMovimentacaoContaPessoal } from "@/generated/prisma/enums";
import {
  adicionarAvulsa,
  criarLinha,
  definirCompromisso,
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

/** Lê "AAAA-MM" (input type=month); vazio devolve null. */
function mesDoCampo(entrada: string, campo: string): AnoMes | null {
  if (!entrada) return null;
  const m = /^(\d{4})-(\d{2})$/.exec(entrada.trim());
  if (!m) falhar(`${campo}: informe um mês válido.`);
  const ano = Number(m[1]);
  const mes = Number(m[2]);
  if (!Number.isInteger(ano) || ano < 2000 || ano > 2100 || mes < 1 || mes > 12) {
    falhar(`${campo}: informe um mês válido.`);
  }
  return { ano, mes };
}

export const acaoValor = acao(P, async ({ db, ctx }, fd) => {
  const t = txt(fd, "valor");
  await definirValor(db, int(fd, "linhaId"), mes(fd), t ? lerValor(t) : null, ctx);
});

export const acaoPago = acao(P, async ({ db, ctx }, fd) => {
  await marcarPago(db, int(fd, "linhaId"), mes(fd), txt(fd, "pago") === "1", ctx);
});

export const acaoAdicionarAvulsa = acao(P, async ({ db, ctx }, fd) => {
  const m = mes(fd);
  await adicionarAvulsa(
    db,
    {
      grupo: txt(fd, "grupo") as GrupoPessoal,
      tipoOrigem: txt(fd, "tipoOrigem"),
      descricao: txt(fd, "descricao"),
      diaVencimento: intOuNull(fd, "diaVencimento"),
      valor: lerValorPositivo(txt(fd, "valor")),
    },
    m,
    ctx,
  );
  return `Linha adicionada em ${nomeMes(m)}.`;
});

export const acaoEditarLinha = acao(P, async ({ db, ctx }, fd) => {
  await editarLinha(db, int(fd, "id"), { tipoOrigem: txt(fd, "tipoOrigem"), descricao: txt(fd, "descricao"), diaVencimento: intOuNull(fd, "diaVencimento") }, ctx);
  const padrao = txt(fd, "valorPadrao");
  if (fd.has("valorPadrao")) await definirValorPadrao(db, int(fd, "id"), padrao ? lerValor(padrao, "Valor padrão") : null, ctx);
  return "Linha atualizada.";
});

export const acaoMoverLinha = acao(P, async ({ db }, fd) => {
  await moverLinha(db, int(fd, "id"), txt(fd, "direcao") === "cima" ? "cima" : "baixo", mes(fd));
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

// Compromissos: recorrência sem fim e parcelamento com início/fim
export const acaoCriarCompromisso = acao(P, async ({ db, ctx }, fd) => {
  const valor = txt(fd, "valor");
  if (!valor) falhar("Informe o valor do compromisso.");
  const inicio = mesDoCampo(txt(fd, "inicio"), "Início");
  if (!inicio) falhar("Informe o mês de início do compromisso.");
  await criarLinha(
    db,
    {
      grupo: txt(fd, "grupo") as GrupoPessoal,
      tipoOrigem: txt(fd, "tipoOrigem"),
      descricao: txt(fd, "descricao"),
      diaVencimento: intOuNull(fd, "diaVencimento"),
      inicio,
      fim: mesDoCampo(txt(fd, "fim"), "Fim"),
      valorPadrao: lerValor(valor, "Valor"),
    },
    ctx,
  );
  return "Compromisso criado.";
});

export const acaoEditarCompromisso = acao(P, async ({ db, ctx }, fd) => {
  const valor = txt(fd, "valor");
  await definirCompromisso(
    db,
    int(fd, "id"),
    {
      valor: valor ? lerValor(valor, "Valor") : null,
      inicio: mesDoCampo(txt(fd, "inicio"), "Início"),
      fim: mesDoCampo(txt(fd, "fim"), "Fim"),
    },
    ctx,
  );
  return "Compromisso atualizado.";
});

export const acaoEncerrarCompromisso = acao(P, async ({ db, ctx }, fd) => {
  await definirCompromisso(db, int(fd, "id"), { valor: null, inicio: null, fim: null }, ctx);
  return "Compromisso encerrado.";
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
