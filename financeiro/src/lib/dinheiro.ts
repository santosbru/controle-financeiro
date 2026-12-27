import Decimal from "decimal.js";
import { falhar } from "./erros";

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export { Decimal };

type Valor = Decimal | string | number | { toString(): string };

export function dec(v: Valor | null | undefined): Decimal {
  if (v === null || v === undefined) return new Decimal(0);
  return new Decimal(v.toString());
}

/** Arredonda para 2 casas, half-up. */
export function arred2(v: Valor): Decimal {
  return dec(v).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function soma(valores: Valor[]): Decimal {
  return valores.reduce<Decimal>((acc, v) => acc.plus(dec(v)), new Decimal(0));
}

const fmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatarBRL(v: Valor | null | undefined): string {
  return fmt.format(dec(v).toNumber());
}

const fmtMilhar = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Valor com separador de milhar e 2 casas, sem símbolo (para tabelas que indicam a moeda no cabeçalho). */
export function formatarMilhar(v: Valor | null | undefined): string {
  return fmtMilhar.format(dec(v).toNumber());
}

/** Formata número com 2 casas no padrão pt-BR, sem símbolo (para campos de formulário). */
export function formatarNumero(v: Valor | null | undefined): string {
  return dec(v).toFixed(2).replace(".", ",");
}

/**
 * Lê um valor digitado ("1.234,56", "1234,56", "1234.56").
 * Recusa valores com mais de 2 casas decimais.
 */
export function lerValor(entrada: string | null | undefined, campo = "Valor"): Decimal {
  const texto = (entrada ?? "").trim().replace(/^R\$\s*/, "").replace(/\s/g, "");
  if (!texto) falhar(`${campo}: informe um valor.`);
  let normal = texto;
  if (normal.includes(",")) normal = normal.replace(/\./g, "").replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(normal)) falhar(`${campo}: valor inválido.`);
  const d = new Decimal(normal);
  if (d.decimalPlaces() > 2) falhar(`${campo}: use no máximo duas casas decimais.`);
  return d;
}

export function lerValorPositivo(entrada: string | null | undefined, campo = "Valor"): Decimal {
  const d = lerValor(entrada, campo);
  if (d.lte(0)) falhar(`${campo}: deve ser maior que zero.`);
  return d;
}
