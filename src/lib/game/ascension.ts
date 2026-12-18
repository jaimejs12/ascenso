/**
 * Pruebas de ascenso: vista (requisitos, cuenta atrás) y un ayudante para
 * simulaciones que acepta las pruebas en cuanto se puede. Funciones puras.
 */
import { eachDay } from "@/lib/time/madrid";
import { RANKS, SKILLS, TRIAL_DAYS, TRIALS, type RankId } from "./config";
import { computeGame, indexCompletions, type GameInput, type GameState, type TrialProgress } from "./engine";
import { xpToReach } from "./levels";
import { TRIAL_KEY, type Completion } from "./types";

export interface Requirement {
  label: string;
  done: boolean;
  /** Texto de progreso ("3/5"). */
  progress?: string;
}

/** Lista de requisitos de la prueba hacia `target`, con lo que llevas. */
export function trialRequirements(target: Exclude<RankId, "E">, t: TrialProgress | null): Requirement[] {
  const rule = TRIALS[target];
  const active = t && t.target === target && t.status !== "failed" ? t : null;
  const okDays = active ? active.days.filter((d) => d.state === "ok").length : 0;
  const out: Requirement[] = [
    {
      label: rule.daily === "perfect" ? `${TRIAL_DAYS} días perfectos seguidos` : `${TRIAL_DAYS} días cumplidos seguidos`,
      done: okDays >= TRIAL_DAYS,
      progress: `${Math.min(okDays, TRIAL_DAYS)}/${TRIAL_DAYS}`,
    },
  ];
  if (rule.daily === "qualifies" && rule.minPerfect > 0) {
    out.push({
      label: `${rule.minPerfect} de ellos perfectos`,
      done: (active?.perfectDays ?? 0) >= rule.minPerfect,
      progress: `${Math.min(active?.perfectDays ?? 0, rule.minPerfect)}/${rule.minPerfect}`,
    });
  }
  if (rule.records > 0) {
    out.push({
      label: rule.records === 1 ? "Un récord en el gimnasio" : `${rule.records} récords en el gimnasio`,
      done: (active?.records ?? 0) >= rule.records,
      progress: `${Math.min(active?.records ?? 0, rule.records)}/${rule.records}`,
    });
  }
  if (rule.basicRecord) {
    out.push({ label: "Al menos uno en un ejercicio básico", done: (active?.basicRecords ?? 0) >= 1 });
  }
  if (rule.longRun) {
    out.push({ label: "Completar la tirada larga (o un test)", done: active?.longRun ?? false });
  }
  return out;
}

export function skillForRank(rank: RankId) {
  return SKILLS.find((s) => s.rank === rank) ?? null;
}

export function rankInfo(rank: RankId) {
  return RANKS.find((r) => r.id === rank) ?? RANKS[0];
}

/**
 * Días estimados para tener nivel del siguiente rango, según el XP medio
 * ganado en los últimos 14 días cerrados. null si no hay datos o ya puedes.
 */
export function daysToNextRank(game: GameState): number | null {
  if (!game.nextRank || game.nextRank.eligible) return null;
  const closed = game.days.filter((d) => d.closed).slice(-14);
  if (closed.length < 3) return null;
  const net = closed.reduce((acc, d) => acc + d.gainedXp - d.penaltyXp, 0) / closed.length;
  if (net <= 0) return null;
  const missing = xpToReach(game.nextRank.minLevel) - game.totalXp;
  return Math.max(1, Math.ceil(missing / net));
}

/**
 * Para simulaciones y datos de prueba: acepta cada prueba de ascenso el
 * primer día en que es posible (y tras un fallo, al día siguiente).
 */
export function withAutoTrials(input: Omit<GameInput, "completions">, completions: readonly Completion[]): Completion[] {
  const extra: Completion[] = [];
  for (const day of eachDay(input.start, input.today)) {
    const g = computeGame({ ...input, today: day, completions: indexCompletions([...completions, ...extra]) });
    const busy = g.trial?.status === "active";
    if (!busy && g.nextRank?.eligible && !(g.trial?.status === "failed" && g.trial.endedOn === day)) {
      extra.push({ day, key: TRIAL_KEY, done: true, value: null, updatedAt: `${day}T08:00:00.000Z` });
    }
  }
  return [...completions, ...extra];
}

