/**
 * Datos de demostración para probar la interfaz en local (NEXT_PUBLIC_LOCAL_MODE=1).
 * Nunca tocan Supabase: se escriben solo en el IndexedDB del navegador.
 * Generación determinista (misma semilla → mismos datos).
 */
import { BODY_KEY, FINAL_MONTH, REVIEW_DAYS, TARGETS, type BodyValues } from "@/lib/body/body";
import { buildMissions } from "@/lib/game/missions";
import { computeGame, indexCompletions, type RecordHit } from "@/lib/game/engine";
import { CHECKIN_KEY, HUNT_KEY, TRIAL_KEY, type Completion, type Habit } from "@/lib/game/types";
import { dayPlan, type Plan } from "@/lib/plan";
import { addDays, asDayKey, eachDay, isoWeekday, type DayKey } from "@/lib/time/madrid";
import { exerciseTarget, lastSession, loadIncrement, prefillSets, recordHits, suggestLoad } from "@/lib/training/logic";
import type { RunLog, SetLog } from "@/lib/training/types";

export interface Scenario {
  id: string;
  name: string;
  desc: string;
  /** Día que hará de "hoy". Sus misiones quedan sin hacer para que las completes tú. */
  today: string;
  /** Primer día de juego. */
  start: string;
  /** Proporción de días cumplidos (0–1). */
  compliance: number;
}

export const SCENARIOS: readonly Scenario[] = [
  { id: "dia-1", name: "Lunes 21 dic", desc: "Primer día del plan, sin historial: prueba el primer entreno.", today: "2026-12-21", start: "2026-12-18", compliance: 1 },
  { id: "mes-1", name: "1 mes perfecto", desc: "Racha larga, primeras insignias y temas.", today: "2027-01-21", start: "2026-12-18", compliance: 1 },
  { id: "rango-c", name: "Prueba de rango C: último día", desc: "Rango D, prueba en el día 7 de 7: completa todo hoy y asciende a C (Día de caza).", today: "2027-02-01", start: "2026-12-18", compliance: 1 },
  { id: "mes-3", name: "3 meses al 85 %", desc: "Fallos sueltos, penalizaciones y récords.", today: "2027-03-22", start: "2026-12-18", compliance: 0.85 },
  { id: "rango-b", name: "Prueba de rango B: último día", desc: "Rango C con Día de caza. Un día perfecto más y asciendes a B (Escudo).", today: "2027-04-02", start: "2026-12-18", compliance: 1 },
  { id: "rango-a", name: "Prueba de rango A: último día", desc: "Rango B, prueba en el día 7: haz el día perfecto y asciende a A (Dominio).", today: "2027-05-19", start: "2026-12-18", compliance: 1 },
  { id: "mes-6", name: "6 meses perfectos", desc: "Final del plan: nivel alto, casi todo desbloqueado.", today: "2027-06-24", start: "2026-12-18", compliance: 1 },
];

/** Generador pseudoaleatorio determinista (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface DemoData {
  startDay: DayKey;
  today: DayKey;
  completions: Completion[];
  sets: SetLog[];
  runs: RunLog[];
}

const START_KG = { basico: 40, compuesto: 20, aislamiento: 8 } as const;

export function generateDemo(plan: Plan, habits: readonly Habit[], sc: Scenario, seed = 7): DemoData {
  const rand = rng(seed);
  const start = asDayKey(sc.start);
  const today = asDayKey(sc.today);
  const completions: Completion[] = [];
  const sets: SetLog[] = [];
  const runs: RunLog[] = [];
  let id = 0;
  const nextId = () => `demo-${(++id).toString().padStart(6, "0")}`;
  const stamp = (day: DayKey) => `${day}T20:00:00.000Z`;

  for (const day of eachDay(start, addDays(today, -1))) {
    const good = rand() < sc.compliance;
    // Aunque falle, casi siempre entra en la app.
    if (good || rand() < 0.6) completions.push({ day, key: CHECKIN_KEY, done: true, value: null, updatedAt: stamp(day) });
    const missions = buildMissions(plan, habits, day);
    for (const m of missions) {
      if (m.auto) continue;
      // Día cumplido: todo. Día fallado: alguna cosa suelta.
      if (!(good || rand() < 0.3)) continue;
      const h = m.habit;
      const value =
        h?.input === "count"
          ? { count: h.target ?? 1 }
          : h?.input === "sleep"
            ? { bedtime: rand() < 0.85 ? "23:45" : "00:20", hoursSlept: 7 + Math.round(rand() * 4) / 4 }
            : null;
      completions.push({ day, key: m.key, done: true, value, updatedAt: stamp(day) });

      const p = dayPlan(plan, day);
      if (m.kind === "gym" && p.gym && p.week) {
        for (const ex of p.gym.exercises) {
          const target = exerciseTarget(plan, p.week, ex);
          const last = lastSession(sets, ex.id, day);
          const sug = suggestLoad(target, last, loadIncrement(plan, p.gym, ex));
          const drafts = prefillSets(target, last, sug);
          const firstKg = ex.perSide ? 10 : START_KG[ex.kind];
          drafts.forEach((d, i) => {
            const weightKg = d.weightKg ?? firstKg;
            // Progresa: normalmente +1 rep sobre lo previsto, sin pasar del tope (+1).
            const base = d.reps ?? target.reps[0];
            const reps = Math.min(target.reps[1] + 1, base + (rand() < 0.7 ? 1 : 0) - (i > 1 && rand() < 0.3 ? 1 : 0));
            sets.push({
              id: nextId(),
              day,
              sessionId: p.gym!.id,
              exerciseId: ex.id,
              exerciseName: ex.name,
              setIndex: i + 1,
              weightKg,
              reps: Math.max(1, reps),
              rir: null,
              deleted: false,
              updatedAt: stamp(day),
            });
          });
        }
      }
      if (m.kind === "run" && p.run) {
        const progress = Math.min(1, runs.length / 70);
        const pace = 400 - 80 * progress + (rand() - 0.5) * 20; // 6:40 → 5:20 /km
        const mins = Number(p.run.desc.match(/(\d+)\s*'/)?.[1] ?? 30);
        const distanceKm = p.run.test === "10k" ? 10 : p.run.test === "5k" ? 5 : Math.round(((mins * 60) / pace) * 100) / 100;
        runs.push({
          id: nextId(),
          day,
          type: p.run.type,
          planned: p.run.desc,
          distanceKm,
          durationS: Math.round(distanceKm * pace),
          rpe: p.run.type === "suave" ? 4 : p.run.type === "larga" ? 6 : 8,
          notes: null,
          deleted: false,
          updatedAt: stamp(day),
        });
      }
    }
  }
  // Revisiones mensuales: sigue la tabla realista (más o menos según el cumplimiento) con algo de ruido.
  for (const day of REVIEW_DAYS) {
    if (day >= today || day < start) continue;
    const goal = TARGETS[day.slice(0, 7)] ?? TARGETS[FINAL_MONTH];
    const base = TARGETS["2026-12"];
    const k = 0.6 + 0.5 * sc.compliance;
    const body: BodyValues = {};
    for (const f of ["weight", "fat", "muscle", "arm", "chest", "waist", "thigh"] as const) {
      const g = goal[f];
      const b = base[f];
      if (!g || !b) continue;
      const v = b[0] + (g[0] - b[0]) * k + (rand() - 0.5) * (f === "weight" ? 0.6 : 0.4);
      body[f] = Math.round(v * 10) / 10;
    }
    body.armFlexed = Math.round((body.arm! + 2.6) * 10) / 10;
    body.hip = Math.round((81 + (body.weight! - 63) * 0.4) * 10) / 10;
    body.neck = 35;
    completions.push({ day, key: BODY_KEY, done: true, value: { body }, updatedAt: stamp(day) });
  }
  const withRanks = playRanks(plan, habits, start, today, completions, recordHits(sets, plan));
  return { startDay: start, today, completions: withRanks, sets, runs };
}

/**
 * Juega como lo haría alguien motivado: acepta cada prueba de ascenso en
 * cuanto puede (y al día siguiente si falla) y usa el Día de caza el miércoles.
 * El día simulado ("hoy") no se toca: lo decides tú.
 */
function playRanks(
  plan: Plan,
  habits: readonly Habit[],
  start: DayKey,
  today: DayKey,
  base: Completion[],
  hits: RecordHit[],
): Completion[] {
  const extra: Completion[] = [];
  const add = (day: DayKey, key: string) =>
    extra.push({ day, key, done: true, value: null, updatedAt: `${day}T07:00:00.000Z` });
  for (const day of eachDay(start, addDays(today, -1))) {
    const g = computeGame({
      plan,
      habits,
      completions: indexCompletions([...base, ...extra]),
      start,
      today: day,
      recordHits: hits,
    });
    const busy = g.trial?.status === "active";
    const justFailed = g.trial?.status === "failed" && g.trial.endedOn === day;
    if (!busy && !justFailed && g.nextRank?.eligible) add(day, TRIAL_KEY);
    if (g.skills.includes("caza") && isoWeekday(day) === 3) add(day, HUNT_KEY);
  }
  return [...base, ...extra];
}
