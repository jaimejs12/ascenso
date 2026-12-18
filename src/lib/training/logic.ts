/**
 * Lógica pura del registro de entrenos: objetivo del día, sugerencia de carga
 * (doble progresión), prellenado, récords y ritmo de carrera. Sin efectos.
 */
import type { Plan, PlanExercise, PlanSession, PlanWeek } from "@/lib/plan";
import { plannedSets } from "@/lib/plan";
import type { DayKey } from "@/lib/time/madrid";
import type { RunLog, SetLog } from "./types";

export interface ExerciseTarget {
  sets: number;
  reps: [number, number];
  rir: string;
  /** Descanso en segundos; 0 = superserie (sin temporizador). */
  restSec: number;
  deload: boolean;
}

export function exerciseTarget(plan: Plan, week: PlanWeek, ex: PlanExercise): ExerciseTarget {
  const reps = ex.repsByBlock?.[String(week.block)] ?? ex.reps;
  return {
    sets: plannedSets(plan, week, ex.sets, ex.star),
    reps: [reps[0], reps[1]],
    rir: week.deload ? "RIR 4" : ex.rir.replace(/^RIR\s*/, "RIR "),
    restSec: ex.restSec[0],
    deload: week.deload,
  };
}

/** Salto de carga cuando toca subir. */
export function loadIncrement(plan: Plan, session: Pick<PlanSession, "id">, ex: PlanExercise): number {
  if (ex.perSide) return 2;
  const lower = session.id.startsWith("pierna");
  if (lower && ex.kind !== "aislamiento") return plan.rules.progression.lowerBodyBarbellKg;
  return plan.rules.progression.upperBodyBarbellKg;
}

const live = (s: SetLog) => !s.deleted && s.reps != null && s.reps > 0;

/** Series válidas de la última sesión anterior a `day` para ese ejercicio. */
export function lastSession(logs: readonly SetLog[], exerciseId: string, day: DayKey): SetLog[] {
  let lastDay: string | null = null;
  for (const s of logs) {
    if (s.exerciseId === exerciseId && live(s) && s.day < day && (lastDay === null || s.day > lastDay)) lastDay = s.day;
  }
  if (!lastDay) return [];
  return logs
    .filter((s) => s.exerciseId === exerciseId && live(s) && s.day === lastDay)
    .sort((a, b) => a.setIndex - b.setIndex);
}

export type SuggestionKind = "first" | "up" | "same" | "down" | "deload";

export interface Suggestion {
  kind: SuggestionKind;
  weightKg: number | null;
  text: string;
}

/** "RIR 3→1" → "3": al empezar manda el número más conservador. */
const firstRir = (rir: string) => rir.match(/\d+/)?.[0] ?? "2";

const roundTo = (x: number, step: number) => Math.round(x / step) * step;
export const fmtKg = (kg: number) => `${String(Math.round(kg * 100) / 100).replace(".", ",")} kg`;

/**
 * Doble progresión: con el mismo peso, sube reps hasta el tope del rango en
 * todas las series; entonces sube carga y vuelve al mínimo de reps.
 */
export function suggestLoad(target: ExerciseTarget, last: readonly SetLog[], increment: number): Suggestion {
  const [lo, hi] = target.reps;
  if (last.length === 0) {
    return {
      kind: "first",
      weightKg: null,
      text: `Primera vez: busca un peso con el que llegues a ${hi} reps y te queden ${firstRir(target.rir)} en reserva.`,
    };
  }
  const top = Math.max(...last.map((s) => s.weightKg ?? 0));
  const atTop = last.filter((s) => (s.weightKg ?? 0) === top);
  const bodyweight = top === 0;

  if (target.deload) {
    const w = bodyweight ? 0 : roundTo(top * 0.9, 0.5);
    return {
      kind: "deload",
      weightKg: w,
      text: bodyweight
        ? "Semana de descarga: menos series y lejos del fallo."
        : `Semana de descarga: ${fmtKg(w)} (−10 %), menos series y lejos del fallo.`,
    };
  }
  if (atTop.every((s) => (s.reps ?? 0) >= hi)) {
    const w = top + increment;
    return {
      kind: "up",
      weightKg: w,
      text: bodyweight
        ? `Llegaste a ${hi} en todas: añade ${fmtKg(increment)} de lastre y vuelve a ${lo} reps.`
        : `Llegaste a ${hi} en todas: sube a ${fmtKg(w)} y vuelve a ${lo} reps.`,
    };
  }
  if (!bodyweight && atTop.every((s) => (s.reps ?? 0) < lo)) {
    const w = roundTo(top * 0.9, 0.5);
    return {
      kind: "down",
      weightKg: w,
      text: `No llegaste a ${lo} en ninguna: baja a ${fmtKg(w)} y construye desde ahí.`,
    };
  }
  return {
    kind: "same",
    weightKg: top,
    text: bodyweight
      ? `Mismo ejercicio: intenta 1 rep más hasta llegar a ${hi} en todas.`
      : `Mantén ${fmtKg(top)} e intenta 1 rep más hasta llegar a ${hi} en todas.`,
  };
}

export interface SetDraft {
  weightKg: number | null;
  reps: number | null;
}

/** Valores con los que aparecen las series del día. */
export function prefillSets(target: ExerciseTarget, last: readonly SetLog[], suggestion: Suggestion): SetDraft[] {
  return Array.from({ length: target.sets }, (_, i) => {
    const prev = last[i] ?? last[last.length - 1];
    if (!prev || suggestion.weightKg === null) return { weightKg: null, reps: null };
    const sameWeight = (prev.weightKg ?? 0) === suggestion.weightKg;
    return {
      weightKg: suggestion.weightKg,
      reps: suggestion.kind === "same" && sameWeight ? prev.reps : target.reps[0],
    };
  });
}

/** 1RM estimado (Epley). Solo fiable hasta ~12 reps. */
export function e1rm(weightKg: number | null, reps: number | null): number | null {
  if (!weightKg || !reps || reps < 1 || reps > 12) return null;
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}

export type RecordKind = "e1rm" | "weight" | "reps";

export interface RecordHit {
  kind: RecordKind;
  text: string;
}

/**
 * Récords de una serie frente al historial del ejercicio. La primera vez que
 * haces un ejercicio no cuenta como récord (no hay con qué comparar).
 */
export function detectRecords(logs: readonly SetLog[], set: SetLog): RecordHit[] {
  if (!set.exerciseId || !live(set) || set.weightKg == null) return [];
  const prev = logs.filter((s) => s.exerciseId === set.exerciseId && s.id !== set.id && live(s));
  if (prev.length === 0) return [];
  const hits: RecordHit[] = [];
  const w = set.weightKg;
  const reps = set.reps ?? 0;

  const maxW = Math.max(...prev.map((s) => s.weightKg ?? 0));
  if (w > 0 && w > maxW) hits.push({ kind: "weight", text: `Peso máximo: ${fmtKg(w)}` });

  const est = e1rm(w, reps);
  const prevEst = Math.max(0, ...prev.map((s) => e1rm(s.weightKg, s.reps) ?? 0));
  if (est !== null && prevEst > 0 && est > prevEst + 0.01) {
    hits.push({ kind: "e1rm", text: `1RM estimado: ${fmtKg(Math.round(est * 2) / 2)}` });
  }

  const sameOrMore = prev.filter((s) => (s.weightKg ?? 0) >= w);
  if (sameOrMore.length > 0 && hits.length === 0) {
    const best = Math.max(...sameOrMore.map((s) => s.reps ?? 0));
    if (reps > best) hits.push({ kind: "reps", text: `${reps} reps con ${w > 0 ? fmtKg(w) : "tu peso"}` });
  }
  return hits;
}

export interface ExercisePoint {
  day: DayKey;
  topWeight: number;
  bestE1rm: number | null;
  sets: number;
}

/** Un punto por día: mejor serie del ejercicio. */
export function exerciseHistory(logs: readonly SetLog[], exerciseId: string): ExercisePoint[] {
  const byDay = new Map<DayKey, SetLog[]>();
  for (const s of logs) {
    if (s.exerciseId !== exerciseId || !live(s)) continue;
    byDay.set(s.day, [...(byDay.get(s.day) ?? []), s]);
  }
  return [...byDay]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([day, sets]) => {
      const ests = sets.map((s) => e1rm(s.weightKg, s.reps)).filter((x): x is number => x !== null);
      return {
        day,
        topWeight: Math.max(...sets.map((s) => s.weightKg ?? 0)),
        bestE1rm: ests.length ? Math.max(...ests) : null,
        sets: sets.length,
      };
    });
}

/* ---------- running ---------- */

/** "25:30", "1:05:00" o "45" (minutos) → segundos. */
export function parseDuration(text: string): number | null {
  const t = text.trim();
  if (!t) return null;
  const parts = t.split(":").map((p) => p.trim());
  if (parts.some((p) => !/^\d+$/.test(p)) || parts.length > 3) return null;
  const n = parts.map(Number);
  let s: number;
  if (n.length === 1) s = n[0] * 60;
  else if (n.length === 2) s = n[0] * 60 + n[1];
  else s = n[0] * 3600 + n[1] * 60 + n[2];
  if (n.length > 1 && n[n.length - 1] >= 60) return null;
  return s > 0 ? s : null;
}

export function formatDuration(totalS: number): string {
  const h = Math.floor(totalS / 3600);
  const m = Math.floor((totalS % 3600) / 60);
  const s = Math.round(totalS % 60);
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
}

export function paceSecPerKm(distanceKm: number | null, durationS: number | null): number | null {
  if (!distanceKm || !durationS || distanceKm <= 0) return null;
  return durationS / distanceKm;
}

export const formatPace = (secPerKm: number) => `${formatDuration(Math.round(secPerKm))} /km`;

export function runsWithPace(runs: readonly RunLog[]): Array<RunLog & { pace: number }> {
  return runs
    .filter((r) => !r.deleted)
    .map((r) => ({ ...r, pace: paceSecPerKm(r.distanceKm, r.durationS) }))
    .filter((r): r is RunLog & { pace: number } => r.pace !== null)
    .sort((a, b) => (a.day < b.day ? -1 : 1));
}

/**
 * Series del historial que fueron récord en su momento (en orden). Misma regla
 * que detectRecords, pero en una pasada por ejercicio (se llama a menudo).
 */
export function recordSets(logs: readonly SetLog[]): SetLog[] {
  const byEx = new Map<string, SetLog[]>();
  for (const s of logs) {
    if (!s.exerciseId || !live(s) || s.weightKg == null) continue;
    byEx.set(s.exerciseId, [...(byEx.get(s.exerciseId) ?? []), s]);
  }
  const out: SetLog[] = [];
  for (const sets of byEx.values()) {
    sets.sort((a, b) => (a.day === b.day ? a.setIndex - b.setIndex : a.day < b.day ? -1 : 1));
    let maxW = -1;
    let maxEst = 0;
    const repsAt = new Map<number, number>(); // peso → máx. reps con ese peso
    sets.forEach((s, i) => {
      const w = s.weightKg ?? 0;
      const reps = s.reps ?? 0;
      const est = e1rm(w, reps);
      if (i > 0) {
        let hit = (w > 0 && w > maxW) || (est !== null && maxEst > 0 && est > maxEst + 0.01);
        if (!hit) {
          let best = -1;
          for (const [pw, pr] of repsAt) if (pw >= w) best = Math.max(best, pr);
          hit = best >= 0 && reps > best;
        }
        if (hit) out.push(s);
      }
      maxW = Math.max(maxW, w);
      maxEst = Math.max(maxEst, est ?? 0);
      repsAt.set(w, Math.max(repsAt.get(w) ?? 0, reps));
    });
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

/** Día de cada récord del historial (en orden), para la Confianza y las insignias. */
export function recordDays(logs: readonly SetLog[]): DayKey[] {
  return recordSets(logs).map((s) => s.day);
}

/** Récords con su tipo, para las pruebas de ascenso. */
export function recordHits(logs: readonly SetLog[], plan: Plan): Array<{ day: DayKey; basic: boolean }> {
  const basic = new Set(plan.sessions.flatMap((s) => s.exercises.filter((e) => e.kind === "basico").map((e) => e.id)));
  return recordSets(logs).map((s) => ({ day: s.day, basic: basic.has(s.exerciseId ?? "") }));
}

let hitsCache: { logs: readonly SetLog[]; plan: Plan; hits: Array<{ day: DayKey; basic: boolean }> } | null = null;
/** recordHits con caché por referencia (lo usan el juego y las acciones en cada toque). */
export function cachedRecordHits(logs: readonly SetLog[], plan: Plan) {
  if (hitsCache?.logs !== logs || hitsCache.plan !== plan) hitsCache = { logs, plan, hits: recordHits(logs, plan) };
  return hitsCache.hits;
}
