/**
 * Desbloqueos por nivel (títulos y temas) e insignias por logros.
 * Todo puro: se recalcula a partir del estado del juego y los registros.
 */
import type { RunLog, SetLog } from "@/lib/training/types";
import type { RankId } from "./config";
import type { GameState } from "./engine";

export interface Title {
  id: string;
  name: string;
  minLevel: number;
}

/** Con el plan perfecto llegas a ~nivel 40 en junio: los últimos son para quien no falla. */
export const TITLES: readonly Title[] = [
  { id: "despertado", name: "Despertado", minLevel: 1 },
  { id: "constante", name: "Constante", minLevel: 4 },
  { id: "aprendiz-hierro", name: "Aprendiz de hierro", minLevel: 8 },
  { id: "corredor-alba", name: "Corredor del alba", minLevel: 12 },
  { id: "cazador", name: "Cazador", minLevel: 16 },
  { id: "forjado", name: "Forjado en hierro", minLevel: 21 },
  { id: "imparable", name: "Imparable", minLevel: 26 },
  { id: "veterano", name: "Veterano del sistema", minLevel: 31 },
  { id: "inquebrantable", name: "Inquebrantable", minLevel: 36 },
  { id: "elite", name: "Élite", minLevel: 40 },
  { id: "monarca", name: "Monarca", minLevel: 50 },
];

export interface Theme {
  id: string;
  name: string;
  minLevel: number;
  /** Además del nivel, exige haber conquistado este rango. */
  minRank?: RankId;
  /** Color principal para la muestra. */
  swatch: string;
  desc: string;
}

/** Cada tema cambia fondo animado, barra de nivel, marcos, sonidos y la animación de subida. */
export const THEMES: readonly Theme[] = [
  { id: "arco", name: "Arco", minLevel: 1, swatch: "#4f9dff", desc: "El sistema en su estado puro." },
  { id: "brasa", name: "Brasa", minLevel: 8, swatch: "#ff7a2f", desc: "Brasas que suben, barra de lava y llamaradas al subir." },
  { id: "escarcha", name: "Escarcha", minLevel: 16, swatch: "#8fe3ff", desc: "Cristales de hielo, la barra se congela y el panel se rompe al subir." },
  { id: "tormenta", name: "Tormenta", minLevel: 26, swatch: "#ffe45c", desc: "Cielo eléctrico, relámpagos al completar y truenos." },
  { id: "sombra", name: "Sombra", minLevel: 36, swatch: "#9b6bff", desc: "Humo morado que sube del suelo y sombras que trepan por la barra." },
  { id: "monarca", name: "Monarca", minLevel: 50, minRank: "S", swatch: "#ffcf4a", desc: "Ornamentos y partículas de oro. Solo para rango S." },
];

const RANK_ORDER: readonly RankId[] = ["E", "D", "C", "B", "A", "S"];
const rankAtLeast = (have: RankId, need: RankId | undefined) =>
  !need || RANK_ORDER.indexOf(have) >= RANK_ORDER.indexOf(need);

export const DEFAULT_TITLE = "despertado";
export const DEFAULT_THEME = "arco";

export const isTitleUnlocked = (id: string, level: number) =>
  TITLES.some((t) => t.id === id && t.minLevel <= level);
/** Todos los temas salvo Arco están sellados en rango E. */
export const themeMinRank = (t: Theme): RankId | undefined => t.minRank ?? (t.id === "arco" ? undefined : "D");

export const isThemeUnlocked = (t: Theme, level: number, rank: RankId) =>
  t.minLevel <= level && rankAtLeast(rank, themeMinRank(t));

/** Título/tema activos: si el guardado no está desbloqueado (p. ej. tras perder nivel), el por defecto. */
/** El título elegido si está desbloqueado; si no eliges, el más alto que tengas. */
export function activeTitle(id: string | null | undefined, level: number): Title {
  const chosen = TITLES.find((t) => t.id === id && t.minLevel <= level);
  if (chosen) return chosen;
  return [...TITLES].reverse().find((t) => t.minLevel <= level) ?? TITLES[0];
}
export function activeTheme(id: string | null | undefined, level: number, rank: RankId): Theme {
  return THEMES.find((t) => t.id === id && isThemeUnlocked(t, level, rank)) ?? THEMES[0];
}

/** Lo que se desbloquea al llegar exactamente a `level` (para el aviso de subida). */
export function unlocksAt(level: number): string[] {
  return [
    ...TITLES.filter((t) => t.minLevel === level).map((t) => `título «${t.name}»`),
    ...THEMES.filter((t) => t.minLevel === level && !t.minRank).map((t) => `tema ${t.name}`),
  ];
}

/* ---------- insignias por niveles ---------- */

export const TIERS = ["Bronce", "Plata", "Oro", "Maestro"] as const;
export type TierName = (typeof TIERS)[number];

export interface BadgeMetrics {
  bestStreak: number;
  perfectDays: number;
  records: number;
  volumeKg: number;
  km: number;
  pages: number;
  pushups: number;
  waterDays: number;
  sleepDays: number;
  tests5k: number;
  best5kS: number | null;
  best10kS: number | null;
}

export interface TierStatus {
  name: TierName;
  label: string;
  met: boolean;
}

export interface TieredBadge {
  id: string;
  name: string;
  /** Nivel conseguido (0 = ninguno, 4 = Maestro). */
  tier: number;
  tiers: TierStatus[];
  /** Progreso hacia el siguiente nivel. */
  next: { label: string; current: number; target: number } | null;
}

const fmtN = new Intl.NumberFormat("es-ES");

function numeric(id: string, name: string, value: number, targets: number[], unit: (n: number) => string): TieredBadge {
  const tiers = targets.map((t, i) => ({ name: TIERS[i], label: unit(t), met: value >= t }));
  const tier = tiers.filter((t) => t.met).length;
  const nextTarget = targets[tier];
  return {
    id,
    name,
    tier,
    tiers,
    next: nextTarget === undefined ? null : { label: unit(nextTarget), current: Math.min(value, nextTarget), target: nextTarget },
  };
}

/**
 * Cifras pensadas para el plan de 6 meses: Bronce llega pronto, Oro exige
 * constancia de verdad y Maestro es casi imposible sin un plan impecable.
 */
export function computeTieredBadges(m: BadgeMetrics): TieredBadge[] {
  const days = (n: number) => `${fmtN.format(n)} días`;
  const tests: TierStatus[] = [
    { name: "Bronce", label: "Completa un test de 5 km", met: m.tests5k >= 1 },
    { name: "Plata", label: "5 km en menos de 27′", met: m.best5kS !== null && m.best5kS < 27 * 60 },
    { name: "Oro", label: "10 km en menos de 55′", met: m.best10kS !== null && m.best10kS < 55 * 60 },
    { name: "Maestro", label: "10 km en menos de 50′", met: m.best10kS !== null && m.best10kS < 50 * 60 },
  ];
  let testTier = 0;
  while (testTier < 4 && tests[testTier].met) testTier++;
  return [
    numeric("racha", "Racha", m.bestStreak, [14, 30, 60, 150], days),
    numeric("perfectos", "Días perfectos", m.perfectDays, [10, 30, 75, 150], days),
    numeric("records", "Récords", m.records, [20, 60, 120, 180], (n) => `${n} récords`),
    numeric("volumen", "Volumen levantado", m.volumeKg / 1000, [50, 125, 250, 375], (n) => `${fmtN.format(n)} t`),
    numeric("km", "Kilómetros", m.km, [50, 150, 300, 450], (n) => `${fmtN.format(n)} km`),
    numeric("paginas", "Páginas leídas", m.pages, [300, 750, 1300, 1800], (n) => `${fmtN.format(n)} páginas`),
    numeric("flexiones", "Flexiones", m.pushups, [1000, 2500, 4500, 5500], (n) => `${fmtN.format(n)} flexiones`),
    numeric("agua", "Hidratación", m.waterDays, [30, 60, 120, 180], days),
    numeric("sueno", "Dormir a tu hora", m.sleepDays, [30, 60, 120, 180], days),
    {
      id: "tests",
      name: "Tests de carrera",
      tier: testTier,
      tiers: tests.map((t, i) => ({ ...t, met: i < testTier })),
      next: testTier < 4 ? { label: tests[testTier].label, current: 0, target: 1 } : null,
    },
  ];
}

/** Cifras de las insignias a partir del juego y los registros. */
export function computeBadgeMetrics(
  game: GameState,
  sets: readonly SetLog[],
  runs: readonly RunLog[],
  records: number,
): BadgeMetrics {
  let pages = 0;
  let pushups = 0;
  let waterDays = 0;
  let sleepDays = 0;
  let perfectDays = 0;
  for (const d of game.days) {
    if (d.perfect && !d.frozen) perfectDays++;
    for (const m of d.missions) {
      const count = m.completion?.value?.count ?? 0;
      if (m.mission.key === "habit:lectura") pages += count;
      if (m.mission.key === "habit:flexiones") pushups += count;
      if (m.done && m.mission.key === "habit:agua") waterDays++;
      if (m.done && m.mission.key === "habit:sueno") sleepDays++;
    }
  }
  const liveSets = sets.filter((x) => !x.deleted && (x.reps ?? 0) > 0);
  const liveRuns = runs.filter((r) => !r.deleted && r.distanceKm);
  const bestFor = (km: number) => {
    const times = liveRuns
      .filter((r) => r.durationS && r.distanceKm! >= km * 0.99)
      .map((r) => (r.durationS! * km) / r.distanceKm!);
    return times.length ? Math.min(...times) : null;
  };
  return {
    bestStreak: game.bestStreak,
    perfectDays,
    records,
    volumeKg: liveSets.reduce((acc, x) => acc + (x.weightKg ?? 0) * (x.reps ?? 0), 0),
    km: Math.round(liveRuns.reduce((acc, r) => acc + (r.distanceKm ?? 0), 0)),
    pages,
    pushups,
    waterDays,
    sleepDays,
    tests5k: liveRuns.filter((r) => r.type === "test" && (r.distanceKm ?? 0) >= 4.95).length,
    best5kS: bestFor(5),
    best10kS: bestFor(10),
  };
}
