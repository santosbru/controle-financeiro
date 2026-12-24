import { ErroNegocio, falhar } from "@/lib/erros";

export type Fetch = typeof fetch;

/**
 * recusado: o sistema respondeu que não aceita (4xx); login: credenciais recusadas;
 * inacessivel: sem resposta confiável (rede, tempo esgotado, 5xx); resposta: formato inesperado.
 */
export type TipoErroExterno = "recusado" | "login" | "inacessivel" | "resposta";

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
