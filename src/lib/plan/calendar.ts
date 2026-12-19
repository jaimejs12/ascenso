import { diffDays, isoWeekday, type DayKey, asDayKey } from "@/lib/time/madrid";
import type { Plan, PlanRun, PlanSession, PlanWeek } from "./schema";

export interface DayPlan {
  day: DayKey;
  /** null fuera de las 27 semanas del plan. */
  week: PlanWeek | null;
  blockName: string | null;
  deload: boolean;
  gym: PlanSession | null;
  run: PlanRun | null;
  /** Domingo de descanso (o día sin nada programado dentro del plan). */
  rest: boolean;
}

export function weekOf(plan: Plan, day: DayKey): PlanWeek | null {
  const offset = diffDays(asDayKey(plan.startDate), day);
  if (offset < 0) return null;
  return plan.weeks[Math.floor(offset / 7)] ?? null;
}

export function dayPlan(plan: Plan, day: DayKey): DayPlan {
  const week = weekOf(plan, day);
  if (!week) {
    return { day, week: null, blockName: null, deload: false, gym: null, run: null, rest: false };
  }
  const slot = plan.schedule[String(isoWeekday(day))] ?? {};
  const ov = plan.moved?.[day];
  const gymId = ov && ov.gym !== undefined ? ov.gym : (slot.gym ?? null);
  const gym = gymId ? (plan.sessions.find((s) => s.id === gymId) ?? null) : null;
  const run = ov && ov.run !== undefined ? ov.run : (plan.runs.find((r) => r.date === day) ?? null);
  const block = plan.blocks.find((b) => b.id === week.block);
  return {
    day,
    week,
    blockName: block?.name ?? null,
    deload: week.deload,
    gym,
    run,
    rest: !gym && !run,
  };
}

/** Series programadas de un ejercicio según bloque, ★ y descarga. */
export function plannedSets(plan: Plan, week: PlanWeek, sets: number, star: boolean): number {
  let n = sets;
  if (week.block === 0) n += plan.rules.block0SetDelta;
  if (star && week.block >= plan.rules.starExtraSetFromBlock) n += 1;
  if (week.deload) n = Math.ceil(n * plan.rules.deloadSetFactor);
  return Math.max(1, n);
}
