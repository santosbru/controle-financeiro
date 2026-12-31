// Envoltório das Server Actions: origem, sessão, permissão e mensagens de erro.
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import type { Db } from "@/lib/db";
import { ErroAcesso, ErroConfirmacao, ErroNegocio } from "@/lib/erros";
import { checarAcesso, type Requisito } from "@/modulos/auth/acesso";
import { verificarOrigem } from "@/modulos/auth/origem";
import type { UsuarioSessao } from "@/modulos/auth/regras";
import { getSessao } from "./sessao";

/** Resultado de uma ação. Com `confirmar`, nada foi salvo: o formulário mostra o aviso e pode ser enviado com `confirmado`. */
export type Estado = { erro?: string; ok?: string; confirmar?: { aviso: string; itens: string[] }; n?: number } | null;

export type Contexto = {
  /** Banco da empresa em que o usuário entrou. */
  db: Db;
  u: UsuarioSessao;
  token: string;
  agora: Date;
  ctx: { usuarioId: number; agora: Date };
};

/**
 * Confere a origem e executa uma ação de formulário, que pode devolver uma mensagem de sucesso.
 * Erros de negócio viram mensagem para o usuário.
 */
export async function responder(fn: () => Promise<string | void>): Promise<Estado> {
  try {
    verificarOrigem(await headers());
    const ok = await fn();
    revalidatePath("/", "layout");
    return { ok: ok || "Salvo.", n: Date.now() };
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ErroNegocio || e instanceof ErroAcesso) return { erro: e.message, n: Date.now() };
    if (e instanceof ErroConfirmacao) return { confirmar: { aviso: e.message, itens: e.itens }, n: Date.now() };
    console.error(e);
    return { erro: "Não foi possível concluir a operação. Tente novamente.", n: Date.now() };
  }
}

/** Cria uma ação de formulário protegida, que recebe o contexto da sessão e os dados do formulário. */
export function acao(req: Requisito, fn: (c: Contexto, fd: FormData) => Promise<string | void>) {
  return async (_prev: Estado, fd: FormData): Promise<Estado> =>
    responder(async () => {
      const sessao = await getSessao();
      const r = checarAcesso(sessao?.usuario ?? null, req);
      if (!sessao || r === "login") redirect("/login");
      if (r === "negado") throw new ErroAcesso("Você não tem permissão para esta operação.");
      const { db, usuario: u, token } = sessao;
      const agora = new Date();
      return fn({ db, u, token, agora, ctx: { usuarioId: u.id, agora } }, fd);
    });
}

/** Lê um campo de texto do formulário. */
export function txt(fd: FormData, nome: string): string {
  const v = fd.get(nome);
  return typeof v === "string" ? v.trim() : "";
}

/** Lê uma senha como foi digitada, sem aparar espaços. */
export function senhaBruta(fd: FormData, nome: string): string {
  const v = fd.get(nome);
  return typeof v === "string" ? v : "";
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
