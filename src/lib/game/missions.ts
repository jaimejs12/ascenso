import { dayPlan } from "@/lib/plan/calendar";
import type { Plan } from "@/lib/plan/schema";
import type { DayKey } from "@/lib/time/madrid";
import { MISSION_XP } from "./config";
import { habitActiveOn, type Completion, type CompletionValue, type Habit, type Mission } from "./types";

const RUN_TITLES = { suave: "Rodaje suave", calidad: "Sesión de calidad", larga: "Tirada larga", test: "Test" } as const;

/**
 * Misiones de un día a partir del plan y de los hábitos activos.
 * - Domingo: "Recuperación" (automática).
 * - Semana de descarga: "Recuperación (descarga)" automática; los entrenos pasan a opcionales.
 * - Fuera del plan: solo los hábitos.
 */
export function buildMissions(plan: Plan, habits: readonly Habit[], day: DayKey): Mission[] {
  const p = dayPlan(plan, day);
  const missions: Mission[] = [];
  const optionalTraining = p.deload;

  if (p.week && (p.rest || p.deload)) {
    missions.push({
      key: "recovery",
      kind: "recovery",
      title: p.deload ? "Recuperación · descarga" : "Recuperación",
      subtitle: p.deload
        ? "Semana de descarga: el cuerpo crece descansando"
        : "Día libre. Paseo o montaña suave si te apetece",
      xp: MISSION_XP.recovery,
      stats: ["disciplina"],
      required: true,
      auto: true,
      main: true,
    });
  }

  if (p.run) {
    const isTest = p.run.type === "test";
    missions.push({
      key: "run",
      kind: "run",
      title: isTest ? `Test ${p.run.test === "10k" ? "10 km" : "5 km"}` : RUN_TITLES[p.run.type],
      subtitle: `8:15 · ${p.run.desc}`,
      xp: isTest ? MISSION_XP.runTest : MISSION_XP.run,
      stats: isTest ? ["fuerza", "confianza"] : ["fuerza"],
      required: !optionalTraining,
      auto: false,
      main: !optionalTraining && !p.gym,
      isTest,
    });
  }

  if (p.gym) {
    missions.push({
      key: "gym",
      kind: "gym",
      title: p.gym.name,
      subtitle: `18:30 · ${p.gym.exercises.length} ejercicios · ~${p.gym.durationMin} min${p.deload ? " · descarga" : ""}`,
      xp: MISSION_XP.gym,
      stats: ["fuerza"],
      required: !optionalTraining,
      auto: false,
      main: !optionalTraining,
    });
  }

  const sorted = [...habits].filter((h) => habitActiveOn(h, day)).sort((a, b) => a.sort - b.sort);
  for (const h of sorted) {
    missions.push({
      key: `habit:${h.id}`,
      kind: "habit",
      title: h.title,
      subtitle: h.subtitle,
      xp: h.xp,
      stats: h.stats,
      required: true,
      auto: false,
      main: false,
      habit: h,
    });
  }
  return missions;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/**
 * Minutos de retraso respecto a la hora objetivo, tratando la noche como continua
 * (con objetivo 00:00, las 23:40 son −20 y las 00:45 son +45).
 */
export function bedtimeDelayMin(bedtime: string, target: string): number {
  let diff = toMinutes(bedtime) - toMinutes(target);
  if (diff > 720) diff -= 1440;
  if (diff < -720) diff += 1440;
  return diff;
}

/** ¿Cuenta como hecha esta misión con este registro? */
export function isMissionDone(mission: Mission, completion: Completion | undefined): boolean {
  if (mission.auto) return true;
  if (!completion?.done) return false;
  const h = mission.habit;
  if (!h) return true;
  return habitValueMeetsTarget(h, completion.value);
}

export function habitValueMeetsTarget(h: Habit, value: CompletionValue | null): boolean {
  if (h.input === "count") return (value?.count ?? 0) >= (h.target ?? 1);
  if (h.input === "sleep") {
    if (!value?.bedtime || !h.bedtime) return false;
    return bedtimeDelayMin(value.bedtime, h.bedtime) <= (h.toleranceMin ?? 30);
  }
  return true;
}
