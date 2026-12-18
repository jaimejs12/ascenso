/**
 * Personaje: 5 estadísticas que salen de lo que has hecho (funciones puras).
 * Fórmulas explicadas en docs/formulas.md (sección "Personaje").
 */
import { STAT_KEYS, type StatKey } from "./config";
import type { DaySummary } from "./engine";
import type { DayKey } from "@/lib/time/madrid";

export const STAT_INFO: Record<StatKey, { name: string; feeds: string }> = {
  fuerza: { name: "Fuerza", feeds: "Gimnasio y running" },
  disciplina: { name: "Disciplina", feeds: "Postura, movilidad, flexiones, agua, sueño y descanso" },
  sabiduria: { name: "Sabiduría", feeds: "Lectura" },
  concentracion: { name: "Concentración", feeds: "Sueño y lectura" },
  confianza: { name: "Confianza", feeds: "Días perfectos, récords y tests" },
};

/** Puntos extra de Confianza. */
export const CONFIDENCE = { perfectDay: 10, record: 15 } as const;

/**
 * Peso de cada estadística: iguala su ritmo de subida para que, con el plan
 * cumplido al 100 %, todas acaben en un nivel parecido (~35 a los 6 meses).
 * Calibrado con la simulación de character.test.ts.
 */
export const STAT_WEIGHT: Record<StatKey, number> = {
  fuerza: 0.8,
  disciplina: 1,
  sabiduria: 7.5,
  concentracion: 3.4,
  confianza: 5.5,
};

/** Puntos para el nivel L de una estadística: factor · L · (L − 1). */
export const STAT_LEVEL_FACTOR = 15;

export function statLevel(points: number): { level: number; into: number; needed: number; ratio: number } {
  const reach = (l: number) => (l <= 1 ? 0 : STAT_LEVEL_FACTOR * l * (l - 1));
  let level = 1;
  while (reach(level + 1) <= points) level++;
  const floor = reach(level);
  const needed = reach(level + 1) - floor;
  const into = points - floor;
  return { level, into, needed, ratio: into / needed };
}

export type RawStats = Record<StatKey, number>;

const zero = (): RawStats => ({ fuerza: 0, disciplina: 0, sabiduria: 0, concentracion: 0, confianza: 0 });

/** Puntos sin ponderar hasta `until` (incluido). */
export function rawStats(days: readonly DaySummary[], recordDays: readonly DayKey[], until?: DayKey): RawStats {
  const out = zero();
  for (const d of days) {
    if (until && d.day > until) continue;
    if (d.frozen) continue;
    for (const m of d.missions) {
      if (!m.done || m.mission.stats.length === 0) continue;
      const share = m.mission.xp / m.mission.stats.length;
      for (const s of m.mission.stats) out[s] += share;
    }
    if (d.perfect) out.confianza += CONFIDENCE.perfectDay;
  }
  for (const r of recordDays) if (!until || r <= until) out.confianza += CONFIDENCE.record;
  return out;
}

export interface StatView {
  key: StatKey;
  name: string;
  feeds: string;
  points: number;
  level: number;
  into: number;
  needed: number;
  ratio: number;
}

export function computeStats(days: readonly DaySummary[], recordDays: readonly DayKey[], until?: DayKey): StatView[] {
  const raw = rawStats(days, recordDays, until);
  return STAT_KEYS.map((key) => {
    const points = Math.round(raw[key] * STAT_WEIGHT[key]);
    return { key, ...STAT_INFO[key], points, ...statLevel(points) };
  });
}
