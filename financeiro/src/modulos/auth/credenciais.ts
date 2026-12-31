// Regras de usuário e senha, comuns aos usuários das empresas, aos gestores e aos comandos do servidor.
import { hash, verify } from "@node-rs/argon2";
import { falhar } from "../../lib/erros.ts";
import { SENHA_MINIMA } from "./regras.ts";

export function validarSenha(senha: string) {
  if (!senha || senha.length < SENHA_MINIMA) {
    falhar(`A senha deve ter no mínimo ${SENHA_MINIMA} caracteres.`);
  }
}

/** Hash Argon2id (algoritmo padrão de @node-rs/argon2). */
export async function gerarHash(senha: string): Promise<string> {
  validarSenha(senha);
  return hash(senha);
}

export async function conferirSenha(hashGuardado: string, senha: string): Promise<boolean> {
  try {
    return await verify(hashGuardado, senha);
  } catch {
    return false;
  }
}

/** Valida o nome de uma pessoa e devolve como fica guardado. */
export function validarNome(nome: string): string {
  if (!nome?.trim()) falhar("Informe o nome.");
  return nome.trim();
}

/** Valida o nome de acesso. */
export function validarUsuario(usuario: string): string {
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(usuario ?? "")) {
    falhar("Usuário: use de 3 a 40 letras, números, ponto, hífen ou sublinhado.");
  }
  return usuario;
}
