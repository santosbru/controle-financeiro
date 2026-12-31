"use server";

import { redirect } from "next/navigation";
import { type Estado, responder, senhaBruta, txt } from "@/lib/acao";
import { getDbCentral } from "@/lib/db-central";
import { gravarCookiesDoLogin } from "@/lib/sessao";
import { gravarCookieDoGestor } from "@/lib/sessao-gestor";
import { entrarNaEmpresa } from "@/modulos/auth/empresa";
import { entrarNaGestao } from "@/modulos/auth/gestor";
import { normalizarCodigo } from "@/modulos/empresas/regras";

export async function entrar(_: Estado, fd: FormData): Promise<Estado> {
  return responder(async () => {
    const dados = { codigo: txt(fd, "empresa"), usuario: txt(fd, "usuario"), senha: senhaBruta(fd, "senha") };
    await gravarCookiesDoLogin(await entrarNaEmpresa(getDbCentral(), dados, new Date()), normalizarCodigo(dados.codigo));
    redirect("/");
  });
}

export async function entrarComoGestor(_: Estado, fd: FormData): Promise<Estado> {
  return responder(async () => {
    const dados = { usuario: txt(fd, "usuario"), senha: senhaBruta(fd, "senha") };
    await gravarCookieDoGestor(await entrarNaGestao(getDbCentral(), dados, new Date()));
    redirect("/gestao");
  });
}
