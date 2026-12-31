// Camada de acesso a dados da sessão (só no servidor).
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Db } from "@/lib/db";
import { getDbCentral } from "@/lib/db-central";
import { checarAcesso, type Requisito } from "@/modulos/auth/acesso";
import { validarSessaoDaEmpresa } from "@/modulos/auth/empresa";
import { COOKIE_EMPRESA, COOKIE_SESSAO, SESSAO_MAXIMA_MS, type UsuarioSessao } from "@/modulos/auth/regras";
import { encerrarSessao } from "@/modulos/auth/servico";

/** Sessão atual: usuário, empresa e o banco dela (uma validação por requisição). */
export const getSessao = cache(async () => {
  const cookie = (await cookies()).get(COOKIE_SESSAO)?.value;
  return validarSessaoDaEmpresa(getDbCentral(), cookie, new Date());
});

/** Banco da empresa da sessão atual. Sem sessão gera erro: não existe um banco padrão. */
export async function getDb(): Promise<Db> {
  const sessao = await getSessao();
  if (!sessao) throw new Error("Sem sessão de empresa para acessar o banco");
  return sessao.db;
}

/** Para páginas: exige login e o requisito; sem acesso vai para o login ou para o início. */
export async function exigir(req: Requisito = "login"): Promise<UsuarioSessao> {
  const u = (await getSessao())?.usuario ?? null;
  const r = checarAcesso(u, req);
  if (r === "login") redirect("/login");
  if (r === "negado") redirect("/?semAcesso=1");
  return u!;
}

/** Grava um cookie que o JavaScript da página não lê. O `Secure` só vale com HTTPS. */
export async function gravarCookie(nome: string, valor: string, maxAge: number) {
  (await cookies()).set(nome, valor, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge,
  });
}

/** Grava a sessão e o código da empresa, que por um ano deixa a tela de login preenchida neste navegador. */
export async function gravarCookiesDoLogin(sessao: string, codigo: string) {
  await gravarCookie(COOKIE_SESSAO, sessao, SESSAO_MAXIMA_MS / 1000);
  await gravarCookie(COOKIE_EMPRESA, codigo, 365 * 24 * 60 * 60);
}

/** Código da última empresa em que se entrou neste navegador. */
export async function empresaLembrada(): Promise<string> {
  return (await cookies()).get(COOKIE_EMPRESA)?.value ?? "";
}

/** Encerra a sessão atual no banco da empresa e apaga o cookie. */
export async function encerrarSessaoAtual() {
  const sessao = await getSessao();
  if (sessao) await encerrarSessao(sessao.db, sessao.token);
  (await cookies()).delete(COOKIE_SESSAO);
}
