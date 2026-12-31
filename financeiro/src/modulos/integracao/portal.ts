// Cliente da API do portal Orbit (não oficial). Só conversa com a API: sem banco e sem regra de negócio.
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { dataIso } from "@/lib/datas";
import { enviarHttp, ErroExterno, type Fetch, lerEndereco, PRAZO_ESGOTADO, type ResultadoLogin } from "./http";

/**
 * Frase publicada no JavaScript da tela de login do portal: não é segredo. Só dá à senha o formato que a API
 * espera; quem a protege no caminho é o HTTPS.
 */
const FRASE_PORTAL = "orbitseidorprod";

/** AES no formato do CryptoJS/OpenSSL ("Salted__" + sal + dados), como a tela do portal envia a senha. */
export function codificarSenha(senha: string, sal = randomBytes(8)): string {
  let derivado = Buffer.alloc(0);
  let bloco = Buffer.alloc(0);
  while (derivado.length < 48) {
    bloco = createHash("md5").update(bloco).update(FRASE_PORTAL).update(sal).digest();
    derivado = Buffer.concat([derivado, bloco]);
  }
  const c = createCipheriv("aes-256-cbc", derivado.subarray(0, 32), derivado.subarray(32, 48));
  return Buffer.concat([Buffer.from("Salted__"), sal, c.update(senha, "utf8"), c.final()]).toString("base64");
}

const CODIGO_RECUSADO = "Código incorreto ou vencido. Tente de novo ou peça outro código.";
/** Recusas da infraestrutura à frente da API, que não chegam a conferir os dados. */
const BARRADO = /^(Forbidden|Missing Authentication Token|Too Many Requests|Limit Exceeded)$/;

const texto = z.string().nullish().catch(null);
const esquemaResposta = z.object({
  token: texto,
  expirationDate: texto,
  data: z.object({ mfa_session: texto, pk: texto, username: texto }).nullish().catch(null),
});
const esquemaErro = z.object({ message: texto, newPasswordRequired: z.boolean().nullish().catch(null) });

/** Textos de motivo: `description` na reprovação e `msg` nos erros, como a tela do portal os lê. */
const esquemaMotivo = z.object({ description: texto, msg: texto }).nullish().catch(null);
// Os campos usados na comparação são obrigatórios: se a API mudar, vira erro, e não "não encontrado".
const esquemaDia = z.object({
  data: z
    .array(
      z.object({
        release_date: z.string(),
        start_at: z.string().nullable(),
        end_at: z.string().nullable(),
        status: z.string().nullable(),
        description: texto,
        time_sheet_approval: esquemaMotivo,
        error: esquemaMotivo,
        time_sheet_errors: z.union([z.array(esquemaMotivo), esquemaMotivo]).catch(null),
      }),
    )
    .nullable(),
});

/** Lançamento visto no portal. Horários em minutos; null quando o portal não informa. */
export type LancamentoPortal = {
  inicioMin: number | null;
  fimMin: number | null;
  status: string | null;
  /** Número que abre a descrição ("12345 - Título do chamado"). */
  numeroChamado: string | null;
  motivo: string | null;
};

/** "HH:MM:SS" em minutos. */
function minutosDe(hora: string | null): number | null {
  const m = /^(\d{2}):(\d{2})(:\d{2})?$/.exec(hora ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

export const SESSAO_PORTAL_EXPIRADA = "A conexão com o portal Orbit expirou. Conecte de novo em Configurações.";

export type OpcoesPortal = {
  url: string | undefined;
  email: string;
  senha: string;
  /** Sessão já aberta. */
  sessao?: { token: string; chaveApi: string };
  fetch?: Fetch;
  tempoMs?: number;
};

export type ClientePortal = ReturnType<typeof criarPortal>;

export function criarPortal(o: OpcoesPortal) {
  const base = lerEndereco(o.url, "PORTAL_API_URL");
  const inesperada = () => new ErroExterno("resposta", "O portal Orbit devolveu uma resposta inesperada.");

  async function autenticar(corpo: Record<string, string>): Promise<ResultadoLogin> {
    const naConfirmacao = "mfa_code" in corpo;
    const { status, texto } = await enviarHttp("O portal Orbit", o, "POST", `${base}/auth`, {
      corpo: JSON.stringify(corpo),
      cabecalhos: { "Content-Type": "application/json", Accept: "application/json" },
      aceitar5xx: true,
    });
    let dados: unknown;
    try {
      dados = JSON.parse(texto);
    } catch {
      dados = null;
    }
    if (status >= 400) throw recusa(status, esquemaErro.safeParse(dados).data, naConfirmacao);

    const r = esquemaResposta.safeParse(dados).data;
    if (!r) throw inesperada();
    if (!r.token) {
      if (!r.data?.mfa_session) throw inesperada();
      // Na confirmação, pedir o código de novo quer dizer que o informado não serviu.
      return { tipo: "codigo", mfaSession: r.data.mfa_session, ...(naConfirmacao ? { motivo: CODIGO_RECUSADO } : {}) };
    }
    if (!r.data?.pk) throw inesperada();
    if (r.data.username && r.data.username.toLowerCase() !== o.email.toLowerCase()) {
      throw new ErroExterno("login", "O portal Orbit entrou com um usuário diferente do configurado.");
    }
    const expiraEm = r.expirationDate ? new Date(r.expirationDate) : null;
    return {
      tipo: "ativa",
      token: r.token,
      chaveApi: r.data.pk,
      expiraEm: expiraEm && !Number.isNaN(expiraEm.getTime()) ? expiraEm : null,
    };
  }

  /** As mensagens são fixas: nada da resposta ou do envio aparece nelas. */
  function recusa(status: number, erro: z.infer<typeof esquemaErro> | undefined, naConfirmacao: boolean): ErroExterno {
    const mensagem = erro?.message ?? "";
    if (mensagem.startsWith("Password attempts exceeded")) {
      return new ErroExterno("bloqueado", "O portal Orbit bloqueou o acesso temporariamente. Aguarde alguns minutos antes de conectar de novo.");
    }
    if (mensagem.startsWith("Sua sessão de autenticação expirou")) return new ErroExterno("prazo", PRAZO_ESGOTADO);
    if (erro?.newPasswordRequired) {
      return new ErroExterno("login", "O portal Orbit pede a criação de uma nova senha. Crie-a na tela do portal e salve-a em Configurações.");
    }
    if (status >= 500 || status === 408) return new ErroExterno("inacessivel", `O portal Orbit está indisponível (${status}).`);
    if (!erro || status === 429 || BARRADO.test(mensagem)) {
      return new ErroExterno("inacessivel", `O acesso ao portal Orbit foi barrado antes de conferir os dados (${status}). Tente de novo mais tarde.`);
    }
    if (naConfirmacao) return new ErroExterno("codigo", CODIGO_RECUSADO);
    return new ErroExterno("login", `O portal Orbit recusou o login (${status}). Confira o e-mail e a senha Orbit em Configurações.`);
  }

  /** Texto escrito por pessoas no portal, em uma linha e sem nada da sessão. */
  function limpar(t: string | null | undefined): string | null {
    let s = t ?? "";
    for (const segredo of [o.senha, o.sessao?.token, o.sessao?.chaveApi]) if (segredo) s = s.replaceAll(segredo, "***");
    return s.replace(/\s+/g, " ").trim().slice(0, 300) || null;
  }

  return {
    /** Primeira etapa do login; repetir pede um novo código. */
    entrar: () => autenticar({ username: o.email, cPassword: codificarSenha(o.senha) }),

    /** Segunda etapa: só o código e a sessão, sem a senha. */
    confirmar: (codigo: string, mfaSession: string) =>
      autenticar({ username: o.email, mfa_code: codigo, mfa_session: mfaSession }),

    /** Lançamentos do usuário em um dia. Somente leitura. */
    async lancamentosDoDia(data: Date): Promise<LancamentoPortal[]> {
      if (!o.sessao) throw new ErroExterno("sessao", SESSAO_PORTAL_EXPIRADA);
      const dia = dataIso(data);
      const { status, texto } = await enviarHttp(
        "O portal Orbit",
        o,
        "GET",
        `${base}/officeservice/api/time-sheet/release-by-day?release_date=${dia}`,
        { cabecalhos: { Accept: "application/json", token: o.sessao.token, "x-api-key": o.sessao.chaveApi } },
      );
      if (status === 401) throw new ErroExterno("sessao", SESSAO_PORTAL_EXPIRADA);
      if (status === 403 || status === 429) {
        throw new ErroExterno("inacessivel", `O portal Orbit barrou a consulta (${status}). Tente mais tarde ou conecte de novo em Configurações.`);
      }
      if (status >= 400) throw new ErroExterno("recusado", `O portal Orbit recusou a consulta (${status}).`);
      let dados: unknown;
      try {
        dados = JSON.parse(texto);
      } catch {
        throw inesperada();
      }
      const r = esquemaDia.safeParse(dados).data;
      if (!r) throw inesperada();
      return (r.data ?? [])
        .filter((l) => l.release_date.slice(0, 10) === dia)
        .map((l) => ({
          inicioMin: minutosDe(l.start_at),
          // Meia-noite no fim é o término do dia, como o 24:00 da aplicação.
          fimMin: minutosDe(l.end_at) === 0 ? 1440 : minutosDe(l.end_at),
          status: l.status,
          numeroChamado: /^\s*(\d+)\s*-/.exec(l.description ?? "")?.[1] ?? null,
          motivo:
            l.status === "DISAPPROVED"
              ? limpar(l.time_sheet_approval?.description)
              : limpar([l.error, ...[l.time_sheet_errors].flat()].map((e) => e?.msg || e?.description).find(Boolean)),
        }));
    },
  };
}
