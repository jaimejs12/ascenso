/**
 * "Poder": una cifra que resume lo fuerte que es tu personaje. Crece con tus
 * estadísticas y se multiplica ×3 por cada rango conquistado, para que el
 * salto entre rangos se note de verdad (E ≈ cientos, A ≈ decenas de miles).
 */
import { addDays, type DayKey } from "@/lib/time/madrid";
import { computeStats } from "./character";
import type { RankId } from "./config";
import { rankOn, type GameState } from "./engine";

export const RANK_POWER: Record<RankId, number> = { E: 1, D: 3, C: 9, B: 27, A: 81, S: 243 };
const PER_STAT_LEVEL = 4;

export function powerFor(statLevelsSum: number, rank: RankId): number {
  return Math.round(PER_STAT_LEVEL * Math.max(statLevelsSum, 5) * RANK_POWER[rank]);
}

export interface PowerView {
  /** Suma de niveles de las 5 estadísticas (base del poder). */
  statSum: number;
  now: number;
  /** Poder hace `daysAgo` días (o el primer día si llevas menos). */
  before: number;
  daysAgo: number;
  /** now / before. */
  factor: number;
}

export function computePower(game: GameState, recordDays: readonly DayKey[]): PowerView {
  const sum = (until?: DayKey) => computeStats(game.days, recordDays, until).reduce((a, s) => a + s.level, 0);
  const today = game.today.day;
  const first = game.days[0]?.day ?? today;
  const target = addDays(today, -30);
  const then = target < first ? first : target;
  const daysAgo = Math.round((Date.parse(today) - Date.parse(then)) / 86_400_000);
  const statSum = sum();
  const now = powerFor(statSum, game.rank);
  const before = powerFor(sum(then), rankOn(game, then));
  return { statSum, now, before, daysAgo, factor: before > 0 ? now / before : 1 };
}
