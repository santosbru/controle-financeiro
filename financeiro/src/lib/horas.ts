import { falhar } from "./erros";

/** Converte "HH:MM" em minutos desde 00:00. Aceita "24:00" (fim do dia). */
export function lerHora(texto: string | null | undefined, campo = "Hora"): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec((texto ?? "").trim());
  if (!m) falhar(`${campo}: use o formato HH:MM.`);
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (min > 59 || h > 24 || (h === 24 && min !== 0)) falhar(`${campo}: horário inválido.`);
  return h * 60 + min;
}

/** Minutos desde 00:00 -> "HH:MM". */
export function formatarHora(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Duração em minutos -> "8h30" (ou "8h"). */
export function formatarDuracao(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, "0")}`;
}
