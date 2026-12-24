import type { Fetch } from "@/modulos/integracao/http";

export const EMAIL = "pessoa@exemplo.com";
export const SENHA = "senha-do-liveops";
const URL_BASE = "https://liveops-api.exemplo.com";

type Entrada = { chamado: string; dia: string; horas: number; json: Record<string, unknown> };
type Resposta = { status?: number; corpo?: unknown };

/** LiveOps em memória, com as mesmas rotas usadas pelo cliente. */
export function criarLiveopsFalso() {
  const estado = {
    chamados: { "12345": { TicketStatusId: 2, EnablePreviousDate: true } } as Record<
      string,
      { TicketStatusId: number; EnablePreviousDate: boolean }
    >,
    alocado: true,
    entradas: [] as Entrada[],
    chamadas: [] as { rota: string; init: RequestInit }[],
    /** Interfere em uma rota: devolve resposta, lança erro, ou não devolve nada para seguir o normal. */
    interferir: null as null | ((rota: string) => Resposta | void | Promise<Resposta | void>),
    relatorioVazio: false,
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
      if (p.get("username") !== EMAIL || p.get("password") !== SENHA) return responder({ status: 400, corpo: { error: "invalid_grant" } });
      return responder({ corpo: { access_token: "token-secreto", userName: EMAIL } });
    }
    if ((init.headers as Record<string, string>).Authorization !== "Bearer token-secreto") return responder({ status: 401 });
    if (rota.endsWith("/ticket/listwithcount")) {
      const n = JSON.parse(String(init.body)).TicketExternalIds;
      return responder({ corpo: { TicketGrid: estado.chamados[n] ? [{ TicketId: Number(n) + 1, TicketExternalId: n }] : [] } });
    }
    if (rota.includes("/resourceAllocation/")) return responder({ corpo: estado.alocado ? { Id: 1 } : null });
    if (rota.endsWith("/report/ticketEntryHours")) {
      return responder({
        corpo: estado.relatorioVazio
          ? []
          : estado.entradas.map((e) => ({
              TicketEntryDateAllocation: `${e.dia}T00:00:00`,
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
      estado.entradas.push({ chamado: String(Number(lancamento[1]) - 1), dia: json.entryDateAllocate.slice(0, 10), horas, json });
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
