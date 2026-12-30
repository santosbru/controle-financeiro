import { createDecipheriv, createHash } from "node:crypto";
import type { Fetch } from "@/modulos/integracao/http";
import { CODIGO, EMAIL } from "./liveops-falso";

export const SENHA_ORBIT = "senha-orbit";
const URL_BASE = "https://portal-api.exemplo.com";

/** Lê a senha como a API do portal: formato do CryptoJS/OpenSSL com a frase pública da tela. */
export function lerCPassword(texto: string): string {
  const b = Buffer.from(texto, "base64");
  if (b.subarray(0, 8).toString() !== "Salted__") return "";
  const md5 = (...partes: Buffer[]) => createHash("md5").update(Buffer.concat(partes)).digest();
  const base = Buffer.concat([Buffer.from("orbitseidorprod"), b.subarray(8, 16)]);
  const d1 = md5(base);
  const d2 = md5(d1, base);
  const d = createDecipheriv("aes-256-cbc", Buffer.concat([d1, d2]), md5(d2, base));
  return Buffer.concat([d.update(b.subarray(16)), d.final()]).toString("utf8");
}

/** Lançamento como o portal devolve em release-by-day (exemplo anonimizado, só com os campos relevantes). */
export function lancamentoPortal(dia: string, inicio: string, fim: string, extra: Record<string, unknown> = {}) {
  return {
    release_date: dia,
    start_at: `${inicio}:00`,
    end_at: `${fim}:00`,
    time_sheet_origin: "LiveOps",
    hour_type: "NORMAL",
    status: "WAITING_APPROVAL",
    time_sheet_approval: null as unknown,
    time_sheet_errors: null as unknown,
    description: "12345 - Chamado de exemplo",
    ...extra,
  };
}

/** Portal em memória: login e lançamentos por dia. */
export function criarPortalFalso() {
  const estado = {
    exigeCodigo: true,
    codigosEnviados: 0,
    token: "token-orbit",
    expirationDate: undefined as string | undefined,
    chamadas: [] as { url: string; init: RequestInit; corpo: Record<string, string> }[],
    /** Troca a próxima resposta. */
    resposta: null as null | { status: number; corpo: unknown },
    lancamentos: [] as ReturnType<typeof lancamentoPortal>[],
    /** Dias consultados e respostas especiais por dia. */
    consultas: [] as string[],
    respostaDoDia: {} as Record<string, { status: number; corpo: unknown }>,
    aoConsultar: null as null | (() => Promise<unknown>),
  };
  const responder = (status: number, corpo: unknown) =>
    new Response(typeof corpo === "string" ? corpo : JSON.stringify(corpo), { status });
  const buscar = (async (url: string, init: RequestInit) => {
    if (init.method === "GET") {
      const u = new URL(url);
      const dia = u.searchParams.get("release_date") ?? "";
      estado.consultas.push(dia);
      estado.chamadas.push({ url, init, corpo: {} });
      await estado.aoConsultar?.();
      const h = new Headers(init.headers);
      if (u.pathname !== "/officeservice/api/time-sheet/release-by-day") return responder(404, {});
      if (h.get("token") !== estado.token || h.get("x-api-key") !== "chave-orbit") return responder(401, { message: "Unauthorized" });
      const especial = estado.respostaDoDia[dia];
      return especial
        ? responder(especial.status, especial.corpo)
        : responder(200, { data: estado.lancamentos.filter((l) => l.release_date === dia) });
    }
    const corpo = JSON.parse(String(init.body));
    estado.chamadas.push({ url, init, corpo });
    if (estado.resposta) return responder(estado.resposta.status, estado.resposta.corpo);
    const pedirCodigo = () => responder(200, { data: { is_mfa_user: true, mfa_session: `mfa-orbit-${++estado.codigosEnviados}` } });
    const entrou = () =>
      responder(200, {
        token: estado.token,
        accessToken: "acesso-orbit",
        refreshToken: "renovacao-orbit",
        expirationDate: estado.expirationDate,
        data: { username: EMAIL, pk: "chave-orbit" },
      });
    if (corpo.username !== EMAIL) return responder(400, { message: "Incorrect username or password." });
    if ("mfa_code" in corpo) {
      if (corpo.mfa_session !== `mfa-orbit-${estado.codigosEnviados}`) {
        return responder(400, { message: "Sua sessão de autenticação expirou. Faça login novamente." });
      }
      return corpo.mfa_code === CODIGO ? entrou() : pedirCodigo();
    }
    if (lerCPassword(corpo.cPassword) !== SENHA_ORBIT) return responder(400, { message: "Incorrect username or password." });
    return estado.exigeCodigo ? pedirCodigo() : entrou();
  }) as unknown as Fetch;
  return { estado, buscar, url: URL_BASE };
}
