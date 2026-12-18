/**
 * Mazmorras: un reto por semana ISO (lunes a domingo), rotando. Se evalúan en
 * el motor con los mismos datos que todo lo demás y dan una recompensa de XP
 * el día en que se completan. Los rivales llevan esa recompensa en su curva.
 */
import { addDays, diffDays, isoWeekday, type DayKey } from "@/lib/time/madrid";

export const EVENT_XP = 150;
/** Lunes de la semana en que empieza la temporada (la rotación cuenta desde aquí). */
export const EVENT_EPOCH = "2026-12-14" as DayKey;

export type EventRule =
  | { kind: "perfect"; n: number }
  | { kind: "qualify"; n: number }
  | { kind: "habit"; key: string; n: number }
  | { kind: "all"; key: "gym" | "run" }
  | { kind: "records"; n: number };

export interface EventDef {
  id: string;
  name: string;
  desc: string;
  rule: EventRule;
}

export const EVENTS: readonly EventDef[] = [
  { id: "soles", name: "Mazmorra de los Tres Soles", desc: "3 días perfectos esta semana.", rule: { kind: "perfect", n: 3 } },
  { id: "hierro", name: "Forja de Hierro", desc: "Completa todos los entrenos de gimnasio de la semana.", rule: { kind: "all", key: "gym" } },
  { id: "oasis", name: "El Oasis", desc: "Bebe toda el agua 6 días de esta semana.", rule: { kind: "habit", key: "habit:agua", n: 6 } },
  { id: "fondo", name: "Sendero sin Fondo", desc: "Completa todas las carreras de la semana.", rule: { kind: "all", key: "run" } },
  { id: "trofeos", name: "Sala de Trofeos", desc: "Consigue 2 récords en el gimnasio esta semana.", rule: { kind: "records", n: 2 } },
  { id: "biblioteca", name: "Biblioteca Prohibida", desc: "Lee tus páginas 6 días de esta semana.", rule: { kind: "habit", key: "habit:lectura", n: 6 } },
  { id: "muro", name: "El Muro", desc: "6 días cumplidos esta semana.", rule: { kind: "qualify", n: 6 } },
];

export const weekStart = (day: DayKey): DayKey => addDays(day, 1 - isoWeekday(day));

export function eventForWeek(monday: DayKey): EventDef {
  const idx = Math.floor(diffDays(EVENT_EPOCH, monday) / 7);
  return EVENTS[((idx % EVENTS.length) + EVENTS.length) % EVENTS.length];
}

/** Estado del reto de una semana. */
export interface WeekEvent {
  week: DayKey;
  def: EventDef;
  progress: number;
  target: number;
  /** Día en que se completó (y se cobró la recompensa). */
  doneOn: DayKey | null;
}
