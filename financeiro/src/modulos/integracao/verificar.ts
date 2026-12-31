// Confere no portal Orbit a aprovação dos apontamentos lançados.
import type { Apontamento, Prisma } from "@/generated/prisma/client";
import { type AnoMes, dataIso } from "@/lib/datas";
import type { Db } from "@/lib/db";
import { falhar } from "@/lib/erros";
import { type Ctx, listarMes, mesFechado } from "@/modulos/apontamentos/servico";
import { abrirPortal } from "./conexao";
import { ErroExterno, type Fetch } from "./http";
import type { LancamentoPortal } from "./portal";
import { AVISO_NAO_CONFIRMADO } from "./registrar";

type Contagem = {
  aprovados: number;
  aguardando: number;
  comErro: number;
  /** Continuam Lançado, com aviso na linha. */
  semCorrespondencia: number;
  /** Mudaram na aplicação durante a consulta: ficam como estão. */
  alterados: number;
  naoVerificados: number;
};
export type ResumoVerificacao = Contagem & { falha: string | null };

const AGUARDANDO = new Set(["WAITING_APPROVAL", "PROCESSING"]);
const ERROS: Record<string, string> = {
  ERROR_BUDGET_HOUR: "erro no orçamento de horas",
  ERROR_COST_VALUE: "erro no valor de custo",
  ERROR_IN_APPROVAL: "erro na aprovação",
};

type Resultado = { tipo: keyof Contagem; data: Prisma.ApontamentoUpdateManyMutationInput };

const comAviso = (avisoIntegracao: string): Resultado => ({ tipo: "semCorrespondencia", data: { avisoIntegracao } });
const comErro = (motivoErro: string): Resultado => ({
  tipo: "comErro",
  data: { status: "COM_ERRO", motivoErro, avisoIntegracao: null },
});

/** Só um status de aprovação conhecido vira OK; na dúvida, continua Lançado com aviso. */
function avaliar(a: Apontamento, doDia: LancamentoPortal[]): Resultado {
  const iguais = doDia.filter((l) => l.inicioMin === a.inicioMin && l.fimMin === a.fimMin);
  if (iguais.length === 0) {
    // O aviso de envio incerto é mais importante, e um registro em andamento depende dele.
    if (a.avisoIntegracao === AVISO_NAO_CONFIRMADO) return comAviso(AVISO_NAO_CONFIRMADO);
    return comAviso("Não encontrado no portal com esta data e horário.");
  }
  if (iguais.length > 1) return comAviso("O portal tem mais de um lançamento com esta data e horário: confira manualmente.");
  const [l] = iguais;
  if (l.numeroChamado && a.numeroChamado && l.numeroChamado !== a.numeroChamado) {
    return comAviso(`No portal, este horário está no chamado ${l.numeroChamado}: confira manualmente.`);
  }
  const status = l.status ?? "";
  if (status === "APPROVED") return { tipo: "aprovados", data: { status: "OK", motivoErro: null, avisoIntegracao: null } };
  if (AGUARDANDO.has(status)) return { tipo: "aguardando", data: { avisoIntegracao: null } };
  if (status === "DISAPPROVED") return comErro(`Reprovado no portal${l.motivo ? `: ${l.motivo}` : ", sem motivo informado."}`);
  const nome = /^[A-Z_]{1,40}$/.test(status) ? status : "não informado";
  if (nome.startsWith("ERROR_")) return comErro(`Portal: ${ERROS[nome] ?? nome}${l.motivo ? ` (${l.motivo})` : ""}`);
  return comAviso(`Status desconhecido no portal (${nome}): confira manualmente.`);
}

export async function verificarNoPortal(db: Db, m: AnoMes, ctx: Ctx, buscar?: Fetch): Promise<ResumoVerificacao> {
  if (await mesFechado(db, m)) falhar("Este mês está fechado: os apontamentos dele são somente leitura.");
  const porDia = new Map<string, Apontamento[]>();
  for (const a of await listarMes(db, m)) {
    if (a.status !== "LANCADO") continue;
    const dia = dataIso(a.data);
    porDia.set(dia, [...(porDia.get(dia) ?? []), a]);
  }
  if (!porDia.size) falhar("Não há apontamentos Lançado neste mês para verificar.");
  const { cliente, esquecerSessao } = await abrirPortal(db, ctx, buscar);

  const resumo: ResumoVerificacao = {
    aprovados: 0, aguardando: 0, comErro: 0, semCorrespondencia: 0, alterados: 0, naoVerificados: 0, falha: null,
  };
  let falha: ErroExterno | null = null;
  let consultados = 0;
  for (const itens of porDia.values()) {
    // Sem sessão ou sem portal, os dias seguintes falhariam igual; as outras falhas valem só para o dia.
    if (falha?.tipo === "sessao" || falha?.tipo === "inacessivel") {
      resumo.naoVerificados += itens.length;
      continue;
    }
    let doDia: LancamentoPortal[];
    try {
      doDia = await cliente.lancamentosDoDia(itens[0].data);
    } catch (e) {
      if (!(e instanceof ErroExterno)) throw e;
      falha = e;
      resumo.naoVerificados += itens.length;
      continue;
    }
    consultados++;
    for (const a of itens) {
      const { tipo, data } = avaliar(a, doDia);
      // Não sobrescreve o que mudou durante a consulta. Enquanto for Lançado, o mês não pode ser fechado.
      const r = await db.apontamento.updateMany({
        where: { id: a.id, status: "LANCADO", updatedAt: a.updatedAt },
        data: { ...data, ...(data.status ? { updatedBy: ctx.usuarioId } : {}) },
      });
      resumo[r.count === 1 ? tipo : "alterados"]++;
    }
  }
  if (falha?.tipo === "sessao") await esquecerSessao();
  if (falha && !consultados) throw falha;
  return { ...resumo, falha: falha?.message ?? null };
}

export function descreverVerificacao(r: ResumoVerificacao): string {
  const partes = [
    `${r.aprovados} aprovado(s)`,
    r.aguardando && `${r.aguardando} aguardando aprovação`,
    r.comErro && `${r.comErro} reprovado(s) ou com erro`,
    r.semCorrespondencia && `${r.semCorrespondencia} para conferir`,
    r.alterados && `${r.alterados} alterado(s) durante a consulta`,
    r.naoVerificados && `${r.naoVerificados} não verificado(s)`,
  ].filter(Boolean);
  const detalhe = r.comErro || r.semCorrespondencia ? " Veja o motivo em cada linha." : "";
  return `Portal: ${partes.join(", ")}.${detalhe}${r.falha ? ` ${r.falha}` : ""}`;
}
