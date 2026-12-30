// Cliente da API do LiveOps (não oficial). Só conversa com a API: sem banco e sem regra de negócio.
import { z } from "zod";
import { dataIso } from "@/lib/datas";
import { formatarHora } from "@/lib/horas";
import { enviarHttp, ErroExterno, type Fetch, lerEndereco, PRAZO_ESGOTADO, type ResultadoLogin } from "./http";

const HORA_NORMAL = 0;
const PERFIL_ABAP = 2;
const MODO_ALOCAR_HORAS = 2;
export const CHAMADO_FINALIZADO = 8;
/** O que a tela envia no período da mensagem (StartDate e EndDate) quando ele fica em branco. */
const SEM_DATA = "Wed Dec 31 1969";

const idOpcional = z.number().nullish();
const esquemaLogin = z.object({
  access_token: z.string().min(1),
  userName: z.string(),
  /** Segundos até o token expirar. */
  expires_in: z.number().positive().nullish().catch(null),
});
const esquemaErroLogin = z.object({ error: z.string(), error_description: z.string().nullish() });
const esquemaGrade = z.object({
  TicketGrid: z.array(z.object({ TicketId: z.number(), TicketExternalId: z.union([z.string(), z.number()]) })).nullish(),
});
const esquemaChamado = z.object({
  TicketId: z.number(),
  TicketStatusId: z.number(),
  ProjectId: z.number(),
  AreaId: idOpcional,
  SegmentId: idOpcional,
  ProblemTypeId: idOpcional,
  TicketPriorityId: idOpcional,
  TicketSlaId: idOpcional,
  EnablePreviousDate: z.boolean().nullish(),
});
const esquemaRelatorio = z
  .array(
    z.object({
      TicketEntryDateAllocation: z.string(),
      ExternalTicketId: z.union([z.string(), z.number()]),
      SpentHour: z.number(),
    }),
  )
  .nullable();

export type Chamado = z.infer<typeof esquemaChamado>;
export type Lancamento = { data: Date; inicioMin: number; fimMin: number; descricao: string };
export type HorasNoDia = { minutos: number; lancamentos: number };

export type OpcoesLiveops = {
  url: string | undefined;
  email: string;
  senha: string;
  usuarioId: number | null;
  recursoId: number | null;
  /** Token de uma sessão já aberta. */
  token?: string;
  fetch?: Fetch;
  tempoMs?: number;
};

const DIAS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MESES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Formato que o relatório espera: "Tue Mar 10 2026". */
function dataRelatorio(d: Date): string {
  const dia = String(d.getUTCDate()).padStart(2, "0");
  return `${DIAS[d.getUTCDay()]} ${MESES[d.getUTCMonth()]} ${dia} ${d.getUTCFullYear()}`;
}

/** O LiveOps recebe a hora local escrita como se fosse UTC. */
function instante(data: Date, minutos = 0): string {
  return `${dataIso(data)}T${formatarHora(minutos)}:00.000Z`;
}

function escaparHtml(t: string): string {
  const mapa: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;" };
  return t.replace(/[&<>"']/g, (c) => mapa[c]);
}

export const SESSAO_EXPIRADA = "A conexão com o LiveOps expirou. Conecte de novo em Configurações.";

/** Nomes de erro do login (ex.: ERROR.MFA_BLOCKED, invalid_grant); qualquer outro texto não é mostrado. */
const NOME_ERRO = /^(ERROR\.[A-Z0-9_.]{1,60}|[a-z]{1,30}(_[a-z]{1,30}){1,4})$/;

export type ClienteLiveops = ReturnType<typeof criarLiveops>;

export function criarLiveops(o: OpcoesLiveops) {
  const base = lerEndereco(o.url, "LIVEOPS_API_URL");
  const orbit = `${base}/v2/orbit`;
  const token = o.token ?? null;
  let sessaoRecusada = false;

  const limpar = (t: string) => {
    let s = t.replaceAll(o.senha, "***");
    if (token) s = s.replaceAll(token, "***");
    return s.replace(/\s+/g, " ").trim().slice(0, 300);
  };

  const enviar = (metodo: string, url: string, corpo?: BodyInit, tipo?: string) =>
    enviarHttp("O LiveOps", o, metodo, url, {
      corpo,
      cabecalhos: { ...(tipo ? { "Content-Type": tipo } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });

  function ler<T>(esquema: z.ZodType<T>, texto: string): T {
    let dados: unknown;
    try {
      dados = texto.trim() ? JSON.parse(texto) : null;
    } catch {
      throw new ErroExterno("resposta", "O LiveOps devolveu uma resposta inesperada.");
    }
    const lido = esquema.safeParse(dados);
    if (!lido.success) throw new ErroExterno("resposta", "O LiveOps devolveu uma resposta inesperada.");
    return lido.data;
  }

  async function pedir<T>(esquema: z.ZodType<T>, metodo: string, url: string, corpo?: BodyInit, tipo?: string): Promise<T> {
    const { status, texto } = await enviar(metodo, url, corpo, tipo);
    if (status === 401) {
      sessaoRecusada = true;
      throw new ErroExterno("sessao", SESSAO_EXPIRADA);
    }
    if (status >= 400) {
      let mensagem = "";
      try {
        const j = JSON.parse(texto);
        if (typeof j?.ExceptionMessage === "string") mensagem = j.ExceptionMessage;
        else if (typeof j?.Message === "string") mensagem = j.Message;
      } catch {
        // Resposta que não é JSON (ex.: página de bloqueio): fica só o código.
      }
      throw new ErroExterno("recusado", `O LiveOps recusou (${status})${mensagem ? `: ${limpar(mensagem)}` : "."}`);
    }
    return ler(esquema, texto);
  }

  /** As duas etapas usam a mesma rota. Da resposta, só o nome do erro pode aparecer nas mensagens. */
  async function autenticar(senha: string, segundaEtapa?: { codigo: string; mfaSession: string }): Promise<ResultadoLogin> {
    const corpo = new URLSearchParams({
      grant_type: "password",
      username: o.email,
      password: senha,
      language: "br",
      loginType: "2",
      ...(segundaEtapa ? { mfa_code: segundaEtapa.codigo, mfa_session: segundaEtapa.mfaSession } : {}),
    });
    const { status, texto } = await enviar("POST", `${base}/v2/auth`, corpo.toString(), "application/x-www-form-urlencoded");
    if (status < 400) {
      const r = ler(esquemaLogin, texto);
      if (r.userName.toLowerCase() !== o.email.toLowerCase()) {
        throw new ErroExterno("login", "O LiveOps entrou com um usuário diferente do configurado.");
      }
      return { tipo: "ativa", token: r.access_token, duracaoSeg: r.expires_in ?? null };
    }
    let erro: z.infer<typeof esquemaErroLogin> | undefined;
    try {
      erro = esquemaErroLogin.safeParse(JSON.parse(texto)).data;
    } catch {
      // Não veio da API: é uma página do servidor ou da proteção antirrobô à frente dela.
      throw new ErroExterno(
        "inacessivel",
        `O acesso ao LiveOps foi barrado antes de conferir a senha (${status}). Tente de novo mais tarde.`,
      );
    }
    // O LiveOps pode trocar a sessão do código a cada tentativa.
    const mfaSession = erro?.error_description || segundaEtapa?.mfaSession;
    switch (erro?.error) {
      case "ERROR.MFA_REQUIRED":
        if (!mfaSession) throw new ErroExterno("resposta", "O LiveOps devolveu uma resposta inesperada.");
        return { tipo: "codigo", mfaSession };
      case "ERROR.MFA_INVALID_CODE":
        if (mfaSession) return { tipo: "codigo", mfaSession, motivo: "Código incorreto ou vencido. Tente de novo ou peça outro código." };
        break;
      case "ERROR.MFA_UNAVAILABLE":
        if (segundaEtapa && mfaSession) {
          return { tipo: "codigo", mfaSession, motivo: "O LiveOps não conseguiu validar o código agora. Tente de novo." };
        }
        throw new ErroExterno("inacessivel", "O LiveOps não conseguiu enviar o código agora. Tente de novo mais tarde.");
      case "ERROR.MFA_SESSION_EXPIRED":
        throw new ErroExterno("prazo", PRAZO_ESGOTADO);
      case "ERROR.LOGIN.BLOCKED":
      case "ERROR.MFA_BLOCKED":
        throw new ErroExterno("bloqueado", "O LiveOps bloqueou o acesso temporariamente. Aguarde alguns minutos antes de conectar de novo.");
    }
    const nome = erro && NOME_ERRO.test(erro.error) ? limpar(erro.error) : "sem detalhe";
    throw new ErroExterno("login", `O LiveOps recusou o login (${status}, ${nome}). Confira o e-mail e a senha em Configurações.`);
  }

  const json = <T>(esquema: z.ZodType<T>, url: string, corpo: unknown) =>
    pedir(esquema, "POST", url, JSON.stringify(corpo), "application/json");

  return {
    /** Primeira etapa do login; repetir pede um novo código. */
    entrar: () => autenticar(o.senha),

    /** Segunda etapa: a senha já foi conferida e vai vazia, como na tela do LiveOps. */
    confirmar: (codigo: string, mfaSession: string) => autenticar("", { codigo, mfaSession }),

    /** Alguma chamada foi recusada por falta de sessão. */
    sessaoFoiRecusada: () => sessaoRecusada,

    async buscarChamado(numero: string): Promise<Chamado | null> {
      const g = await json(esquemaGrade.nullable(), `${orbit}/ticket/listwithcount`, {
        TicketExternalIds: numero,
        Pager: { PageSize: 5, PageNumber: 1, SortByField: "updateDate", SortDirection: "desc" },
      });
      const achado = g?.TicketGrid?.find((t) => String(t.TicketExternalId) === numero);
      return achado ? pedir(esquemaChamado, "GET", `${orbit}/ticket/${achado.TicketId}`) : null;
    },

    /** A API devolve null quando a conta não está alocada no contrato. */
    async estaAlocado(projectId: number): Promise<boolean> {
      const url = `${orbit}/resourceAllocation/technicalResource/${o.usuarioId}/project/${projectId}`;
      return (await pedir(z.unknown(), "GET", url)) !== null;
    },

    /** Horas já lançadas para um dia trabalhado, não importa quando a mensagem foi escrita. */
    async horasNoDia(data: Date, numeroChamado: string): Promise<HorasNoDia> {
      const linhas = await json(esquemaRelatorio, `${orbit}/report/ticketEntryHours`, {
        StartDate: SEM_DATA,
        EndDate: SEM_DATA,
        StartDateAloc: dataRelatorio(data),
        EndDateAloc: dataRelatorio(new Date(data.getTime() + 24 * 60 * 60 * 1000)),
        ShowZeroEntry: false,
        TechnicalResourceId: o.recursoId,
      });
      const doDia = (linhas ?? []).filter(
        (l) => l.TicketEntryDateAllocation.slice(0, 10) === dataIso(data) && String(l.ExternalTicketId) === numeroChamado,
      );
      return { minutos: doDia.reduce((s, l) => s + l.SpentHour * 60, 0), lancamentos: doDia.length };
    },

    /** Sempre privado, hora normal e perfil Abap. */
    async lancar(c: Chamado, l: Lancamento): Promise<void> {
      const corpo = new FormData();
      corpo.set(
        "newTicketEntryJson",
        JSON.stringify({
          ticketId: c.TicketId,
          technicalResourceId: o.recursoId,
          ticketStatusId: c.TicketStatusId,
          areaId: c.AreaId ?? 0,
          segmentId: c.SegmentId ?? 0,
          problemTypeId: c.ProblemTypeId ?? 0,
          projectId: c.ProjectId,
          ticketPriorityId: c.TicketPriorityId ?? null,
          ticketSlaId: c.TicketSlaId ?? null,
          ticketEntryDescription: escaparHtml(l.descricao),
          isPrivate: true,
          ticketEntryHourMode: MODO_ALOCAR_HORAS,
          entryDateAllocate: instante(l.data),
          ticketEntryHour: {
            hourAllocationDay: instante(l.data),
            hourType: HORA_NORMAL,
            hourProfile: PERFIL_ABAP,
            morningStartHour: instante(l.data, l.inicioMin),
            morningEndHour: instante(l.data, l.fimMin),
            afternoonStartHour: null,
            afternoonEndHour: null,
            aditionalStartHour: null,
            aditionalEndHour: null,
          },
        }),
      );
      await pedir(z.unknown(), "POST", `${orbit}/ticket/${c.TicketId}/entry`, corpo);
    },
  };
}
