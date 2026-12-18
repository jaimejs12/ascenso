/**
 * Fechas de juego: un "día" es una fecha de calendario en Europe/Madrid
 * con formato ISO `YYYY-MM-DD`. Toda la aritmética se hace sobre esa cadena
 * (vía UTC a mediodía), así que los cambios de hora no afectan.
 */
export type DayKey = string & { readonly __brand: "DayKey" };

export const TIME_ZONE = "Europe/Madrid";

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

const madridFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const madridTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function asDayKey(value: string): DayKey {
  if (!DAY_RE.test(value)) throw new Error(`Fecha inválida: ${value}`);
  return value as DayKey;
}

let clockOverride: DayKey | null = null;

/** Solo para pruebas en local (datos de demostración): fija qué día es "hoy". */
export function setClockOverride(day: DayKey | null): void {
  clockOverride = day;
}

/**
 * Hora (Madrid) a la que cambia el día de juego. Lo que haces entre las 00:00
 * y las 03:59 cuenta para el día anterior (p. ej. leer en la cama).
 */
export const DAY_START_HOUR = 4;

/** Día de juego al que pertenece un instante (sin argumento: hoy). */
export function madridDay(instant?: Date): DayKey {
  if (!instant && clockOverride) return clockOverride;
  const at = instant ?? new Date();
  const date = madridFormatter.format(at) as DayKey;
  const hour = Number(madridTimeFormatter.format(at).slice(0, 2));
  return hour < DAY_START_HOUR ? addDays(date, -1) : date;
}

/** Hora local de Madrid "HH:MM" de un instante. */
export function madridTime(instant: Date = new Date()): string {
  return madridTimeFormatter.format(instant);
}

function toUtcNoon(day: DayKey): Date {
  return new Date(`${day}T12:00:00Z`);
}

export function addDays(day: DayKey, n: number): DayKey {
  const d = toUtcNoon(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10) as DayKey;
}

/** Diferencia en días (b − a). */
export function diffDays(a: DayKey, b: DayKey): number {
  return Math.round((toUtcNoon(b).getTime() - toUtcNoon(a).getTime()) / 86_400_000);
}

/** 1 = lunes … 7 = domingo. */
export function isoWeekday(day: DayKey): number {
  const w = toUtcNoon(day).getUTCDay();
  return w === 0 ? 7 : w;
}

export function monthKey(day: DayKey): string {
  return day.slice(0, 7);
}

export function* eachDay(from: DayKey, toInclusive: DayKey): Generator<DayKey> {
  for (let d = from; d <= toInclusive; d = addDays(d, 1)) yield d;
}

/** Milisegundos hasta el próximo cambio de día de juego (04:00 de Madrid). */
export function msUntilDayChange(now: Date = new Date()): number {
  const today = madridDay(now);
  const tomorrow = addDays(today, 1);
  // Busca el primer instante cuyo día de juego sea "mañana" (precisión de 1 min).
  let lo = now.getTime();
  let hi = lo + 26 * 3_600_000;
  while (hi - lo > 60_000) {
    const mid = Math.floor((lo + hi) / 2);
    if (madridDay(new Date(mid)) >= tomorrow) hi = mid;
    else lo = mid;
  }
  return hi - now.getTime();
}

const WEEKDAY_NAMES = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const MONTH_NAMES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function formatDayEs(day: DayKey): string {
  const [, m, d] = day.split("-").map(Number);
  const text = `${WEEKDAY_NAMES[isoWeekday(day) - 1]} ${d} ${MONTH_NAMES[(m ?? 1) - 1]}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}
