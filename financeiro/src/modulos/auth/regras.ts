import type { Regime } from "../empresas/regras.ts";

/** Módulos de domínio controlados por permissão. */
export const MODULOS = [
  { id: "apontamentos", nome: "Apontamentos", href: "/apontamentos" },
  { id: "financas-pj", nome: "Finanças PJ", href: "/pj" },
  { id: "financas-pessoais", nome: "Finanças pessoais", href: "/pessoal" },
] as const;

export type ModuloId = (typeof MODULOS)[number]["id"];

export const IDS_MODULOS: string[] = MODULOS.map((m) => m.id);

export const MAX_USUARIOS = 4;
export const SENHA_MINIMA = 8;
export const SESSAO_INATIVIDADE_MS = 8 * 60 * 60 * 1000;
export const SESSAO_MAXIMA_MS = 7 * 24 * 60 * 60 * 1000;
export const LOGIN_MAX_FALHAS = 5;
export const LOGIN_JANELA_MS = 15 * 60 * 1000;
export const LOGIN_BLOQUEIO_MS = 15 * 60 * 1000;
export const COOKIE_SESSAO = "sessao";
export const COOKIE_EMPRESA = "empresa";
export const COOKIE_GESTOR = "gestor";

export type UsuarioSessao = {
  id: number;
  nome: string;
  usuario: string;
  admin: boolean;
  modulos: string[];
  /** Regime da empresa no mês corrente. */
  regime: Regime;
};

type Acesso = Pick<UsuarioSessao, "admin" | "modulos" | "regime">;

/** O administrador acessa todos os módulos. No regime CLT, Finanças PJ fica indisponível para todos. */
export function podeAcessar(u: Acesso, modulo: ModuloId): boolean {
  if (modulo === "financas-pj" && u.regime === "CLT") return false;
  return u.admin || u.modulos.includes(modulo);
}

export function modulosPermitidos(u: Acesso) {
  return MODULOS.filter((m) => podeAcessar(u, m.id));
}
