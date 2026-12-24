import { dataDb, dataIso } from "./datas";

const DIA_MS = 24 * 60 * 60 * 1000;
const FIXOS = ["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"];

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
export function pascoa(ano: number): Date {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - Math.floor(b / 4) - g + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return dataDb(ano, Math.floor(n / 31), (n % 31) + 1);
}

/**
 * Fim de semana ou feriado nacional. Carnaval e Corpus Christi são ponto facultativo, mas contam aqui.
 * Feriados estaduais e municipais não são considerados.
 */
export function diaNaoUtil(data: Date): boolean {
  const semana = data.getUTCDay();
  if (semana === 0 || semana === 6) return true;
  if (FIXOS.includes(dataIso(data).slice(5))) return true;
  const distancia = Math.round((data.getTime() - pascoa(data.getUTCFullYear()).getTime()) / DIA_MS);
  return [-48, -47, -2, 60].includes(distancia);
}
