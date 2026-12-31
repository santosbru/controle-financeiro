// Login e sessão presos a uma empresa. O cookie guarda `<id da empresa>.<token>` e o token só existe
// no schema dela: trocar o id leva a um schema em que ele não é encontrado.
import { clienteDaEmpresa } from "@/lib/db";
import type { DbCentral } from "@/lib/db-central";
import { normalizarCodigo } from "@/modulos/empresas/regras";
import { autenticar, criarSessao, recusarLogin, validarSessao } from "./servico";

function lerCookie(cookie: string | undefined) {
  const partes = /^([1-9]\d{0,8})\.([\w-]+)$/.exec(cookie ?? "");
  return partes && { empresaId: Number(partes[1]), token: partes[2] };
}

/** Confere o código da empresa, o usuário e a senha, abre a sessão e devolve o valor do cookie. */
export async function entrarNaEmpresa(
  central: DbCentral,
  dados: { codigo: string; usuario: string; senha: string },
  agora: Date,
): Promise<string> {
  const empresa = await central.empresa.findUnique({ where: { codigo: normalizarCodigo(dados.codigo) } });
  if (empresa?.situacao !== "ATIVA") return recusarLogin(dados.senha);
  const db = clienteDaEmpresa(empresa.schema);
  const u = await autenticar(db, dados.usuario, dados.senha, agora);
  return `${empresa.id}.${await criarSessao(db, u.id, agora)}`;
}

/** Valida o cookie: a empresa precisa estar ativa e a sessão precisa existir no schema dela. */
export async function validarSessaoDaEmpresa(central: DbCentral, cookie: string | undefined, agora: Date) {
  const lido = lerCookie(cookie);
  if (!lido) return null;
  const empresa = await central.empresa.findUnique({ where: { id: lido.empresaId } });
  if (empresa?.situacao !== "ATIVA") return null;
  const db = clienteDaEmpresa(empresa.schema);
  const usuario = await validarSessao(db, lido.token, agora);
  return usuario && { empresa, db, usuario, token: lido.token };
}
