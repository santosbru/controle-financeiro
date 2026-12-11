import { type ModuloId, podeAcessar, type UsuarioSessao } from "./regras";

/** O que a página ou ação exige: só login, um módulo, ou ser administrador. */
export type Requisito = "login" | "admin" | ModuloId;

export type ResultadoAcesso = "ok" | "login" | "negado";

/** Decide o acesso (usado pelas páginas e pelas ações do servidor). */
export function checarAcesso(u: UsuarioSessao | null, req: Requisito): ResultadoAcesso {
  if (!u) return "login";
  if (req === "login") return "ok";
  if (req === "admin") return u.admin ? "ok" : "negado";
  return podeAcessar(u, req) ? "ok" : "negado";
}
