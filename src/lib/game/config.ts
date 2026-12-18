/**
 * Todas las constantes del juego en un sitio. Las fórmulas están explicadas
 * en docs/formulas.md; si cambias algo aquí, actualiza ese documento.
 */
export const STAT_KEYS = ["fuerza", "disciplina", "sabiduria", "concentracion", "confianza"] as const;
export type StatKey = (typeof STAT_KEYS)[number];

export const MISSION_XP = {
  gym: 100,
  run: 80,
  runTest: 150,
  recovery: 40,
} as const;

/** Bonus por entrar: base + paso × días seguidos entrando (tope). */
export const CHECKIN = { base: 10, perDay: 2, capDays: 10 } as const;

/** Día "cumplido" para la racha: misión principal hecha y ≥ 80 % de las obligatorias. */
export const STREAK_MIN_RATIO = 0.8;

/** Día perfecto (100 % de las obligatorias): +50 % del XP base del día. */
export const PERFECT_DAY_BOOST = 0.5;

/** Multiplicador por racha (días cumplidos seguidos antes de hoy). */
export const STREAK_TIERS: ReadonlyArray<{ minDays: number; multiplier: number }> = [
  { minDays: 30, multiplier: 1.5 },
  { minDays: 14, multiplier: 1.35 },
  { minDays: 7, multiplier: 1.2 },
  { minDays: 3, multiplier: 1.1 },
  { minDays: 0, multiplier: 1 },
];

export const FREEZERS_PER_MONTH = 2;

/** Penalización por día no cumplido: base + por misión obligatoria pendiente, con tope. */
export const PENALTY = { base: 25, perMissing: 10, max: 80 } as const;

/** XP total para alcanzar el nivel L: 50 · L · (L − 1). */
export const LEVEL_XP_FACTOR = 50;

export const RANKS = [
  { id: "E", minLevel: 1, title: "Despertado" },
  { id: "D", minLevel: 10, title: "Aprendiz" },
  { id: "C", minLevel: 20, title: "Cazador" },
  { id: "B", minLevel: 30, title: "Veterano" },
  { id: "A", minLevel: 40, title: "Élite" },
  { id: "S", minLevel: 50, title: "Monarca" },
] as const;
export type RankId = (typeof RANKS)[number]["id"];

/* ---------- Fase 3b: ascensos y habilidades ---------- */

/** Días que dura una prueba de ascenso (los días de baja no cuentan ni la rompen). */
export const TRIAL_DAYS = 7;

export interface TrialRule {
  /** Cada día de la prueba debe ser "cumplido" (qualifies) o "perfecto". */
  daily: "qualifies" | "perfect";
  /** Días perfectos mínimos en la semana (si daily = qualifies). */
  minPerfect: number;
  /** Récords mínimos durante la prueba (y si deben ser en un ejercicio básico). */
  records: number;
  basicRecord: boolean;
  /** Completar una tirada larga o un test de carrera durante la prueba. */
  longRun: boolean;
}

/** Reglas de la prueba para alcanzar cada rango (el E es el de partida). */
export const TRIALS: Record<Exclude<RankId, "E">, TrialRule> = {
  D: { daily: "qualifies", minPerfect: 0, records: 0, basicRecord: false, longRun: false },
  C: { daily: "qualifies", minPerfect: 5, records: 1, basicRecord: false, longRun: false },
  B: { daily: "perfect", minPerfect: 7, records: 1, basicRecord: true, longRun: false },
  A: { daily: "perfect", minPerfect: 7, records: 2, basicRecord: false, longRun: true },
  S: { daily: "perfect", minPerfect: 7, records: 3, basicRecord: true, longRun: true },
};

export type SkillId = "aliento" | "caza" | "escudo" | "dominio" | "monarca";

export const SKILLS: ReadonlyArray<{ id: SkillId; rank: Exclude<RankId, "E">; name: string; desc: string }> = [
  { id: "aliento", rank: "D", name: "Segundo aliento", desc: "1 vez por semana, un día al 70-79 % (con la principal hecha) cuenta como cumplido para la racha." },
  { id: "caza", rank: "C", name: "Día de caza", desc: "1 vez por semana eliges un día con XP base ×2." },
  { id: "escudo", rank: "B", name: "Escudo", desc: "Las penalizaciones por día fallado se reducen a la mitad." },
  { id: "dominio", rank: "A", name: "Dominio", desc: "El bonus de día perfecto sube del +50 % al +75 %." },
  { id: "monarca", rank: "S", name: "Monarca", desc: "El multiplicador de racha nunca baja de ×1,2." },
];

export const SKILL_NUMBERS = {
  alientoMinRatio: 0.7,
  cazaFactor: 2,
  escudoFactor: 0.5,
  dominioBoost: 0.75,
  monarcaMinMultiplier: 1.2,
} as const;
