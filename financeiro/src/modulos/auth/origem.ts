import { ErroAcesso } from "@/lib/erros";

type Cabecalhos = { get(nome: string): string | null };

/**
 * Recusa requisições que alteram dados vindas de outra origem.
 * Compara o host do cabeçalho Origin com o host da requisição.
 * (As Server Actions do Next.js já fazem essa checagem; esta é uma segunda barreira.)
 */
export function verificarOrigem(h: Cabecalhos) {
  const origem = h.get("origin");
  if (!origem) return;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  let hostOrigem: string;
  try {
    hostOrigem = new URL(origem).host;
  } catch {
    throw new ErroAcesso("Origem da requisição inválida.");
  }
  if (!host || hostOrigem !== host) throw new ErroAcesso("Requisição recusada: origem diferente da aplicação.");
}
