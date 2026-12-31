import { createHash, randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import type { Db, DbOuTx } from "@/lib/db";
import { ErroNegocio, falhar } from "@/lib/erros";
import {
  IDS_MODULOS,
  LOGIN_BLOQUEIO_MS,
  LOGIN_JANELA_MS,
  LOGIN_MAX_FALHAS,
  MAX_USUARIOS,
  SENHA_MINIMA,
  SESSAO_INATIVIDADE_MS,
  SESSAO_MAXIMA_MS,
  type UsuarioSessao,
} from "./regras";

// --- Senhas -----------------------------------------------------------------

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

async function conferirSenha(hashGuardado: string, senha: string): Promise<boolean> {
  try {
    return await verify(hashGuardado, senha);
  } catch {
    return false;
  }
}

function validarDados(nome: string, usuario: string) {
  if (!nome?.trim()) falhar("Informe o nome.");
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(usuario ?? "")) {
    falhar("Usuário: use de 3 a 40 letras, números, ponto, hífen ou sublinhado.");
  }
}

function filtrarModulos(modulos: string[]): string[] {
  return [...new Set(modulos.filter((m) => IDS_MODULOS.includes(m)))];
}

// --- Configuração inicial ---------------------------------------------------

export async function existeUsuario(db: DbOuTx): Promise<boolean> {
  return (await db.usuario.count()) > 0;
}

export async function criarPrimeiroAdmin(db: Db, dados: { nome: string; usuario: string; senha: string }) {
  validarDados(dados.nome, dados.usuario);
  const senhaHash = await gerarHash(dados.senha);
  return db.$transaction(async (tx) => {
    // Trava para impedir duas configurações iniciais simultâneas.
    await tx.$executeRawUnsafe("SELECT pg_advisory_xact_lock(424242)");
    if (await existeUsuario(tx)) falhar("A configuração inicial já foi feita.");
    return tx.usuario.create({
      data: { nome: dados.nome.trim(), usuario: dados.usuario.trim(), senhaHash, admin: true },
    });
  });
}

// --- Login e bloqueio -------------------------------------------------------

const MSG_LOGIN = "Empresa, usuário ou senha inválidos.";
export const MSG_BLOQUEIO = "Muitas tentativas com senha errada. Tente novamente em 15 minutos.";

/** Recusa sem dizer o que está errado e em tempo parecido com o de conferir uma senha guardada. */
export async function recusarLogin(senha: string): Promise<never> {
  await conferirSenha("$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHRzYWx0$1Q6dcwWmmHXgFl3ccMs0dQ", senha ?? "");
  throw new ErroNegocio(MSG_LOGIN);
}

export async function autenticar(db: DbOuTx, usuario: string, senha: string, agora: Date) {
  const u = await db.usuario.findUnique({ where: { usuario: (usuario ?? "").trim() } });
  if (!u) return recusarLogin(senha);
  if (u.bloqueadoAte && u.bloqueadoAte > agora) throw new ErroNegocio(MSG_BLOQUEIO);

  const ok = await conferirSenha(u.senhaHash, senha ?? "");
  if (!ok) {
    const janelaVencida = !u.primeiraFalhaEm || agora.getTime() - u.primeiraFalhaEm.getTime() > LOGIN_JANELA_MS;
    const falhas = janelaVencida ? 1 : u.falhasLogin + 1;
    if (falhas >= LOGIN_MAX_FALHAS) {
      await db.usuario.update({
        where: { id: u.id },
        data: { falhasLogin: 0, primeiraFalhaEm: null, bloqueadoAte: new Date(agora.getTime() + LOGIN_BLOQUEIO_MS) },
      });
      throw new ErroNegocio(MSG_BLOQUEIO);
    }
    await db.usuario.update({
      where: { id: u.id },
      data: { falhasLogin: falhas, primeiraFalhaEm: janelaVencida ? agora : u.primeiraFalhaEm },
    });
    throw new ErroNegocio(MSG_LOGIN);
  }
  if (!u.ativo) throw new ErroNegocio("Este usuário está desativado.");

  await db.usuario.update({
    where: { id: u.id },
    data: { falhasLogin: 0, primeiraFalhaEm: null, bloqueadoAte: null },
  });
  return u;
}

// --- Sessões ----------------------------------------------------------------

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function criarSessao(db: DbOuTx, usuarioId: number, agora: Date): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db.sessao.create({
    data: { tokenHash: hashToken(token), usuarioId, criadaEm: agora, ultimoUsoEm: agora },
  });
  return token;
}

/**
 * Valida a sessão: expira após 8 h sem uso ou 7 dias desde o login.
 * Retorna o usuário ou null (sessão inválida, expirada ou usuário desativado).
 */
export async function validarSessao(
  db: DbOuTx,
  token: string | undefined | null,
  agora: Date,
): Promise<UsuarioSessao | null> {
  if (!token) return null;
  const s = await db.sessao.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { usuario: { include: { permissoes: true } } },
  });
  if (!s) return null;
  const inativa = agora.getTime() - s.ultimoUsoEm.getTime() > SESSAO_INATIVIDADE_MS;
  const vencida = agora.getTime() - s.criadaEm.getTime() > SESSAO_MAXIMA_MS;
  if (inativa || vencida || !s.usuario.ativo) {
    await db.sessao.deleteMany({ where: { id: s.id } });
    return null;
  }
  // Atualiza o último uso no máximo uma vez por minuto.
  if (agora.getTime() - s.ultimoUsoEm.getTime() > 60_000) {
    await db.sessao.update({ where: { id: s.id }, data: { ultimoUsoEm: agora } });
  }
  return {
    id: s.usuario.id,
    nome: s.usuario.nome,
    usuario: s.usuario.usuario,
    admin: s.usuario.admin,
    modulos: s.usuario.permissoes.map((p) => p.modulo),
  };
}

export async function encerrarSessao(db: DbOuTx, token: string | undefined | null) {
  if (!token) return;
  await db.sessao.deleteMany({ where: { tokenHash: hashToken(token) } });
}

async function encerrarSessoesDoUsuario(db: DbOuTx, usuarioId: number, exceto?: string | null) {
  await db.sessao.deleteMany({
    where: { usuarioId, ...(exceto ? { NOT: { tokenHash: hashToken(exceto) } } : {}) },
  });
}

// --- Senha do próprio usuário ------------------------------------------------

export async function trocarSenha(
  db: DbOuTx,
  usuarioId: number,
  dados: { atual: string; nova: string; confirmacao: string },
  tokenAtual?: string | null,
) {
  const u = await db.usuario.findUniqueOrThrow({ where: { id: usuarioId } });
  if (!(await conferirSenha(u.senhaHash, dados.atual ?? ""))) falhar("A senha atual está incorreta.");
  if (dados.nova !== dados.confirmacao) falhar("A nova senha e a confirmação não são iguais.");
  const senhaHash = await gerarHash(dados.nova);
  await db.usuario.update({ where: { id: usuarioId }, data: { senhaHash } });
  await encerrarSessoesDoUsuario(db, usuarioId, tokenAtual);
}

// --- Administração de usuários ----------------------------------------------

export async function criarUsuario(
  db: DbOuTx,
  dados: { nome: string; usuario: string; senha: string; modulos: string[] },
) {
  validarDados(dados.nome, dados.usuario);
  if ((await db.usuario.count()) >= MAX_USUARIOS) falhar(`O limite é de ${MAX_USUARIOS} usuários.`);
  if (await db.usuario.findUnique({ where: { usuario: dados.usuario.trim() } })) {
    falhar("Já existe um usuário com esse nome de acesso.");
  }
  const senhaHash = await gerarHash(dados.senha);
  return db.usuario.create({
    data: {
      nome: dados.nome.trim(),
      usuario: dados.usuario.trim(),
      senhaHash,
      permissoes: { create: filtrarModulos(dados.modulos).map((modulo) => ({ modulo })) },
    },
  });
}

export async function atualizarUsuario(
  db: DbOuTx,
  id: number,
  dados: { nome: string; modulos: string[]; ativo: boolean },
  adminId: number,
) {
  const u = await db.usuario.findUniqueOrThrow({ where: { id } });
  if (!dados.nome?.trim()) falhar("Informe o nome.");
  if (u.admin && !dados.ativo) falhar("O administrador não pode ser desativado.");
  if (id === adminId && !dados.ativo) falhar("Você não pode desativar a própria conta.");
  await db.usuario.update({ where: { id }, data: { nome: dados.nome.trim(), ativo: dados.ativo } });
  await db.permissaoModulo.deleteMany({ where: { usuarioId: id } });
  const modulos = filtrarModulos(dados.modulos);
  if (modulos.length) {
    await db.permissaoModulo.createMany({ data: modulos.map((modulo) => ({ usuarioId: id, modulo })) });
  }
  if (!dados.ativo) await encerrarSessoesDoUsuario(db, id);
}

export async function redefinirSenha(db: DbOuTx, id: number, novaSenha: string) {
  const senhaHash = await gerarHash(novaSenha);
  await db.usuario.update({
    where: { id },
    data: { senhaHash, falhasLogin: 0, primeiraFalhaEm: null, bloqueadoAte: null },
  });
  await encerrarSessoesDoUsuario(db, id);
}
