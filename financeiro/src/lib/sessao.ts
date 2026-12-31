// Camada de acesso a dados da sessão (só no servidor).
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDbCentral } from "@/lib/db-central";
import { checarAcesso, type Requisito } from "@/modulos/auth/acesso";
import { validarSessaoDaEmpresa } from "@/modulos/auth/empresa";
import { COOKIE_SESSAO, SESSAO_MAXIMA_MS, type UsuarioSessao } from "@/modulos/auth/regras";
import { encerrarSessao } from "@/modulos/auth/servico";

/** Sessão atual: usuário, empresa e o banco dela (uma validação por requisição). */
export const getSessao = cache(async () => {
  const cookie = (await cookies()).get(COOKIE_SESSAO)?.value;
  return validarSessaoDaEmpresa(getDbCentral(), cookie, new Date());
});

/** Usuário da sessão atual. */
export async function getUsuario(): Promise<UsuarioSessao | null> {
  return (await getSessao())?.usuario ?? null;
}

/** Para páginas: exige login e o requisito; sem acesso vai para o login ou para o início. */
export async function exigir(req: Requisito = "login"): Promise<UsuarioSessao> {
  const u = await getUsuario();
  const r = checarAcesso(u, req);
  if (r === "login") redirect("/login");
  if (r === "negado") redirect("/?semAcesso=1");
  return u!;
}

export async function tokenAtual(): Promise<string | undefined> {
  return (await getSessao())?.token;
}

/** Grava o cookie da sessão (HttpOnly, SameSite=Lax; Secure só com HTTPS). */
export async function gravarCookieSessao(valor: string) {
  (await cookies()).set(COOKIE_SESSAO, valor, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: SESSAO_MAXIMA_MS / 1000,
  });
}

/** Encerra a sessão atual no banco da empresa e apaga o cookie. */
export async function encerrarSessaoAtual() {
  const sessao = await getSessao();
  if (sessao) await encerrarSessao(sessao.db, sessao.token);
  (await cookies()).delete(COOKIE_SESSAO);
}
