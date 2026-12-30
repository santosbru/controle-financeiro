// Lança no LiveOps os apontamentos pendentes escolhidos.
import type { Apontamento } from "@/generated/prisma/client";
import { type AnoMes, diaDeDb, hoje, mesmoMes } from "@/lib/datas";
import type { Db } from "@/lib/db";
import { falhar } from "@/lib/erros";
import { type Ctx, listarMes, mesFechado } from "@/modulos/apontamentos/servico";
import { abrirLiveops } from "./conexao";
import { ErroExterno, type Fetch } from "./http";
import { CHAMADO_FINALIZADO, type Chamado, type ClienteLiveops, SESSAO_EXPIRADA } from "./liveops";

export const AVISO_NAO_CONFIRMADO = "Envio não confirmado: confira no LiveOps antes de lançar de novo.";

export type ResumoRegistro = { lancados: number; recusados: number; naoEnviados: number; naoConfirmados: number };

/** O relatório traz horas decimais arredondadas: tolera um minuto por lançamento. */
const folga = (lancamentos: number) => Math.max(1, lancamentos);

/** Devolve o motivo para não enviar, ou os dados necessários para o envio. */
async function conferir(db: Db, cliente: ClienteLiveops, a: Apontamento, agora: Date) {
  if (!a.numeroChamado) return "Informe o número do chamado.";
  if (a.fimMin >= 1440) return "Término às 24:00: lance manualmente no LiveOps.";
  const chamado = await cliente.buscarChamado(a.numeroChamado);
  if (!chamado) return `Chamado ${a.numeroChamado} não encontrado no LiveOps.`;
  if (chamado.TicketStatusId === CHAMADO_FINALIZADO) return "O chamado está finalizado no LiveOps.";
  if (!mesmoMes(diaDeDb(a.data), hoje(agora)) && !chamado.EnablePreviousDate) {
    return "O chamado não aceita lançamento em outro mês.";
  }
  if (!(await cliente.estaAlocado(chamado.ProjectId))) return "A conta não está alocada no contrato deste chamado.";
  const antes = await cliente.horasNoDia(a.data, a.numeroChamado);
  const conhecidos = await db.apontamento.aggregate({
    where: { data: a.data, numeroChamado: a.numeroChamado, status: { in: ["LANCADO", "OK"] } },
    _sum: { minutos: true },
  });
  if (antes.minutos > (conhecidos._sum.minutos ?? 0) + folga(antes.lancamentos)) {
    return "Possível duplicidade: o LiveOps já tem horas neste dia e chamado que não constam como lançadas aqui.";
  }
  return { chamado, numeroChamado: a.numeroChamado, minutosAntes: antes.minutos };
}

/**
 * Passa de Pendente para Lançado antes do envio. Só quem consegue a reserva envia: cobre clique duplo e
 * queda no meio do envio, e impede fechar o mês enquanto isso.
 */
async function reservar(db: Db, a: Apontamento, ctx: Ctx): Promise<boolean> {
  return db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SELECT pg_advisory_xact_lock(515151)");
    if (await mesFechado(tx, diaDeDb(a.data))) return false;
    const r = await tx.apontamento.updateMany({
      where: { id: a.id, status: "PENDENTE", updatedAt: a.updatedAt },
      data: { status: "LANCADO", motivoErro: null, avisoIntegracao: AVISO_NAO_CONFIRMADO, updatedBy: ctx.usuarioId },
    });
    return r.count === 1;
  });
}

async function enviar(
  db: Db,
  cliente: ClienteLiveops,
  a: Apontamento,
  dados: { chamado: Chamado; numeroChamado: string; minutosAntes: number },
  ctx: Ctx,
): Promise<keyof ResumoRegistro> {
  // Só altera o que ainda está como a reserva deixou, para não desfazer uma mudança manual.
  const reservado = { id: a.id, status: "LANCADO", avisoIntegracao: AVISO_NAO_CONFIRMADO } as const;
  try {
    await cliente.lancar(dados.chamado, a);
    const depois = await cliente.horasNoDia(a.data, dados.numeroChamado).catch((e) => {
      if (e instanceof ErroExterno) return null;
      throw e;
    });
    if (!depois || depois.minutos - dados.minutosAntes < a.minutos - folga(depois.lancamentos)) return "naoConfirmados";
    await db.apontamento.updateMany({ where: reservado, data: { avisoIntegracao: null, lancadoEm: new Date() } });
    return "lancados";
  } catch (e) {
    if (!(e instanceof ErroExterno)) throw e;
    if (e.tipo === "sessao") {
      // Recusado por falta de sessão: nada foi lançado, então a reserva é desfeita.
      await db.apontamento.updateMany({
        where: reservado,
        data: { status: "PENDENTE", avisoIntegracao: `Não enviado: ${e.message}`, updatedBy: ctx.usuarioId },
      });
      return "naoEnviados";
    }
    if (e.tipo !== "recusado") return "naoConfirmados";
    await db.apontamento.updateMany({
      where: reservado,
      data: { status: "COM_ERRO", motivoErro: e.message, avisoIntegracao: null, updatedBy: ctx.usuarioId },
    });
    return "recusados";
  }
}

export async function registrarNoLiveops(db: Db, m: AnoMes, ids: number[], ctx: Ctx, buscar?: Fetch): Promise<ResumoRegistro> {
  if (await mesFechado(db, m)) falhar("Este mês está fechado: os apontamentos dele são somente leitura.");
  const escolhidos = (await listarMes(db, m)).filter((a) => a.status === "PENDENTE" && ids.includes(a.id));
  if (!escolhidos.length) falhar("Selecione ao menos um apontamento pendente deste mês.");
  const { cliente, usuarioId, recursoId, esquecerSessao } = await abrirLiveops(db, ctx, buscar);
  if (!usuarioId) falhar("Informe o id do usuário no LiveOps em Configurações.");
  if (!recursoId) falhar("Informe o id do recurso técnico no LiveOps em Configurações.");

  const resumo: ResumoRegistro = { lancados: 0, recusados: 0, naoEnviados: 0, naoConfirmados: 0 };
  /** Motivo que vale para todos os itens seguintes: LiveOps fora do ar ou sessão expirada. */
  let interrompido: string | null = null;
  // Um por vez: a conferência de duplicidade de um item depende do resultado do anterior.
  for (const a of escolhidos) {
    let conferido: Awaited<ReturnType<typeof conferir>>;
    try {
      conferido = interrompido ?? (await conferir(db, cliente, a, ctx.agora));
    } catch (e) {
      if (!(e instanceof ErroExterno)) throw e;
      if (e.tipo === "inacessivel") interrompido = e.message;
      conferido = e.message;
    }
    if (typeof conferido === "string") {
      await db.apontamento.updateMany({
        where: { id: a.id, status: "PENDENTE", updatedAt: a.updatedAt },
        data: { avisoIntegracao: `Não enviado: ${conferido}` },
      });
      resumo.naoEnviados++;
    } else if (await reservar(db, a, ctx)) {
      resumo[await enviar(db, cliente, a, conferido, ctx)]++;
    } else {
      resumo.naoEnviados++;
    }
    if (cliente.sessaoFoiRecusada()) interrompido = SESSAO_EXPIRADA;
  }
  if (cliente.sessaoFoiRecusada()) await esquecerSessao();
  return resumo;
}

export function descreverResumo(r: ResumoRegistro): string {
  const partes = [
    `${r.lancados} lançado(s)`,
    r.recusados && `${r.recusados} recusado(s) pelo LiveOps`,
    r.naoEnviados && `${r.naoEnviados} não enviado(s)`,
    r.naoConfirmados && `${r.naoConfirmados} sem confirmação`,
  ].filter(Boolean);
  const detalhe = r.recusados || r.naoEnviados || r.naoConfirmados ? " Veja o motivo em cada linha." : "";
  return `LiveOps: ${partes.join(", ")}.${detalhe}`;
}
