"use server";

import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import type { Estado } from "@/lib/acao";
import { getDb } from "@/lib/db";
import { getDbCentral } from "@/lib/db-central";
import { ErroAcesso, ErroNegocio } from "@/lib/erros";
import { gravarCookieSessao } from "@/lib/sessao";
import { entrarNaEmpresa } from "@/modulos/auth/empresa";
import { verificarOrigem } from "@/modulos/auth/origem";
import { criarPrimeiroAdmin } from "@/modulos/auth/servico";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "");

async function protegido(fn: () => Promise<void>): Promise<Estado> {
  try {
    verificarOrigem(await headers());
    await fn();
    return null;
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ErroNegocio || e instanceof ErroAcesso) return { erro: e.message, n: Date.now() };
    console.error(e);
    return { erro: "Não foi possível concluir a operação.", n: Date.now() };
  }
}

export async function entrar(_: Estado, fd: FormData): Promise<Estado> {
  return protegido(async () => {
    const dados = { codigo: s(fd, "empresa"), usuario: s(fd, "usuario"), senha: s(fd, "senha") };
    await gravarCookieSessao(await entrarNaEmpresa(getDbCentral(), dados, new Date()));
    redirect("/");
  });
}

export async function configurar(_: Estado, fd: FormData): Promise<Estado> {
  return protegido(async () => {
    if (s(fd, "senha") !== s(fd, "confirmacao")) throw new ErroNegocio("A senha e a confirmação não são iguais.");
    await criarPrimeiroAdmin(getDb(), { nome: s(fd, "nome"), usuario: s(fd, "usuario"), senha: s(fd, "senha") });
    // Sem empresa não há sessão: esta tela sai junto com a chegada do campo Empresa no login.
    redirect("/login");
  });
}
