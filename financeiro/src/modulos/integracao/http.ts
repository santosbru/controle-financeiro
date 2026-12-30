import { ErroNegocio, falhar } from "@/lib/erros";

export type Fetch = typeof fetch;

/**
 * recusado: o sistema respondeu que não aceita (4xx); login: credenciais recusadas;
 * inacessivel: sem resposta confiável (rede, tempo esgotado, 5xx); resposta: formato inesperado;
 * sessao: o token não vale mais (401); codigo: código de verificação recusado, dá para tentar de novo;
 * prazo: acabou o tempo do código; bloqueado: tentativas demais.
 */
export type TipoErroExterno =
  | "recusado"
  | "login"
  | "inacessivel"
  | "resposta"
  | "sessao"
  | "codigo"
  | "prazo"
  | "bloqueado";

/** Falha de um sistema externo. A mensagem pode ser mostrada; não leva senha, token nem corpo enviado. */
export class ErroExterno extends ErroNegocio {
  constructor(
    readonly tipo: TipoErroExterno,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = "ErroExterno";
  }
}

/** Endereço vindo do ambiente: só HTTPS, porque as senhas passam por ele. */
export function lerEndereco(valor: string | undefined, variavel: string): string {
  if (!valor) falhar(`Defina ${variavel} no .env para usar a integração.`);
  let u: URL;
  try {
    u = new URL(valor);
  } catch {
    falhar(`${variavel}: endereço inválido no .env.`);
  }
  if (u.protocol !== "https:") falhar(`${variavel}: use um endereço https no .env.`);
  return u.href.replace(/\/+$/, "");
}

export const PRAZO_ESGOTADO = "O prazo para informar o código terminou. Conecte de novo.";

/** Com `codigo`, falta confirmar o código enviado por e-mail; `motivo` diz por que o anterior não serviu. */
export type ResultadoLogin =
  | {
      tipo: "ativa";
      token: string;
      /** Chave enviada junto com o token nas chamadas do portal. */
      chaveApi?: string;
      /** Validade informada na resposta, em segundos ou como data. */
      duracaoSeg?: number | null;
      expiraEm?: Date | null;
    }
  | { tipo: "codigo"; mfaSession: string; motivo?: string };

type Envio = {
  corpo?: BodyInit;
  cabecalhos?: Record<string, string>;
  /** Devolve também as respostas 5xx, para quem precisa ler a mensagem delas. */
  aceitar5xx?: boolean;
};

/** Devolve a resposta, inclusive recusas (4xx). Sem resposta confiável, lança `inacessivel`. `sistema` vem com artigo. */
export async function enviarHttp(
  sistema: string,
  o: { fetch?: Fetch; tempoMs?: number },
  metodo: string,
  url: string,
  { corpo, cabecalhos, aceitar5xx }: Envio = {},
): Promise<{ status: number; texto: string }> {
  let status: number;
  let texto: string;
  try {
    const r = await (o.fetch ?? fetch)(url, {
      method: metodo,
      body: corpo,
      headers: { "User-Agent": "financeiro/1.0", ...cabecalhos },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(o.tempoMs ?? 30_000),
    });
    status = r.status;
    texto = await r.text();
  } catch {
    throw new ErroExterno("inacessivel", `${sistema} não respondeu. Verifique a internet do servidor e tente de novo.`);
  }
  if (!aceitar5xx && (status >= 500 || status === 408)) {
    throw new ErroExterno("inacessivel", `${sistema} está indisponível (${status}).`);
  }
  return { status, texto };
}
