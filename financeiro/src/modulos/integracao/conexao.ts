// Conexão com os sistemas externos em duas etapas: senha e, quando pedido, o código enviado por e-mail.
import type { Configuracao } from "@/generated/prisma/client";
import type { Db } from "@/lib/db";
import { falhar } from "@/lib/erros";
import { obterConfiguracao } from "@/modulos/configuracoes/servico";
import { credenciaisLiveops, credenciaisOrbit } from "./credenciais";
import { ErroExterno, type Fetch, PRAZO_ESGOTADO, type ResultadoLogin } from "./http";
import { criarLiveops } from "./liveops";
import { criarPortal } from "./portal";
import { lerSessao, type SistemaExterno, trocarSessao } from "./sessao";

type Ctx = { usuarioId: number; agora: Date };
type Login = { entrar(): Promise<ResultadoLogin>; confirmar(codigo: string, mfaSession: string): Promise<ResultadoLogin> };

const PRAZO_CODIGO_MS = 10 * 60 * 1000;
/** A sessão é dada como expirada um pouco antes, para não cair no meio de um envio. */
const FOLGA_TOKEN_MS = 5 * 60 * 1000;

export const NOME_SISTEMA: Record<SistemaExterno, string> = { liveops: "LiveOps", orbit: "portal Orbit" };

const clienteLiveops = (c: Configuracao, buscar?: Fetch, token?: string) =>
  criarLiveops({ url: process.env.LIVEOPS_API_URL, ...credenciaisLiveops(c), token, fetch: buscar });

const LOGIN: Record<SistemaExterno, (c: Configuracao, buscar?: Fetch) => Login> = {
  liveops: clienteLiveops,
  orbit: (c, buscar) => criarPortal({ url: process.env.PORTAL_API_URL, ...credenciaisOrbit(c), fetch: buscar }),
};

/** Expiração escrita em um JWT, ou null quando o token não a informa. */
export function validadeDoToken(token: string): Date | null {
  try {
    const { exp } = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    return typeof exp === "number" && Number.isFinite(exp) ? new Date(exp * 1000) : null;
  } catch {
    return null;
  }
}

function sessaoDe(r: ResultadoLogin, agora: Date, prazoCodigo: Date) {
  if (r.tipo === "codigo") return { sessao: { tipo: "pendente", mfaSession: r.mfaSession } as const, expiraEm: prazoCodigo };
  // Vale o que vencer primeiro entre o que a resposta e o próprio token informam.
  const prazos = [r.duracaoSeg ? new Date(agora.getTime() + r.duracaoSeg * 1000) : null, r.expiraEm, validadeDoToken(r.token)]
    .filter((d) => d instanceof Date)
    .map((d) => d.getTime());
  return {
    sessao: { tipo: "ativa", token: r.token, ...(r.chaveApi ? { chaveApi: r.chaveApi } : {}) } as const,
    expiraEm: prazos.length ? new Date(Math.min(...prazos) - FOLGA_TOKEN_MS) : null,
  };
}

const mudou = (s: SistemaExterno) =>
  falhar(`A conexão foi alterada enquanto o ${NOME_SISTEMA[s]} respondia. Confira o estado e tente de novo.`);

/** Primeira etapa; repetir pede um novo código. Devolve se o sistema exige o código. */
export async function conectar(db: Db, sistema: SistemaExterno, ctx: Ctx, buscar?: Fetch): Promise<"conectado" | "codigo"> {
  const config = await obterConfiguracao(db);
  const r = await LOGIN[sistema](config, buscar).entrar();
  const nova = sessaoDe(r, ctx.agora, new Date(ctx.agora.getTime() + PRAZO_CODIGO_MS));
  if (!(await trocarSessao(db, sistema, config, nova, ctx.usuarioId))) mudou(sistema);
  return r.tipo === "ativa" ? "conectado" : "codigo";
}

/** Segunda etapa. O código só passa por aqui: não é gravado nem entra em mensagens. */
export async function confirmarCodigo(db: Db, sistema: SistemaExterno, codigo: string, ctx: Ctx, buscar?: Fetch): Promise<void> {
  if (!/^\d{6}$/.test(codigo)) falhar("Informe os 6 dígitos do código.");
  const config = await obterConfiguracao(db);
  const cliente = LOGIN[sistema](config, buscar);
  const atual = lerSessao(config, sistema, ctx.agora);
  if (atual?.sessao.tipo !== "pendente" || !atual.expiraEm || atual.expirada) falhar(PRAZO_ESGOTADO);
  let r: ResultadoLogin;
  try {
    r = await cliente.confirmar(codigo, atual.sessao.mfaSession);
  } catch (e) {
    // Fora do ar ou código errado, dá para tentar de novo; nos demais casos o sistema encerrou a tentativa.
    if (e instanceof ErroExterno && (e.tipo === "login" || e.tipo === "prazo" || e.tipo === "bloqueado")) {
      await trocarSessao(db, sistema, config, null, ctx.usuarioId);
    }
    throw e;
  }
  if (!(await trocarSessao(db, sistema, config, sessaoDe(r, ctx.agora, atual.expiraEm), ctx.usuarioId))) mudou(sistema);
  if (r.tipo === "codigo") throw new ErroExterno("codigo", r.motivo ?? `O ${NOME_SISTEMA[sistema]} pediu um novo código.`);
}

/** Sessão salva e válida. Nunca inicia login: sem ela, orienta a conectar. */
function exigirSessao(config: Configuracao, sistema: SistemaExterno, agora: Date) {
  const orientacao = `Conecte ao ${NOME_SISTEMA[sistema]} em Configurações.`;
  const atual = lerSessao(config, sistema, agora);
  if (atual?.sessao.tipo !== "ativa") falhar(orientacao);
  if (atual.expirada) falhar(`A conexão com o ${NOME_SISTEMA[sistema]} expirou. ${orientacao}`);
  return atual.sessao;
}

/** Cliente do LiveOps com a sessão salva. */
export async function abrirLiveops(db: Db, ctx: Ctx, buscar?: Fetch) {
  const config = await obterConfiguracao(db);
  const { usuarioId, recursoId } = credenciaisLiveops(config);
  const { token } = exigirSessao(config, "liveops", ctx.agora);
  return {
    cliente: clienteLiveops(config, buscar, token),
    usuarioId,
    recursoId,
    /** Apaga a sessão que o LiveOps deixou de aceitar, sem tocar em uma conexão mais nova. */
    esquecerSessao: () => trocarSessao(db, "liveops", config, null, ctx.usuarioId),
  };
}

/** Cliente do portal com a sessão salva. */
export async function abrirPortal(db: Db, ctx: Ctx, buscar?: Fetch) {
  const config = await obterConfiguracao(db);
  const credenciais = credenciaisOrbit(config);
  const { token, chaveApi } = exigirSessao(config, "orbit", ctx.agora);
  if (!chaveApi) falhar("Conecte de novo ao portal Orbit em Configurações.");
  return {
    cliente: criarPortal({ url: process.env.PORTAL_API_URL, ...credenciais, sessao: { token, chaveApi }, fetch: buscar }),
    esquecerSessao: () => trocarSessao(db, "orbit", config, null, ctx.usuarioId),
  };
}
