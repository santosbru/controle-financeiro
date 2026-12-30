// Sessão salva de cada sistema externo: evita pedir um código por e-mail a cada operação.
import type { Configuracao } from "@/generated/prisma/client";
import { cifrar, decifrar } from "@/lib/cripto";
import type { DbOuTx } from "@/lib/db";
import { ErroNegocio, falhar } from "@/lib/erros";
import { obterConfiguracao } from "@/modulos/configuracoes/servico";

export type SistemaExterno = "liveops" | "orbit";

/** `pendente`: a senha foi aceita e falta o código enviado por e-mail. */
export type Sessao = { tipo: "ativa"; token: string; chaveApi?: string } | { tipo: "pendente"; mfaSession: string };

/** O que a tela pode saber da conexão, sem token nem sessão. */
export type EstadoConexao = { estado: "desconectado" | "pendente" | "ativa" | "expirada"; expiraEm: Date | null };

const COLUNAS = {
  liveops: { valor: "sessaoLiveops", expira: "sessaoLiveopsExpiraEm", senha: "senhaLiveops" },
  orbit: { valor: "sessaoOrbit", expira: "sessaoOrbitExpiraEm", senha: "senhaOrbit" },
} as const;

/** Campos que apagam a sessão, para juntar a outra gravação em Configuracao. */
export function semSessao(sistema: SistemaExterno) {
  const c = COLUNAS[sistema];
  return { [c.valor]: null, [c.expira]: null };
}

export function lerSistema(sistema: string): SistemaExterno {
  if (sistema !== "liveops" && sistema !== "orbit") falhar("Sistema inválido.");
  return sistema;
}

/** Sessão salva, com o prazo. Falha se a chave de cifragem mudou. */
export function lerSessao(c: Configuracao, sistema: SistemaExterno, agora: Date) {
  const { valor, expira } = COLUNAS[sistema];
  const cifrada = c[valor];
  if (!cifrada) return null;
  const expiraEm = c[expira];
  return {
    sessao: JSON.parse(decifrar(cifrada, valor)) as Sessao,
    expiraEm,
    expirada: expiraEm !== null && expiraEm <= agora,
  };
}

export function estadoConexao(c: Configuracao, sistema: SistemaExterno, agora: Date): EstadoConexao {
  try {
    const s = lerSessao(c, sistema, agora);
    if (!s) return { estado: "desconectado", expiraEm: null };
    // Um código que não foi informado a tempo equivale a não ter começado.
    if (s.sessao.tipo === "pendente") return { estado: s.expirada ? "desconectado" : "pendente", expiraEm: s.expiraEm };
    return { estado: s.expirada ? "expirada" : "ativa", expiraEm: s.expiraEm };
  } catch (e) {
    // Chave trocada: a tela continua abrindo para informar as senhas de novo.
    if (e instanceof ErroNegocio) return { estado: "desconectado", expiraEm: null };
    throw e;
  }
}

/**
 * Grava (ou apaga, com null) a sessão só se e-mail, senha e sessão continuam como em `lida`: a chamada
 * externa demora, e nesse meio-tempo alguém pode ter trocado a senha, desconectado ou concluído a conexão.
 */
export async function trocarSessao(
  db: DbOuTx,
  sistema: SistemaExterno,
  lida: Configuracao,
  nova: { sessao: Sessao; expiraEm: Date | null } | null,
  usuarioId: number,
): Promise<boolean> {
  const { valor, expira, senha } = COLUNAS[sistema];
  const r = await db.configuracao.updateMany({
    where: { id: 1, emailIntegracao: lida.emailIntegracao, [senha]: lida[senha], [valor]: lida[valor] },
    data: {
      ...(nova ? { [valor]: cifrar(JSON.stringify(nova.sessao), valor), [expira]: nova.expiraEm } : semSessao(sistema)),
      updatedBy: usuarioId,
    },
  });
  return r.count === 1;
}

export async function desconectar(db: DbOuTx, sistema: string, usuarioId: number) {
  const s = lerSistema(sistema);
  await obterConfiguracao(db);
  await db.configuracao.update({ where: { id: 1 }, data: { ...semSessao(s), updatedBy: usuarioId } });
}
