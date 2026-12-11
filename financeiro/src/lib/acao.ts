// Envoltório das Server Actions: origem, sessão, permissão e mensagens de erro.
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { type Db, getDb } from "@/lib/db";
import { ErroAcesso, ErroNegocio } from "@/lib/erros";
import { checarAcesso, type Requisito } from "@/modulos/auth/acesso";
import { verificarOrigem } from "@/modulos/auth/origem";
import type { UsuarioSessao } from "@/modulos/auth/regras";
import { getUsuario } from "./sessao";

export type Estado = { erro?: string; ok?: string; n?: number } | null;

export type Contexto = { db: Db; u: UsuarioSessao; agora: Date; ctx: { usuarioId: number; agora: Date } };

/**
 * Cria uma ação de formulário protegida. A função recebe o contexto e os dados do formulário
 * e pode devolver uma mensagem de sucesso. Erros de negócio viram mensagem para o usuário.
 */
export function acao(req: Requisito, fn: (c: Contexto, fd: FormData) => Promise<string | void>) {
  return async (_prev: Estado, fd: FormData): Promise<Estado> => {
    try {
      verificarOrigem(await headers());
      const u = await getUsuario();
      const r = checarAcesso(u, req);
      if (r === "login") redirect("/login");
      if (r === "negado") throw new ErroAcesso("Você não tem permissão para esta operação.");
      const agora = new Date();
      const ok = await fn({ db: getDb(), u: u!, agora, ctx: { usuarioId: u!.id, agora } }, fd);
      revalidatePath("/", "layout");
      return { ok: ok || "Salvo.", n: Date.now() };
    } catch (e) {
      unstable_rethrow(e);
      if (e instanceof ErroNegocio || e instanceof ErroAcesso) return { erro: e.message, n: Date.now() };
      console.error(e);
      return { erro: "Não foi possível concluir a operação. Tente novamente.", n: Date.now() };
    }
  };
}

/** Lê um campo de texto do formulário. */
export function txt(fd: FormData, nome: string): string {
  const v = fd.get(nome);
  return typeof v === "string" ? v.trim() : "";
}

export function int(fd: FormData, nome: string): number {
  const n = Number(txt(fd, nome));
  if (!Number.isInteger(n)) throw new ErroNegocio(`Campo inválido: ${nome}.`);
  return n;
}

export function intOuNull(fd: FormData, nome: string): number | null {
  const t = txt(fd, nome);
  if (!t) return null;
  const n = Number(t);
  if (!Number.isInteger(n)) throw new ErroNegocio(`Campo inválido: ${nome}.`);
  return n;
}
