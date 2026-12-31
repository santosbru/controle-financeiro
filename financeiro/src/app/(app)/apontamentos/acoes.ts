"use server";

import { acao, int, txt } from "@/lib/acao";
import { lerData } from "@/lib/datas";
import { formatarBRL } from "@/lib/dinheiro";
import type { StatusApontamento } from "@/generated/prisma/enums";
import {
  cancelarFechamento,
  criarApontamento,
  editarApontamento,
  excluirApontamento,
  fecharMes,
  mudarStatus,
} from "@/modulos/apontamentos/servico";
import { descreverResumo, registrarNoLiveops } from "@/modulos/integracao/registrar";
import { descreverVerificacao, verificarNoPortal } from "@/modulos/integracao/verificar";

const dados = (fd: FormData) => ({
  numeroChamado: txt(fd, "numeroChamado"),
  data: lerData(txt(fd, "data")),
  inicio: txt(fd, "inicio"),
  fim: txt(fd, "fim"),
  descricao: txt(fd, "descricao"),
});

export const acaoCriar = acao("apontamentos", async ({ db, ctx }, fd) => {
  await criarApontamento(db, dados(fd), ctx);
  return "Apontamento registrado.";
});

export const acaoEditar = acao("apontamentos", async ({ db, ctx }, fd) => {
  await editarApontamento(db, int(fd, "id"), dados(fd), ctx);
  return "Apontamento atualizado.";
});

export const acaoExcluir = acao("apontamentos", async ({ db }, fd) => {
  await excluirApontamento(db, int(fd, "id"));
});

export const acaoStatus = acao("apontamentos", async ({ db, ctx }, fd) => {
  await mudarStatus(db, int(fd, "id"), txt(fd, "status") as StatusApontamento, txt(fd, "motivoErro") || null, ctx);
});

/** Só administrador: os lançamentos saem em nome da conta única configurada. */
export const acaoRegistrarLiveops = acao("admin", async ({ db, ctx }, fd) => {
  const ids = fd.getAll("ids").map(Number);
  return descreverResumo(await registrarNoLiveops(db, { ano: int(fd, "ano"), mes: int(fd, "mes") }, ids, ctx));
});

/** Só administrador: a consulta usa a conta única configurada. */
export const acaoVerificarPortal = acao("admin", async ({ db, ctx }, fd) =>
  descreverVerificacao(await verificarNoPortal(db, { ano: int(fd, "ano"), mes: int(fd, "mes") }, ctx)),
);

export const acaoFechar = acao("apontamentos", async ({ db, ctx }, fd) => {
  const f = await fecharMes(db, { ano: int(fd, "ano"), mes: int(fd, "mes") }, ctx);
  return `Mês fechado. Faturamento de ${formatarBRL(f.valor)} criado em Finanças PJ.`;
});

export const acaoCancelarFechamento = acao("apontamentos", async ({ db }, fd) => {
  await cancelarFechamento(db, { ano: int(fd, "ano"), mes: int(fd, "mes") });
  return "Fechamento cancelado. Os apontamentos do mês voltaram a ser editáveis.";
});
