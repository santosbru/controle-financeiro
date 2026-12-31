// Login e sessão do gestor, que cadastra as empresas. Fica no cadastro central, com tabela e cookie
// próprios: não dá acesso aos módulos, e a sessão de uma empresa não dá acesso à gestão.
import type { DbCentral } from "@/lib/db-central";
import { conferirConta, gerarToken, hashToken, recusarLogin, SEM_FALHAS, sessaoVencida, usoAntigo } from "./servico";

const MSG_LOGIN = "Usuário ou senha inválidos.";

/** Confere o usuário e a senha, abre a sessão e devolve o valor do cookie. */
export async function entrarNaGestao(
  central: DbCentral,
  dados: { usuario: string; senha: string },
  agora: Date,
): Promise<string> {
  const g = await central.gestor.findUnique({ where: { usuario: (dados.usuario ?? "").trim() } });
  if (!g) return recusarLogin(dados.senha, MSG_LOGIN);
  await conferirConta(g, dados.senha, agora, MSG_LOGIN, (data) => central.gestor.update({ where: { id: g.id }, data }));
  const token = gerarToken();
  await central.gestor.update({
    where: { id: g.id },
    data: { ...SEM_FALHAS, sessoes: { create: { tokenHash: hashToken(token), criadaEm: agora, ultimoUsoEm: agora } } },
  });
  return token;
}

/** Valida o cookie. Retorna o gestor ou null (sessão inválida ou vencida). */
export async function validarSessaoDoGestor(central: DbCentral, token: string | undefined, agora: Date) {
  if (!token) return null;
  const s = await central.sessaoGestor.findUnique({ where: { tokenHash: hashToken(token) }, include: { gestor: true } });
  if (!s) return null;
  if (sessaoVencida(s, agora)) {
    await central.sessaoGestor.deleteMany({ where: { id: s.id } });
    return null;
  }
  if (usoAntigo(s, agora)) await central.sessaoGestor.update({ where: { id: s.id }, data: { ultimoUsoEm: agora } });
  return { id: s.gestor.id, usuario: s.gestor.usuario };
}

export async function encerrarSessaoDoGestor(central: DbCentral, token: string | undefined) {
  if (token) await central.sessaoGestor.deleteMany({ where: { tokenHash: hashToken(token) } });
}
