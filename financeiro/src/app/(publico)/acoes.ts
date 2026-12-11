"use server";

import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import type { Estado } from "@/lib/acao";
import { getDb } from "@/lib/db";
import { ErroAcesso, ErroNegocio } from "@/lib/erros";
import { gravarCookieSessao } from "@/lib/sessao";
import { verificarOrigem } from "@/modulos/auth/origem";
import { autenticar, criarPrimeiroAdmin, criarSessao } from "@/modulos/auth/servico";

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
    const db = getDb();
    const agora = new Date();
    const u = await autenticar(db, s(fd, "usuario").trim(), s(fd, "senha"), agora);
    await gravarCookieSessao(await criarSessao(db, u.id, agora));
    redirect("/");
  });
}

export async function configurar(_: Estado, fd: FormData): Promise<Estado> {
  return protegido(async () => {
    if (s(fd, "senha") !== s(fd, "confirmacao")) throw new ErroNegocio("A senha e a confirmação não são iguais.");
    const db = getDb();
    const u = await criarPrimeiroAdmin(db, { nome: s(fd, "nome"), usuario: s(fd, "usuario"), senha: s(fd, "senha") });
    await gravarCookieSessao(await criarSessao(db, u.id, new Date()));
    redirect("/");
  });
}
