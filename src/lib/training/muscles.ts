/**
 * Volumen semanal por grupo muscular ("series efectivas").
 *
 * Fórmula: cada serie registrada (no borrada, con repeticiones > 0) suma a
 * cada músculo que trabaja el ejercicio su factor:
 *   1   = músculo principal (el que limita la serie)
 *   0,5 = músculo secundario (ayuda de forma importante)
 * Series efectivas de un músculo = Σ series × factor.
 *
 * Es el "recuento fraccionado" de la literatura de hipertrofia (Pelland et al.,
 * 2024: el trabajo indirecto cuenta como ~0,5 series). Referencia de volumen
 * para crecer: ~10–20 series efectivas por músculo y semana (Schoenfeld et
 * al., 2017). El color del mapa satura en 20.
 * Correr no cuenta: es trabajo de resistencia, no series de hipertrofia.
 */
import type { DayKey } from "@/lib/time/madrid";
import type { SetLog } from "./types";

export const MUSCLES = [
  { id: "pecho", name: "Pecho" },
  { id: "dorsal", name: "Dorsales" },
  { id: "espalda-alta", name: "Espalda alta" },
  { id: "hombro-anterior", name: "Hombro anterior" },
  { id: "hombro-lateral", name: "Hombro lateral" },
  { id: "hombro-posterior", name: "Hombro posterior" },
  { id: "biceps", name: "Bíceps" },
  { id: "triceps", name: "Tríceps" },
  { id: "antebrazo", name: "Antebrazo" },
  { id: "abdomen", name: "Abdomen" },
  { id: "lumbar", name: "Lumbar" },
  { id: "gluteo", name: "Glúteos" },
  { id: "cuadriceps", name: "Cuádriceps" },
  { id: "isquios", name: "Isquiotibiales" },
  { id: "gemelos", name: "Gemelos" },
] as const;

export type MuscleId = (typeof MUSCLES)[number]["id"];
export type MuscleLoad = Partial<Record<MuscleId, number>>;

/** Rango de referencia de series efectivas semanales para hipertrofia. */
export const WEEKLY_TARGET = { min: 10, max: 20 } as const;

/**
 * Músculos por ejercicio. La clave es el final del id del plan (sin la sesión),
 * así sirve también para el mismo ejercicio en otro día.
 */
const BY_EXERCISE: Record<string, MuscleLoad> = {
  // Empujes
  "press-banca": { pecho: 1, triceps: 0.5, "hombro-anterior": 0.5 },
  "press-inclinado-mancuernas": { pecho: 1, "hombro-anterior": 0.5, triceps: 0.5 },
  "fondos-lastrados-press-inclinado-barra": { pecho: 1, triceps: 0.5, "hombro-anterior": 0.5 },
  "aperturas-polea-pec-deck": { pecho: 1 },
  "press-militar-de-pie": { "hombro-anterior": 1, "hombro-lateral": 0.5, triceps: 0.5 },
  "fondos-press-cerrado": { triceps: 1, pecho: 0.5, "hombro-anterior": 0.5 },
  // Tirones
  "dominadas-prono": { dorsal: 1, "espalda-alta": 0.5, biceps: 0.5 },
  "dominadas-supinas": { dorsal: 1, biceps: 0.5, "espalda-alta": 0.5 },
  "jalon-al-pecho-neutro": { dorsal: 1, biceps: 0.5, "espalda-alta": 0.5 },
  "remo-pecho-apoyado": { "espalda-alta": 1, dorsal: 0.5, "hombro-posterior": 0.5, biceps: 0.5 },
  "remo-mancuerna-polea": { dorsal: 1, "espalda-alta": 0.5, biceps: 0.5 },
  "face-pull-pajaros": { "hombro-posterior": 1, "espalda-alta": 0.5 },
  "pajaros-contractora-invertida": { "hombro-posterior": 1, "espalda-alta": 0.5 },
  // Hombro lateral
  "elevaciones-laterales-polea": { "hombro-lateral": 1 },
  "elevaciones-laterales-mancuernas": { "hombro-lateral": 1 },
  "elevaciones-laterales": { "hombro-lateral": 1 },
  // Brazos
  "curl-inclinado-mancuernas": { biceps: 1 },
  "curl-barra-ez": { biceps: 1, antebrazo: 0.5 },
  "curl-martillo-bayesiano": { biceps: 1, antebrazo: 0.5 },
  "extension-triceps-sobre-cabeza-polea": { triceps: 1 },
  "press-frances-ez": { triceps: 1 },
  "extension-triceps-cuerda": { triceps: 1 },
  // Pierna
  "sentadilla-barra-alta": { cuadriceps: 1, gluteo: 0.5 },
  "prensa-inclinada": { cuadriceps: 1, gluteo: 0.5 },
  "sentadilla-bulgara": { cuadriceps: 1, gluteo: 0.5 },
  "extension-cuadriceps": { cuadriceps: 1 },
  "peso-muerto-rumano": { isquios: 1, gluteo: 0.5, lumbar: 0.5 },
  "peso-muerto-convencional": { gluteo: 1, lumbar: 1, isquios: 0.5, cuadriceps: 0.5, "espalda-alta": 0.5, antebrazo: 0.5 },
  "hip-thrust": { gluteo: 1, isquios: 0.5 },
  "curl-femoral-sentado": { isquios: 1 },
  "curl-femoral-tumbado": { isquios: 1 },
  "gemelo-de-pie-prensa": { gemelos: 1 },
  "gemelo-sentado": { gemelos: 1 },
  // Core
  "crunch-en-polea": { abdomen: 1 },
  "elevaciones-de-piernas-colgado": { abdomen: 1, antebrazo: 0.5 },
};

const SESSION_PREFIX = /^(torso-a|torso-b|pierna-a|pierna-b|brazos)-/;

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Músculos de un ejercicio por id del plan o, si es uno añadido a mano, por su nombre. */
export function musclesFor(exerciseId: string | null, exerciseName: string): MuscleLoad | null {
  if (exerciseId) {
    const hit = BY_EXERCISE[exerciseId.replace(SESSION_PREFIX, "")];
    if (hit) return hit;
  }
  return BY_EXERCISE[slug(exerciseName)] ?? null;
}

export interface MuscleVolume {
  id: MuscleId;
  name: string;
  /** Series efectivas (con decimales). */
  sets: number;
  /** De qué ejercicios salen, para el detalle. */
  from: Array<{ exercise: string; sets: number }>;
}

/** Series efectivas por músculo entre dos días (incluidos). */
export function muscleVolume(sets: readonly SetLog[], from: DayKey, to: DayKey): MuscleVolume[] {
  const acc = new Map<MuscleId, Map<string, number>>();
  for (const s of sets) {
    if (s.deleted || !s.reps || s.reps <= 0 || s.day < from || s.day > to) continue;
    const load = musclesFor(s.exerciseId, s.exerciseName);
    if (!load) continue;
    for (const [m, f] of Object.entries(load) as Array<[MuscleId, number]>) {
      const byEx = acc.get(m) ?? new Map<string, number>();
      byEx.set(s.exerciseName, (byEx.get(s.exerciseName) ?? 0) + f);
      acc.set(m, byEx);
    }
  }
  return MUSCLES.map((m) => {
    const byEx = acc.get(m.id) ?? new Map();
    const list = [...byEx].map(([exercise, n]) => ({ exercise, sets: n })).sort((a, b) => b.sets - a.sets);
    return { id: m.id, name: m.name, sets: list.reduce((a, x) => a + x.sets, 0), from: list };
  });
}

/** 0 = nada; 1 = 20 series o más (tope del rango de referencia). */
export const intensity = (sets: number) => Math.max(0, Math.min(1, sets / WEEKLY_TARGET.max));

/** Rojo muy claro → rojo oscuro según la intensidad. null si no se ha trabajado. */
export function muscleColor(sets: number): string | null {
  if (sets <= 0) return null;
  const t = 0.12 + 0.88 * intensity(sets);
  const light = [255, 205, 205];
  const dark = [150, 8, 24];
  const c = light.map((l, i) => Math.round(l + (dark[i] - l) * t));
  return `rgb(${c[0]} ${c[1]} ${c[2]})`;
}
