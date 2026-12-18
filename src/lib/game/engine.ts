import type { Plan } from "@/lib/plan/schema";
import { addDays, eachDay, isoWeekday, monthKey, type DayKey } from "@/lib/time/madrid";
import {
  CHECKIN,
  FREEZERS_PER_MONTH,
  PENALTY,
  PERFECT_DAY_BOOST,
  RANKS,
  SKILL_NUMBERS,
  SKILLS,
  STREAK_MIN_RATIO,
  STREAK_TIERS,
  TRIAL_DAYS,
  TRIALS,
  type RankId,
  type SkillId,
} from "./config";
import { levelForXp, levelProgress, rankForLevel, xpToReach, type LevelProgress } from "./levels";
import { buildMissions, isMissionDone } from "./missions";
import { dayPlan } from "@/lib/plan/calendar";
import { EVENT_XP, eventForWeek, weekStart, type WeekEvent } from "./events";
import { CHECKIN_KEY, FREEZE_KEY, HUNT_KEY, TRIAL_KEY, type Completion, type Habit, type Mission } from "./types";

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
  /** Salvado por "Segundo aliento". */
  rescued: boolean;
  /** "Día de caza" activo (XP base ×2). */
  hunt: boolean;
  huntFactor: number;
  /** Bonus de día perfecto aplicable ese día (0,5 o 0,75 con Dominio). */
  boostRate: number;
  /** Recompensa de la mazmorra semanal cobrada este día (ya incluida en gainedXp). */
  eventXp: number;
}

/** Un récord de entreno (para pruebas de ascenso y Confianza). */
export interface RecordHit {
  day: DayKey;
  /** En un ejercicio básico (press banca, sentadilla, peso muerto, militar…). */
  basic: boolean;
}

export interface TrialProgress {
  target: Exclude<RankId, "E">;
  start: DayKey;
  status: "active" | "passed" | "failed";
  /** Días que cuentan (los de baja no). "pending" = hoy, aún abierto. */
  days: Array<{ day: DayKey; state: "ok" | "fail" | "pending" }>;
  perfectDays: number;
  records: number;
  basicRecords: number;
  longRun: boolean;
  endedOn: DayKey | null;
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
  /** Rango por nivel (lo que te permite intentar) frente a `rank` (lo conquistado). */
  rankByLevel: RankId;
  skills: SkillId[];
  /** Prueba en curso o la última intentada para el siguiente rango. */
  trial: TrialProgress | null;
  /** Siguiente rango y si ya tienes nivel para intentarlo. */
  nextRank: { id: Exclude<RankId, "E">; minLevel: number; eligible: boolean } | null;
  /** Día de caza: disponible esta semana / día en que se usó. */
  huntUsedOn: DayKey | null;
  alientoUsedOn: DayKey | null;
  /** Días en que se conquistó cada rango (en orden). */
  rankHistory: Array<{ day: DayKey; rank: RankId }>;
  /** Mazmorra de esta semana. */
  event: WeekEvent;
  /** Mazmorras completadas (todas las semanas). */
  eventsWon: number;
}

export interface GameInput {
  plan: Plan;
  habits: readonly Habit[];
  completions: CompletionIndex;
  /** Primer día de juego (normalmente el primer check-in). */
  start: DayKey;
  today: DayKey;
  /** Récords de entreno (de los registros de series). */
  recordHits?: readonly RecordHit[];
}

const weekOf = (day: DayKey) => addDays(day, 1 - isoWeekday(day));
const rankIndex = (r: RankId) => RANKS.findIndex((x) => x.id === r);
const hasSkill = (rankIdx: number, skill: SkillId) =>
  rankIdx >= rankIndex(SKILLS.find((s) => s.id === skill)!.rank);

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
  const recordsByDay = new Map<DayKey, RecordHit[]>();
  for (const r of input.recordHits ?? []) recordsByDay.set(r.day, [...(recordsByDay.get(r.day) ?? []), r]);

  let xp = 0;
  let maxLevel = 1;
  let streak = 0;
  let bestStreak = 0;
  let checkinRun = 0;
  let rankIdx = 0;
  let trial: TrialProgress | null = null;
  const freezersUsed = new Map<string, number>();
  const huntWeeks = new Map<DayKey, DayKey>();
  const alientoWeeks = new Map<DayKey, DayKey>();
  const days: DaySummary[] = [];
  const rankHistory: Array<{ day: DayKey; rank: RankId }> = [];
  const events = new Map<DayKey, WeekEvent>();
  let eventsWon = 0;
  const eventOf = (week: DayKey): WeekEvent => {
    let ev = events.get(week);
    if (!ev) {
      const def = eventForWeek(week);
      let target = 0;
      if (def.rule.kind === "all") {
        const key = def.rule.key;
        for (let i = 0; i < 7; i++) {
          const d = addDays(week, i);
          if (d < start) continue;
          if (buildMissions(plan, habits, d).some((m) => m.key === key)) target++;
        }
        target = Math.max(1, target);
      } else target = def.rule.n;
      ev = { week, def, progress: 0, target, doneOn: null };
      events.set(week, ev);
    }
    return ev;
  };

  for (const day of eachDay(start, today)) {
    const records = completions.get(day);
    const evald = evaluateDay(plan, habits, day, records);
    const closed = day < today;
    const week = weekOf(day);
    const rankAtDay = rankIdx; // las habilidades ganadas hoy cuentan desde mañana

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
    let multiplier = streakMultiplier(streakBefore);
    if (hasSkill(rankAtDay, "monarca")) multiplier = Math.max(multiplier, SKILL_NUMBERS.monarcaMinMultiplier);
    const rawQualifies = frozen || (evald.mainDone && evald.ratio >= STREAK_MIN_RATIO);
    let qualifies = rawQualifies;

    let hunt = false;
    if (!frozen && records?.get(HUNT_KEY)?.done && hasSkill(rankAtDay, "caza")) {
      const usedOn = huntWeeks.get(week);
      if (!usedOn || usedOn === day) {
        hunt = true;
        huntWeeks.set(week, day);
      }
    }
    const huntFactor = hunt ? SKILL_NUMBERS.cazaFactor : 1;
    const boostRate = hasSkill(rankAtDay, "dominio") ? SKILL_NUMBERS.dominioBoost : PERFECT_DAY_BOOST;

    // Un día congelado no da XP de misiones (solo mantiene la racha).
    const baseXp = frozen ? 0 : evald.baseXp * huntFactor;
    const boostXp = !frozen && evald.perfect ? Math.round(baseXp * boostRate) : 0;
    const checkinXp = checkedIn ? checkinBonus(checkinRun) : 0;

    // Mazmorra semanal.
    let eventXp = 0;
    const ev = eventOf(week);
    if (!ev.doneOn) {
      const r = ev.def.rule;
      let add = 0;
      if (r.kind === "perfect") add = !frozen && evald.perfect ? 1 : 0;
      else if (r.kind === "qualify") add = rawQualifies ? 1 : 0;
      else if (r.kind === "habit") add = !frozen && evald.missions.some((m) => m.mission.key === r.key && m.done) ? 1 : 0;
      else if (r.kind === "records") add = frozen ? 0 : (recordsByDay.get(day)?.length ?? 0);
      else {
        const has = evald.missions.find((m) => m.mission.key === r.key);
        if (has?.done) add = 1;
        else if (has && frozen) ev.target = Math.max(1, ev.target - 1);
      }
      ev.progress += add;
      if (ev.progress >= ev.target) {
        ev.doneOn = day;
        eventXp = EVENT_XP;
        eventsWon++;
      }
    }
    const gainedXp = Math.round(baseXp * multiplier) + boostXp + checkinXp + eventXp;

    let rescued = false;
    if (
      closed &&
      !qualifies &&
      hasSkill(rankAtDay, "aliento") &&
      evald.mainDone &&
      evald.ratio >= SKILL_NUMBERS.alientoMinRatio &&
      !alientoWeeks.has(week)
    ) {
      qualifies = true;
      rescued = true;
      alientoWeeks.set(week, day);
    }

    let penaltyXp = 0;
    xp += gainedXp;
    if (closed) {
      if (qualifies) {
        if (!frozen) streak += 1;
      } else {
        penaltyXp = penaltyFor(evald.requiredTotal - evald.requiredDone);
        if (hasSkill(rankAtDay, "escudo")) penaltyXp = Math.round(penaltyXp * SKILL_NUMBERS.escudoFactor);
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

    // ---- Prueba de ascenso ----
    const next = RANKS[rankIdx + 1];
    if (next && records?.get(TRIAL_KEY)?.done && maxLevel >= next.minLevel) {
      const canStart = !trial || trial.status === "passed" || (trial.status === "failed" && (trial.endedOn ?? day) < day);
      if (canStart && !(trial?.status === "active")) {
        trial = {
          target: next.id as Exclude<RankId, "E">,
          start: day,
          status: "active",
          days: [],
          perfectDays: 0,
          records: 0,
          basicRecords: 0,
          longRun: false,
          endedOn: null,
        };
      }
    }
    if (trial?.status === "active" && day >= trial.start && !frozen) {
      const rule = TRIALS[trial.target];
      const dayOk = rule.daily === "perfect" ? evald.perfect : evald.mainDone && evald.ratio >= STREAK_MIN_RATIO;
      const hits = recordsByDay.get(day) ?? [];
      const runDone = evald.missions.find((m) => m.mission.key === "run")?.done ?? false;
      const longToday = runDone && (dayPlan(plan, day).run?.type === "larga" || dayPlan(plan, day).run?.type === "test");
      const t: TrialProgress = {
        ...trial,
        days: [...trial.days, { day, state: dayOk ? "ok" : closed ? "fail" : "pending" }],
        perfectDays: trial.perfectDays + (evald.perfect ? 1 : 0),
        records: trial.records + hits.length,
        basicRecords: trial.basicRecords + hits.filter((h) => h.basic).length,
        longRun: trial.longRun || longToday,
      };
      if (closed && !dayOk) {
        t.status = "failed";
        t.endedOn = day;
      } else if (t.days.length >= TRIAL_DAYS) {
        const complete =
          t.days.every((d) => d.state === "ok") &&
          t.perfectDays >= rule.minPerfect &&
          t.records >= rule.records &&
          (!rule.basicRecord || t.basicRecords >= 1) &&
          (!rule.longRun || t.longRun);
        if (complete) {
          t.status = "passed";
          t.endedOn = day;
          rankIdx += 1;
          rankHistory.push({ day, rank: RANKS[rankIdx].id });
        } else if (closed) {
          t.status = "failed";
          t.endedOn = day;
        }
      }
      trial = t;
    }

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
      rescued,
      hunt,
      huntFactor,
      boostRate,
      eventXp,
    });
  }

  const todaySummary = days[days.length - 1];
  if (!todaySummary) throw new Error("`start` debe ser anterior o igual a `today`");

  const shownStreak = todaySummary.qualifies && !todaySummary.frozen ? streak + 1 : streak;
  const level = levelForXp(xp);
  const rank = RANKS[rankIdx].id;
  const nextRank = RANKS[rankIdx + 1];
  const thisWeek = weekOf(today);
  return {
    totalXp: xp,
    level,
    rank,
    rankByLevel: rankForLevel(level),
    progress: levelProgress(xp),
    streak: shownStreak,
    bestStreak: Math.max(bestStreak, shownStreak),
    multiplier: todaySummary.multiplier,
    freezersLeft: FREEZERS_PER_MONTH - (freezersUsed.get(monthKey(today)) ?? 0),
    today: todaySummary,
    days,
    skills: SKILLS.filter((s) => hasSkill(rankIdx, s.id)).map((s) => s.id),
    trial,
    nextRank: nextRank
      ? { id: nextRank.id as Exclude<RankId, "E">, minLevel: nextRank.minLevel, eligible: maxLevel >= nextRank.minLevel }
      : null,
    huntUsedOn: huntWeeks.get(thisWeek) ?? null,
    alientoUsedOn: alientoWeeks.get(thisWeek) ?? null,
    rankHistory,
    event: { ...eventOf(weekStart(today)) },
    eventsWon,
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
    rankUp: rankIndex(after.rank) > rankIndex(before.rank) ? after.rank : null,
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
  const base = allBase * today.huntFactor;
  const potential = Math.round(base * today.multiplier) + Math.round(base * today.boostRate) + today.checkinXp;
  return Math.max(0, potential - today.gainedXp);
}

/** Siguiente tramo del multiplicador de racha, o null si ya está en el máximo. */
export function nextStreakTier(streakDays: number): { days: number; multiplier: number } | null {
  const higher = STREAK_TIERS.filter((t) => t.minDays > streakDays);
  const next = higher[higher.length - 1];
  return next ? { days: next.minDays, multiplier: next.multiplier } : null;
}

/** Rango conquistado al final de un día dado. */
export function rankOn(game: Pick<GameState, "rankHistory">, day: DayKey): RankId {
  let r: RankId = "E";
  for (const h of game.rankHistory) if (h.day <= day) r = h.rank;
  return r;
}
