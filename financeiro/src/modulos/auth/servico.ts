import { createHash, randomBytes } from "node:crypto";
import type { DbOuTx } from "@/lib/db";
import { ErroNegocio, falhar } from "@/lib/erros";
import { regimeAtual } from "@/modulos/regime/vigencias";
import { conferirSenha, gerarHash, validarNome, validarUsuario } from "./credenciais";
import {
  IDS_MODULOS,
  LOGIN_BLOQUEIO_MS,
  LOGIN_JANELA_MS,
  LOGIN_MAX_FALHAS,
  MAX_USUARIOS,
  SESSAO_INATIVIDADE_MS,
  SESSAO_MAXIMA_MS,
  type UsuarioSessao,
} from "./regras";

function filtrarModulos(modulos: string[]): string[] {
  return [...new Set(modulos.filter((m) => IDS_MODULOS.includes(m)))];
}

// --- Login e bloqueio -------------------------------------------------------

const MSG_LOGIN = "Empresa, usuário ou senha inválidos.";
export const MSG_BLOQUEIO = "Muitas tentativas com senha errada. Tente novamente em 15 minutos.";

/** Recusa sem dizer o que está errado e em tempo parecido com o de conferir uma senha guardada. */
export async function recusarLogin(senha: string, mensagem = MSG_LOGIN): Promise<never> {
  await conferirSenha("$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHRzYWx0$1Q6dcwWmmHXgFl3ccMs0dQ", senha ?? "");
  throw new ErroNegocio(mensagem);
}

type Tentativas = { falhasLogin: number; primeiraFalhaEm: Date | null; bloqueadoAte: Date | null };

/** Tentativas de uma conta depois de um login certo. */
export const SEM_FALHAS: Tentativas = { falhasLogin: 0, primeiraFalhaEm: null, bloqueadoAte: null };

/**
 * Confere a senha de um usuário de empresa ou de um gestor e bloqueia a conta depois de cinco
 * erros em 15 minutos. `gravar` guarda as tentativas na conta.
 */
export async function conferirConta(
  conta: Tentativas & { senhaHash: string },
  senha: string,
  agora: Date,
  mensagem: string,
  gravar: (tentativas: Partial<Tentativas>) => Promise<unknown>,
) {
  if (conta.bloqueadoAte && conta.bloqueadoAte > agora) throw new ErroNegocio(MSG_BLOQUEIO);
  if (await conferirSenha(conta.senhaHash, senha ?? "")) return;

  const janelaVencida = !conta.primeiraFalhaEm || agora.getTime() - conta.primeiraFalhaEm.getTime() > LOGIN_JANELA_MS;
  const falhas = janelaVencida ? 1 : conta.falhasLogin + 1;
  if (falhas >= LOGIN_MAX_FALHAS) {
    await gravar({ ...SEM_FALHAS, bloqueadoAte: new Date(agora.getTime() + LOGIN_BLOQUEIO_MS) });
    throw new ErroNegocio(MSG_BLOQUEIO);
  }
  await gravar({ falhasLogin: falhas, primeiraFalhaEm: janelaVencida ? agora : conta.primeiraFalhaEm });
  throw new ErroNegocio(mensagem);
}

export async function autenticar(db: DbOuTx, usuario: string, senha: string, agora: Date) {
  const u = await db.usuario.findUnique({ where: { usuario: (usuario ?? "").trim() } });
  if (!u) return recusarLogin(senha);
  const gravar = (data: Partial<Tentativas>) => db.usuario.update({ where: { id: u.id }, data });
  await conferirConta(u, senha, agora, MSG_LOGIN, gravar);
  if (!u.ativo) throw new ErroNegocio("Este usuário está desativado.");
  await gravar(SEM_FALHAS);
  return u;
}

// --- Sessões ----------------------------------------------------------------

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function gerarToken(): string {
  return randomBytes(32).toString("base64url");
}

/** A sessão expira após 8 h sem uso ou 7 dias desde o login. */
export function sessaoVencida(s: { criadaEm: Date; ultimoUsoEm: Date }, agora: Date): boolean {
  return (
    agora.getTime() - s.ultimoUsoEm.getTime() > SESSAO_INATIVIDADE_MS ||
    agora.getTime() - s.criadaEm.getTime() > SESSAO_MAXIMA_MS
  );
}

/** O último uso é atualizado no máximo uma vez por minuto. */
export function usoAntigo(s: { ultimoUsoEm: Date }, agora: Date): boolean {
  return agora.getTime() - s.ultimoUsoEm.getTime() > 60_000;
}

export async function criarSessao(db: DbOuTx, usuarioId: number, agora: Date): Promise<string> {
  const token = gerarToken();
  await db.sessao.create({
    data: { tokenHash: hashToken(token), usuarioId, criadaEm: agora, ultimoUsoEm: agora },
  });
  return token;
}

/** Valida a sessão. Retorna o usuário ou null (sessão inválida, vencida ou usuário desativado). */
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
  if (sessaoVencida(s, agora) || !s.usuario.ativo) {
    await db.sessao.deleteMany({ where: { id: s.id } });
    return null;
  }
  if (usoAntigo(s, agora)) await db.sessao.update({ where: { id: s.id }, data: { ultimoUsoEm: agora } });
  return {
    id: s.usuario.id,
    nome: s.usuario.nome,
    usuario: s.usuario.usuario,
    admin: s.usuario.admin,
    modulos: s.usuario.permissoes.map((p) => p.modulo),
    regime: await regimeAtual(db, agora),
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
  const nome = validarNome(dados.nome);
  const usuario = validarUsuario(dados.usuario);
  if ((await db.usuario.count()) >= MAX_USUARIOS) falhar(`O limite é de ${MAX_USUARIOS} usuários.`);
  if (await db.usuario.findUnique({ where: { usuario } })) {
    falhar("Já existe um usuário com esse nome de acesso.");
  }
  const senhaHash = await gerarHash(dados.senha);
  return db.usuario.create({
    data: {
      nome,
      usuario,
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
  const nome = validarNome(dados.nome);
  if (u.admin && !dados.ativo) falhar("O administrador não pode ser desativado.");
  if (id === adminId && !dados.ativo) falhar("Você não pode desativar a própria conta.");
  await db.usuario.update({ where: { id }, data: { nome, ativo: dados.ativo } });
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
