// Credenciais dos sistemas externos. As senhas ficam cifradas e nunca são devolvidas à tela.
import { cifrar, decifrar, temChave } from "@/lib/cripto";
import type { DbOuTx } from "@/lib/db";
import { falhar } from "@/lib/erros";
import { obterConfiguracao } from "@/modulos/configuracoes/servico";

export type SistemaExterno = "liveops" | "orbit";

const COLUNA = { liveops: "senhaLiveops", orbit: "senhaOrbit" } as const;

export type DadosIntegracao = {
  email: string;
  senhaLiveops: string;
  senhaOrbit: string;
  liveopsUsuarioId: string;
  liveopsRecursoId: string;
};

/** Dados para a tela: informa se há senha salva, sem o valor. */
export async function obterIntegracao(db: DbOuTx) {
  const c = await obterConfiguracao(db);
  return {
    email: c.emailIntegracao,
    temSenhaLiveops: c.senhaLiveops !== null,
    temSenhaOrbit: c.senhaOrbit !== null,
    liveopsUsuarioId: c.liveopsUsuarioId,
    liveopsRecursoId: c.liveopsRecursoId,
    temChave: temChave(),
  };
}

function lerId(texto: string, campo: string): number | null {
  const t = texto.trim();
  if (!t) return null;
  const n = Number(t);
  if (!/^\d+$/.test(t) || n < 1 || n > 2147483647) falhar(`${campo}: informe um número inteiro positivo.`);
  return n;
}

/** Senha em branco mantém a atual. */
export async function salvarIntegracao(db: DbOuTx, d: DadosIntegracao, usuarioId: number) {
  const email = d.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) falhar("E-mail inválido.");
  const data = {
    emailIntegracao: email || null,
    liveopsUsuarioId: lerId(d.liveopsUsuarioId, "Id do usuário no LiveOps"),
    liveopsRecursoId: lerId(d.liveopsRecursoId, "Id do recurso técnico no LiveOps"),
    ...(d.senhaLiveops ? { senhaLiveops: cifrar(d.senhaLiveops, COLUNA.liveops) } : {}),
    ...(d.senhaOrbit ? { senhaOrbit: cifrar(d.senhaOrbit, COLUNA.orbit) } : {}),
    updatedBy: usuarioId,
  };
  await obterConfiguracao(db);
  await db.configuracao.update({ where: { id: 1 }, data });
}

export async function removerSenha(db: DbOuTx, sistema: string, usuarioId: number) {
  if (sistema !== "liveops" && sistema !== "orbit") falhar("Sistema inválido.");
  await obterConfiguracao(db);
  await db.configuracao.update({ where: { id: 1 }, data: { [COLUNA[sistema]]: null, updatedBy: usuarioId } });
}

/** E-mail e senha para login no LiveOps. */
export async function credenciaisLiveops(db: DbOuTx) {
  const c = await obterConfiguracao(db);
  if (!c.emailIntegracao) falhar("Informe o e-mail da integração em Configurações.");
  if (!c.senhaLiveops) falhar("Informe a senha do LiveOps em Configurações.");
  return {
    email: c.emailIntegracao,
    senha: decifrar(c.senhaLiveops, COLUNA.liveops),
    usuarioId: c.liveopsUsuarioId,
    recursoId: c.liveopsRecursoId,
  };
}
