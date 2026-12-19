/**
 * Mover entreno: intercambiar el entreno (o la carrera) de un día con otro de
 * la misma semana. Se guarda como hecho en `completions`:
 *   día = origen · clave = "__move:<gym|run>:<destino>" · done = true
 * Deshacer = done false. Los cambios se aplican en orden y son intercambios:
 * si el destino tiene una sesión del mismo tipo, pasa al origen.
 */
import { addDays, asDayKey, isoWeekday, type DayKey } from "@/lib/time/madrid";
import type { Completion } from "@/lib/game/types";
import { dayPlan, weekOf } from "./calendar";
import type { Plan, PlanRun } from "./schema";

export type MoveKind = "gym" | "run";
export const MOVE_PREFIX = "__move:";
export const MAX_MOVES_PER_WEEK = 2;

export interface Move {
  kind: MoveKind;
  from: DayKey;
  to: DayKey;
  at: string;
}

export const moveKey = (kind: MoveKind, to: DayKey) => `${MOVE_PREFIX}${kind}:${to}`;
export const mondayOf = (day: DayKey): DayKey => addDays(day, 1 - isoWeekday(day));

export function movesFrom(completions: readonly Completion[]): Move[] {
  const out: Move[] = [];
  for (const c of completions) {
    if (!c.done || !c.key.startsWith(MOVE_PREFIX)) continue;
    const [kind, to] = c.key.slice(MOVE_PREFIX.length).split(":");
    if ((kind !== "gym" && kind !== "run") || !/^\d{4}-\d{2}-\d{2}$/.test(to ?? "")) continue;
    out.push({ kind, from: c.day, to: asDayKey(to), at: c.updatedAt });
  }
  return out.sort((a, b) => a.at.localeCompare(b.at));
}

/** Plan con los cambios de día aplicados (en `plan.moved`). */
export function withMoves(plan: Plan, moves: readonly Move[]): Plan {
  const base: Plan = { ...plan, moved: undefined };
  if (moves.length === 0) return base;
  const gym = new Map<DayKey, string | null>();
  const run = new Map<DayKey, PlanRun | null>();
  const gymAt = (d: DayKey) => (gym.has(d) ? gym.get(d)! : (dayPlan(base, d).gym?.id ?? null));
  const runAt = (d: DayKey) => (run.has(d) ? run.get(d)! : dayPlan(base, d).run);
  for (const m of moves) {
    if (mondayOf(m.from) !== mondayOf(m.to) || m.from === m.to) continue;
    if (m.kind === "gym") {
      const a = gymAt(m.from);
      const b = gymAt(m.to);
      gym.set(m.from, b);
      gym.set(m.to, a);
    } else {
      const a = runAt(m.from);
      const b = runAt(m.to);
      run.set(m.from, b);
      run.set(m.to, a);
    }
  }
  const moved: NonNullable<Plan["moved"]> = {};
  for (const [d, v] of gym) if (v !== (dayPlan(base, d).gym?.id ?? null)) (moved[d] ??= {}).gym = v;
  for (const [d, v] of run) if (v !== dayPlan(base, d).run) (moved[d] ??= {}).run = v;
  return { ...base, moved };
}

export const movesInWeek = (moves: readonly Move[], day: DayKey) =>
  moves.filter((m) => mondayOf(m.from) === mondayOf(day));

export interface MoveCheck {
  ok: boolean;
  reason?: string;
}

/**
 * ¿Se puede mover el entreno de `from` a `to`? `done(day, kind)` dice si esa
 * misión ya está hecha (no se mueve lo ya hecho).
 */
export function canMove(
  plan: Plan,
  moves: readonly Move[],
  kind: MoveKind,
  from: DayKey,
  to: DayKey,
  today: DayKey,
  done: (day: DayKey, kind: MoveKind) => boolean,
): MoveCheck {
  if (from === to) return { ok: false, reason: "Elige otro día." };
  if (from < today || to < today) return { ok: false, reason: "Solo puedes mover a hoy o a días que vienen." };
  if (mondayOf(from) !== mondayOf(to)) return { ok: false, reason: "Solo dentro de la misma semana." };
  if (!weekOf(plan, from) || !weekOf(plan, to)) return { ok: false, reason: "Fuera del plan." };
  const src = dayPlan(plan, from);
  if (!(kind === "gym" ? src.gym : src.run)) return { ok: false, reason: "Ese día no tiene nada que mover." };
  if (done(from, kind) || done(to, kind)) return { ok: false, reason: "Ya está hecho: no se puede mover." };
  if (movesInWeek(moves, from).length >= MAX_MOVES_PER_WEEK)
    return { ok: false, reason: `Ya has hecho ${MAX_MOVES_PER_WEEK} cambios esta semana.` };
  return { ok: true };
}

const isLeg = (id: string | null | undefined) => !!id && id.startsWith("pierna");
const isHardRun = (r: PlanRun | null) => !!r && (r.type === "larga" || r.type === "calidad" || r.type === "test");

/** Avisos de entrenamiento de una semana (para enseñar antes de confirmar). */
export function weekWarnings(plan: Plan, day: DayKey): string[] {
  const mon = mondayOf(day);
  const days = Array.from({ length: 7 }, (_, i) => dayPlan(plan, addDays(mon, i)));
  const names = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
  const out: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = days[i];
    const b = days[i + 1];
    if (isLeg(a.gym?.id) && isLeg(b.gym?.id))
      out.push(`Pierna el ${names[i]} y el ${names[i + 1]} seguidos: las piernas no llegan recuperadas.`);
    if (isLeg(a.gym?.id) && isHardRun(b.run))
      out.push(`Pierna el ${names[i]} y ${b.run!.type === "larga" ? "tirada larga" : "carrera exigente"} el ${names[i + 1]}: correrás con las piernas cargadas.`);
  }
  const trainingDays = days.filter((d) => d.gym || d.run).length;
  if (trainingDays === 7) out.push("Te quedas sin ningún día de descanso esta semana.");
  return out;
}
