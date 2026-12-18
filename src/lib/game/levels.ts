import { LEVEL_XP_FACTOR, RANKS, type RankId } from "./config";

/** XP total acumulado necesario para estar en el nivel `level` (nivel 1 = 0 XP). */
export function xpToReach(level: number): number {
  if (level <= 1) return 0;
  return LEVEL_XP_FACTOR * level * (level - 1);
}

export function levelForXp(xp: number): number {
  if (xp <= 0) return 1;
  // Inversa de 50·L·(L−1) = xp, redondeada hacia abajo.
  let level = Math.floor((1 + Math.sqrt(1 + (4 * xp) / LEVEL_XP_FACTOR)) / 2);
  while (xpToReach(level + 1) <= xp) level++;
  while (xpToReach(level) > xp) level--;
  return Math.max(1, level);
}

export interface LevelProgress {
  level: number;
  into: number;
  needed: number;
  ratio: number;
}

export function levelProgress(xp: number): LevelProgress {
  const level = levelForXp(xp);
  const floor = xpToReach(level);
  const needed = xpToReach(level + 1) - floor;
  const into = xp - floor;
  return { level, into, needed, ratio: needed === 0 ? 0 : into / needed };
}

export function rankForLevel(level: number): RankId {
  let rank: RankId = "E";
  for (const r of RANKS) if (level >= r.minLevel) rank = r.id;
  return rank;
}
