import { randomInt } from "node:crypto";
import { falhar } from "../../lib/erros.ts";

const CODIGO = /^[a-z0-9-]{3,40}$/;
const SCHEMA = /^id_[a-z0-9_]{3,40}_[0-9]{6}$/;

/** Regimes de trabalho de uma empresa. */
export const REGIMES = ["PJ", "CLT"] as const;
export type Regime = (typeof REGIMES)[number];

/** Mês do regime inicial: antes de qualquer mês que o sistema mostra, para ele valer desde o começo. */
export const INICIO_DO_REGIME = { ano: 2000, mes: 1 };

/** Código como fica guardado: em minúsculas e sem espaços nas pontas. */
export function normalizarCodigo(codigo: string): string {
  return (codigo ?? "").trim().toLowerCase();
}

/** Valida o código de uma empresa e devolve como fica guardado. */
export function validarCodigo(codigo: string): string {
  const normalizado = normalizarCodigo(codigo);
  if (!CODIGO.test(normalizado)) {
    falhar("Código da empresa: use de 3 a 40 letras sem acento, números ou hífens.");
  }
  return normalizado;
}

/** Valida o nome de uma empresa e devolve como fica guardado. */
export function validarNomeDaEmpresa(nome: string): string {
  const limpo = (nome ?? "").trim();
  if (!limpo || limpo.length > 80) falhar("Informe o nome da empresa, com até 80 caracteres.");
  return limpo;
}

/** Valida o regime de trabalho, digitado em maiúsculas ou minúsculas. */
export function validarRegime(regime: string): Regime {
  const digitado = (regime ?? "").trim().toUpperCase();
  return REGIMES.find((r) => r === digitado) ?? falhar("Regime: escolha PJ ou CLT.");
}

/** Nome do schema de uma nova empresa, com final aleatório: `santos-bnr` vira `id_santos_bnr_654321`. */
export function gerarSchema(codigo: string): string {
  const final = String(randomInt(1_000_000)).padStart(6, "0");
  return `id_${validarCodigo(codigo).replaceAll("-", "_")}_${final}`;
}

/** Confere o formato antes de usar o nome em uma conexão ou em SQL. */
export function schemaValido(schema: string): boolean {
  return SCHEMA.test(schema);
}
