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
