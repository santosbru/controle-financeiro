import { falhar } from "./erros";

/** Fuso usado para decidir datas de negócio. */
export const FUSO = "America/Sao_Paulo";

export type AnoMes = { ano: number; mes: number };
export type Dia = AnoMes & { dia: number };

const partesFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Data (ano, mês, dia) de um instante, no fuso de São Paulo. */
export function diaEmSP(instante: Date): Dia {
  const [a, m, d] = partesFmt.format(instante).split("-").map(Number);
  return { ano: a, mes: m, dia: d };
}

/** Data de hoje no fuso de São Paulo. */
export function hoje(agora: Date = new Date()): Dia {
  return diaEmSP(agora);
}

/** Valor para colunas DATE: meia-noite UTC do dia. */
export function dataDb(ano: number, mes: number, dia: number): Date {
  return new Date(Date.UTC(ano, mes - 1, dia));
}

export function hojeDb(agora: Date = new Date()): Date {
  const h = hoje(agora);
  return dataDb(h.ano, h.mes, h.dia);
}

/** Lê uma coluna DATE (meia-noite UTC) como dia de negócio. */
export function diaDeDb(d: Date): Dia {
  return { ano: d.getUTCFullYear(), mes: d.getUTCMonth() + 1, dia: d.getUTCDate() };
}

export function ultimoDiaDoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

/** Dia limitado ao último dia do mês (ex.: dia 31 em fevereiro -> 28/29). */
export function diaNoMes(ano: number, mes: number, dia: number): number {
  return Math.min(dia, ultimoDiaDoMes(ano, mes));
}

export function chaveMes({ ano, mes }: AnoMes): number {
  return ano * 12 + (mes - 1);
}

export function compararMes(a: AnoMes, b: AnoMes): number {
  return chaveMes(a) - chaveMes(b);
}

export function somarMeses({ ano, mes }: AnoMes, n: number): AnoMes {
  const k = ano * 12 + (mes - 1) + n;
  return { ano: Math.floor(k / 12), mes: (k % 12) + 1 };
}

export function mesDe(d: Dia | AnoMes): AnoMes {
  return { ano: d.ano, mes: d.mes };
}

export function mesmoMes(a: AnoMes, b: AnoMes): boolean {
  return a.ano === b.ano && a.mes === b.mes;
}

export function compararDia(a: Dia, b: Dia): number {
  return compararMes(a, b) || a.dia - b.dia;
}

/** Lê "AAAA-MM-DD" (input type=date). */
export function lerData(texto: string | null | undefined, campo = "Data"): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((texto ?? "").trim());
  if (!m) falhar(`${campo}: informe uma data válida.`);
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mes < 1 || mes > 12 || dia < 1 || dia > ultimoDiaDoMes(ano, mes)) falhar(`${campo}: data inválida.`);
  return dataDb(ano, mes, dia);
}

/** Lê "AAAA-MM" (input type=month). */
export function lerMes(texto: string | null | undefined, campo = "Mês"): AnoMes {
  const m = /^(\d{4})-(\d{2})$/.exec((texto ?? "").trim());
  const [ano, mes] = [Number(m?.[1]), Number(m?.[2])];
  if (!(ano >= 2000 && ano <= 2100 && mes >= 1 && mes <= 12)) falhar(`${campo}: informe um mês válido.`);
  return { ano, mes };
}

/** Mês -> "AAAA-MM". */
export function mesIso({ ano, mes }: AnoMes): string {
  return `${ano}-${String(mes).padStart(2, "0")}`;
}

/** Date (DATE do banco) -> "AAAA-MM-DD". */
export function dataIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Date (DATE do banco) -> "dd/mm/aaaa". */
export function formatarData(d: Date | null | undefined): string {
  if (!d) return "";
  const { ano, mes, dia } = diaDeDb(d);
  return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${ano}`;
}

const dataHoraFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, dateStyle: "short", timeStyle: "short" });

/** Instante -> "dd/mm/aaaa, hh:mm" no fuso de São Paulo. */
export function formatarDataHora(instante: Date): string {
  return dataHoraFmt.format(instante);
}

export const NOMES_MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function nomeMes({ ano, mes }: AnoMes): string {
  return `${NOMES_MESES[mes - 1]} de ${ano}`;
}

/** Lê ano/mês de parâmetros de URL, com padrão. */
export function lerAnoMes(ano: unknown, mes: unknown, padrao: AnoMes): AnoMes {
  const a = Number(ano);
  const m = Number(mes);
  if (Number.isInteger(a) && a >= 2000 && a <= 2100 && Number.isInteger(m) && m >= 1 && m <= 12) {
    return { ano: a, mes: m };
  }
  return padrao;
}
