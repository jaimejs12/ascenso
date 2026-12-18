import type { Plan } from "@/lib/plan/schema";
import { eachDay, monthKey, type DayKey } from "@/lib/time/madrid";
import {
  CHECKIN,
  FREEZERS_PER_MONTH,
  PENALTY,
  PERFECT_DAY_BOOST,
  STREAK_MIN_RATIO,
  STREAK_TIERS,
  type RankId,
} from "./config";
import { levelForXp, levelProgress, rankForLevel, xpToReach, type LevelProgress } from "./levels";
import { buildMissions, isMissionDone } from "./missions";
import { CHECKIN_KEY, FREEZE_KEY, type Completion, type Habit, type Mission } from "./types";

export type CompletionIndex = ReadonlyMap<DayKey, ReadonlyMap<string, Completion>>;

export function indexCompletions(list: readonly Completion[]): Map<DayKey, Map<string, Completion>> {
  const idx = new Map<DayKey, Map<string, Completion>>();
  for (const c of list) {
    let day = idx.get(c.day);
    if (!day) idx.set(c.day, (day = new Map()));
    const prev = day.get(c.key);
    if (!prev || prev.updatedAt <= c.updatedAt) day.set(c.key, c);
  }
  return idx;
}

export function streakMultiplier(streakDays: number): number {
  for (const t of STREAK_TIERS) if (streakDays >= t.minDays) return t.multiplier;
  return 1;
}

export function checkinBonus(consecutiveCheckins: number): number {
  return CHECKIN.base + CHECKIN.perDay * Math.min(Math.max(consecutiveCheckins - 1, 0), CHECKIN.capDays);
}

export function penaltyFor(missingRequired: number): number {
  return Math.min(PENALTY.max, PENALTY.base + PENALTY.perMissing * missingRequired);
}

export interface MissionStatus {
  mission: Mission;
  done: boolean;
  completion: Completion | undefined;
}

export interface DaySummary {
  day: DayKey;
  missions: MissionStatus[];
  requiredTotal: number;
  requiredDone: number;
  ratio: number;
  mainDone: boolean;
  perfect: boolean;
  /** Cuenta para la racha (o está congelado). */
  qualifies: boolean;
  frozen: boolean;
  checkedIn: boolean;
  /** Racha previa al día (la que fija el multiplicador). */
  streakBefore: number;
  multiplier: number;
  baseXp: number;
  boostXp: number;
  checkinXp: number;
  /** XP ganado: (base × multiplicador) + boost + check-in. */
  gainedXp: number;
  /** Solo en días cerrados que no cumplen. */
  penaltyXp: number;
  closed: boolean;
}

export interface GameState {
  totalXp: number;
  level: number;
  rank: RankId;
  progress: LevelProgress;
  /** Racha mostrada: incluye hoy si ya está cumplido. */
  streak: number;
  bestStreak: number;
  multiplier: number;
  freezersLeft: number;
  today: DaySummary;
  days: DaySummary[];
}

export interface GameInput {
  plan: Plan;
  habits: readonly Habit[];
  completions: CompletionIndex;
  /** Primer día de juego (normalmente el primer check-in). */
  start: DayKey;
  today: DayKey;
}

function evaluateDay(
  plan: Plan,
  habits: readonly Habit[],
  day: DayKey,
  records: ReadonlyMap<string, Completion> | undefined,
): Pick<DaySummary, "missions" | "requiredTotal" | "requiredDone" | "ratio" | "mainDone" | "perfect" | "baseXp"> {
  const missions = buildMissions(plan, habits, day).map((mission) => {
    const completion = records?.get(mission.key);
    return { mission, completion, done: isMissionDone(mission, completion) };
  });
  const required = missions.filter((m) => m.mission.required);
  const requiredDone = required.filter((m) => m.done).length;
  const mains = missions.filter((m) => m.mission.main);
  const mainDone = mains.length === 0 || mains.every((m) => m.done);
  const ratio = required.length === 0 ? 1 : requiredDone / required.length;
  const baseXp = missions.reduce((acc, m) => acc + (m.done ? m.mission.xp : 0), 0);
  return {
    missions,
    requiredTotal: required.length,
    requiredDone,
    ratio,
    mainDone,
    perfect: requiredDone === required.length,
    baseXp,
  };
}

/**
 * Estado completo del juego a partir de los hechos guardados. Función pura:
 * mismo input → mismo output, sin red ni reloj.
 *
 * Los días anteriores a `today` están cerrados: si no cumplen y no están
 * congelados, rompen la racha y restan XP. El XP nunca baja del mínimo
 * del nivel más alto alcanzado (no se pierden niveles).
 */
export function computeGame(input: GameInput): GameState {
  const { plan, habits, completions, start, today } = input;
  let xp = 0;
  let maxLevel = 1;
  let streak = 0;
  let bestStreak = 0;
  let checkinRun = 0;
  const freezersUsed = new Map<string, number>();
  const days: DaySummary[] = [];

  for (const day of eachDay(start, today)) {
    const records = completions.get(day);
    const evald = evaluateDay(plan, habits, day, records);
    const closed = day < today;

    const checkedIn = records?.get(CHECKIN_KEY)?.done === true;
    checkinRun = checkedIn ? checkinRun + 1 : 0;

    let frozen = false;
    if (records?.get(FREEZE_KEY)?.done) {
      const used = freezersUsed.get(monthKey(day)) ?? 0;
      if (used < FREEZERS_PER_MONTH) {
        frozen = true;
        freezersUsed.set(monthKey(day), used + 1);
      }
    }

    const streakBefore = streak;
    const multiplier = streakMultiplier(streakBefore);
    const qualifies = frozen || (evald.mainDone && evald.ratio >= STREAK_MIN_RATIO);

    // Un día congelado no da XP de misiones (solo mantiene la racha).
    const baseXp = frozen ? 0 : evald.baseXp;
    const boostXp = !frozen && evald.perfect ? Math.round(baseXp * PERFECT_DAY_BOOST) : 0;
    const checkinXp = checkedIn ? checkinBonus(checkinRun) : 0;
    const gainedXp = Math.round(baseXp * multiplier) + boostXp + checkinXp;

    let penaltyXp = 0;
    xp += gainedXp;
    if (closed) {
      if (qualifies) {
        if (!frozen) streak += 1;
      } else {
        penaltyXp = penaltyFor(evald.requiredTotal - evald.requiredDone);
        streak = 0;
      }
    }
    maxLevel = Math.max(maxLevel, levelForXp(xp));
    if (penaltyXp > 0) {
      const floor = xpToReach(maxLevel);
      const before = xp;
      xp = Math.max(floor, xp - penaltyXp);
      penaltyXp = before - xp;
    }
    bestStreak = Math.max(bestStreak, streak);

    days.push({
      day,
      ...evald,
      baseXp,
      qualifies,
      frozen,
      checkedIn,
      streakBefore,
      multiplier,
      boostXp,
      checkinXp,
      gainedXp,
      penaltyXp,
      closed,
    });
  }

  const todaySummary = days[days.length - 1];
  if (!todaySummary) throw new Error("`start` debe ser anterior o igual a `today`");

  const shownStreak = todaySummary.qualifies && !todaySummary.frozen ? streak + 1 : streak;
  const level = levelForXp(xp);
  return {
    totalXp: xp,
    level,
    rank: rankForLevel(level),
    progress: levelProgress(xp),
    streak: shownStreak,
    bestStreak: Math.max(bestStreak, shownStreak),
    multiplier: todaySummary.multiplier,
    freezersLeft: FREEZERS_PER_MONTH - (freezersUsed.get(monthKey(today)) ?? 0),
    today: todaySummary,
    days,
  };
}

/** Diferencias entre dos estados, para el feedback inmediato. */
export interface GameDelta {
  xp: number;
  levelUp: number | null;
  rankUp: RankId | null;
  becamePerfect: boolean;
  streakChanged: number;
}

export function diffGame(before: GameState, after: GameState): GameDelta {
  return {
    xp: after.totalXp - before.totalXp,
    levelUp: after.level > before.level ? after.level : null,
    rankUp: after.rank !== before.rank && after.level > before.level ? after.rank : null,
    becamePerfect: !before.today.perfect && after.today.perfect,
    streakChanged: after.streak - before.streak,
  };
}

/**
 * XP que aún puedes ganar hoy si completas todas las obligatorias:
 * (base total × multiplicador) + boost de día perfecto + check-in − lo ya ganado.
 */
export function remainingTodayXp(today: DaySummary): number {
  if (today.frozen) return 0;
  const allBase = today.missions.reduce(
    (acc, m) => acc + (m.mission.required || m.done ? m.mission.xp : 0),
    0,
  );
  const potential =
    Math.round(allBase * today.multiplier) + Math.round(allBase * PERFECT_DAY_BOOST) + today.checkinXp;
  return Math.max(0, potential - today.gainedXp);
}

/** Siguiente tramo del multiplicador de racha, o null si ya está en el máximo. */
export function nextStreakTier(streakDays: number): { days: number; multiplier: number } | null {
  const higher = STREAK_TIERS.filter((t) => t.minDays > streakDays);
  const next = higher[higher.length - 1];
  return next ? { days: next.minDays, multiplier: next.multiplier } : null;
}
