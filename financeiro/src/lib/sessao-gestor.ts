// Sessão do gestor nas páginas e ações de `/gestao` (só no servidor).
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDbCentral } from "@/lib/db-central";
import { encerrarSessaoDoGestor, validarSessaoDoGestor } from "@/modulos/auth/gestor";
import { COOKIE_GESTOR, SESSAO_MAXIMA_MS } from "@/modulos/auth/regras";
import { gravarCookie } from "./sessao";

const lerCookie = async () => (await cookies()).get(COOKIE_GESTOR)?.value;

/** Gestor da sessão atual (uma validação por requisição). */
export const getGestor = cache(async () => {
  // O cookie vem antes do banco: é ele que diz ao Next para não gerar a página durante o build.
  const token = await lerCookie();
  return validarSessaoDoGestor(getDbCentral(), token, new Date());
});

/** Exige a sessão de gestor. Sem ela, vai para o login da gestão. */
export async function exigirGestor() {
  return (await getGestor()) ?? redirect("/gestao/login");
}

export const gravarCookieDoGestor = (token: string) => gravarCookie(COOKIE_GESTOR, token, SESSAO_MAXIMA_MS / 1000);

/** Encerra a sessão atual e apaga o cookie. */
export async function sairDaGestao() {
  await encerrarSessaoDoGestor(getDbCentral(), await lerCookie());
  (await cookies()).delete(COOKIE_GESTOR);
}
