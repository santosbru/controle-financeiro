// Camada de acesso a dados da sessão (só no servidor).
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/lib/db";
import { checarAcesso, type Requisito } from "@/modulos/auth/acesso";
import { COOKIE_SESSAO, SESSAO_MAXIMA_MS, type UsuarioSessao } from "@/modulos/auth/regras";
import { validarSessao } from "@/modulos/auth/servico";

/** Usuário da sessão atual (uma consulta por requisição). */
export const getUsuario = cache(async (): Promise<UsuarioSessao | null> => {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  return validarSessao(getDb(), token, new Date());
});

/** Para páginas: exige login e o requisito; sem acesso vai para o login ou para o início. */
export async function exigir(req: Requisito = "login"): Promise<UsuarioSessao> {
  const u = await getUsuario();
  const r = checarAcesso(u, req);
  if (r === "login") redirect("/login");
  if (r === "negado") redirect("/?semAcesso=1");
  return u!;
}

export async function tokenAtual(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE_SESSAO)?.value;
}

/** Grava o cookie da sessão (HttpOnly, SameSite=Lax; Secure só com HTTPS). */
export async function gravarCookieSessao(token: string) {
  (await cookies()).set(COOKIE_SESSAO, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: SESSAO_MAXIMA_MS / 1000,
  });
}

export async function apagarCookieSessao() {
  (await cookies()).delete(COOKIE_SESSAO);
}
