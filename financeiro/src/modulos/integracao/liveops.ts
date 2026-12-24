// Cliente da API do LiveOps (não oficial). Só conversa com a API: sem banco e sem regra de negócio.
import { z } from "zod";
import { dataIso } from "@/lib/datas";
import { formatarHora } from "@/lib/horas";
import { ErroExterno, type Fetch, lerEndereco } from "./http";

const HORA_NORMAL = 0;
const PERFIL_ABAP = 2;
const MODO_ALOCAR_HORAS = 2;
export const CHAMADO_FINALIZADO = 8;

const idOpcional = z.number().nullish();
const esquemaLogin = z.object({ access_token: z.string().min(1), userName: z.string() });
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

export type ClienteLiveops = ReturnType<typeof criarLiveops>;

export function criarLiveops(o: OpcoesLiveops) {
  const base = lerEndereco(o.url, "LIVEOPS_API_URL");
  const orbit = `${base}/v2/orbit`;
  const buscar = o.fetch ?? fetch;
  let token: string | null = null;

  const limpar = (t: string) => {
    let s = t.replaceAll(o.senha, "***");
    if (token) s = s.replaceAll(token, "***");
    return s.replace(/\s+/g, " ").trim().slice(0, 300);
  };

  async function pedir<T>(esquema: z.ZodType<T>, metodo: string, url: string, corpo?: BodyInit, tipo?: string): Promise<T> {
    let status: number;
    let texto: string;
    try {
      const r = await buscar(url, {
        method: metodo,
        body: corpo,
        headers: {
          "User-Agent": "financeiro/1.0",
          ...(tipo ? { "Content-Type": tipo } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(o.tempoMs ?? 30_000),
      });
      status = r.status;
      texto = await r.text();
    } catch {
      throw new ErroExterno("inacessivel", "O LiveOps não respondeu. Verifique a internet do servidor e tente de novo.");
    }
    if (status >= 500 || status === 408) {
      throw new ErroExterno("inacessivel", `O LiveOps está indisponível (${status}).`);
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

  const json = <T>(esquema: z.ZodType<T>, url: string, corpo: unknown) =>
    pedir(esquema, "POST", url, JSON.stringify(corpo), "application/json");

  return {
    async entrar(): Promise<void> {
      const corpo = new URLSearchParams({
        grant_type: "password",
        username: o.email,
        password: o.senha,
        language: "br",
        loginType: "2",
      });
      try {
        const r = await pedir(esquemaLogin, "POST", `${base}/v2/auth`, corpo.toString(), "application/x-www-form-urlencoded");
        if (r.userName.toLowerCase() !== o.email.toLowerCase()) {
          throw new ErroExterno("login", "O LiveOps entrou com um usuário diferente do configurado.");
        }
        token = r.access_token;
      } catch (e) {
        if (e instanceof ErroExterno && e.tipo === "recusado") {
          throw new ErroExterno("login", "O LiveOps recusou o login. Confira o e-mail e a senha em Configurações.");
        }
        throw e;
      }
    },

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

    async horasNoDia(data: Date, numeroChamado: string): Promise<HorasNoDia> {
      const linhas = await json(esquemaRelatorio, `${orbit}/report/ticketEntryHours`, {
        StartDate: dataRelatorio(data),
        EndDate: dataRelatorio(new Date(data.getTime() + 24 * 60 * 60 * 1000)),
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
