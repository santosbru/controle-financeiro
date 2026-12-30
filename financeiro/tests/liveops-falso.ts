import type { Fetch } from "@/modulos/integracao/http";

export const EMAIL = "pessoa@exemplo.com";
export const SENHA = "senha-do-liveops";
export const CODIGO = "123456";
const URL_BASE = "https://liveops-api.exemplo.com";

/** `dia`: dia trabalhado; `criada`: dia em que a mensagem foi escrita. */
type Entrada = { chamado: string; dia: string; criada: string; horas: number; json: Record<string, unknown> };
type Resposta = { status?: number; corpo?: unknown };

/** LiveOps em memória, com as mesmas rotas usadas pelo cliente. */
export function criarLiveopsFalso() {
  const estado = {
    chamados: { "12345": { TicketStatusId: 2, EnablePreviousDate: true } } as Record<
      string,
      { TicketStatusId: number; EnablePreviousDate: boolean }
    >,
    alocado: true,
    /** Dia de hoje para o LiveOps: é a data das mensagens novas. */
    hoje: "2027-03-25",
    entradas: [] as Entrada[],
    chamadas: [] as { rota: string; init: RequestInit }[],
    /** Interfere em uma rota: devolve resposta, lança erro, ou não devolve nada para seguir o normal. */
    interferir: null as null | ((rota: string) => Resposta | void | Promise<Resposta | void>),
    relatorioVazio: false,
    /** Exige o código por e-mail no login. */
    exigeCodigo: false,
    codigosEnviados: 0,
    token: "token-secreto",
    /** Passa a responder 401 às chamadas com token. */
    sessaoExpirada: false,
  };
  const responder = ({ status = 200, corpo = null }: Resposta) =>
    new Response(typeof corpo === "string" ? corpo : JSON.stringify(corpo), { status });

  const buscar = (async (entrada: string, init: RequestInit) => {
    const rota = entrada.replace(URL_BASE, "");
    estado.chamadas.push({ rota, init });
    const desvio = await estado.interferir?.(rota);
    if (desvio) return responder(desvio);
    if (rota === "/v2/auth") {
      const p = new URLSearchParams(String(init.body));
      const erro = (error: string, error_description?: string) => responder({ status: 400, corpo: { error, error_description } });
      const entrou = () => responder({ corpo: { access_token: estado.token, userName: EMAIL } });
      if (p.get("username") !== EMAIL) return erro("invalid_grant");
      if (p.has("mfa_code")) {
        if (p.get("password") !== "" || p.get("mfa_session") !== `mfa-secreta-${estado.codigosEnviados}`) return erro("ERROR.MFA_SESSION_EXPIRED");
        return p.get("mfa_code") === CODIGO ? entrou() : erro("ERROR.MFA_INVALID_CODE", `mfa-secreta-${++estado.codigosEnviados}`);
      }
      if (p.get("password") !== SENHA) return erro("invalid_grant");
      return estado.exigeCodigo ? erro("ERROR.MFA_REQUIRED", `mfa-secreta-${++estado.codigosEnviados}`) : entrou();
    }
    if (estado.sessaoExpirada || (init.headers as Record<string, string>).Authorization !== `Bearer ${estado.token}`) return responder({ status: 401 });
    if (rota.endsWith("/ticket/listwithcount")) {
      const n = JSON.parse(String(init.body)).TicketExternalIds;
      return responder({ corpo: { TicketGrid: estado.chamados[n] ? [{ TicketId: Number(n) + 1, TicketExternalId: n }] : [] } });
    }
    if (rota.includes("/resourceAllocation/")) return responder({ corpo: estado.alocado ? { Id: 1 } : null });
    if (rota.endsWith("/report/ticketEntryHours")) {
      // Como o real: StartDate/EndDate filtram a data da mensagem; StartDateAloc/EndDateAloc, o dia trabalhado.
      const p = JSON.parse(String(init.body));
      const iso = (t: string) => new Date(`${t} UTC`).toISOString().slice(0, 10);
      const dentro = (dia: string, de?: string, ate?: string) =>
        !de || !ate || de === "Wed Dec 31 1969" || (dia >= iso(de) && dia <= iso(ate));
      const noPeriodo = estado.entradas.filter(
        (e) => dentro(e.criada, p.StartDate, p.EndDate) && dentro(e.dia, p.StartDateAloc, p.EndDateAloc),
      );
      return responder({
        corpo: estado.relatorioVazio
          ? []
          : noPeriodo.map((e) => ({
              TicketEntryDateAllocation: `${e.dia}T00:00:00-03:00`,
              ExternalTicketId: e.chamado,
              SpentHour: Math.round(e.horas * 100) / 100,
              HourType: "HN",
            })),
      });
    }
    const lancamento = /\/ticket\/(\d+)\/entry$/.exec(rota);
    if (lancamento) {
      const json = JSON.parse(String((init.body as FormData).get("newTicketEntryJson")));
      const h = json.ticketEntryHour;
      const horas = (Date.parse(h.morningEndHour) - Date.parse(h.morningStartHour)) / 3_600_000;
      estado.entradas.push({ chamado: String(Number(lancamento[1]) - 1), dia: json.entryDateAllocate.slice(0, 10), criada: estado.hoje, horas, json });
      return responder({ corpo: {} });
    }
    const detalhe = /\/ticket\/(\d+)$/.exec(rota);
    if (detalhe) {
      const numero = String(Number(detalhe[1]) - 1);
      return responder({ corpo: { TicketId: Number(detalhe[1]), ProjectId: 77, AreaId: 5, ...estado.chamados[numero] } });
    }
    return responder({ status: 404 });
  }) as unknown as Fetch;

  return { estado, buscar, url: URL_BASE };
}
