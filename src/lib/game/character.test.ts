import { describe, expect, it } from "vitest";
import { DEFAULT_PLAN } from "@/lib/plan";
import { asDayKey, eachDay, type DayKey } from "@/lib/time/madrid";
import { computeStats, rawStats, statLevel, STAT_LEVEL_FACTOR } from "./character";
import { DEFAULT_HABITS } from "./defaults";
import { computeGame, indexCompletions } from "./engine";
import { buildMissions } from "./missions";
import { CHECKIN_KEY, type Completion } from "./types";

const plan = DEFAULT_PLAN;
const D = asDayKey;

function perfectDay(day: DayKey): Completion[] {
  const out: Completion[] = [{ day, key: CHECKIN_KEY, done: true, value: null, updatedAt: `${day}T20:00:00Z` }];
  for (const m of buildMissions(plan, DEFAULT_HABITS, day)) {
    if (m.auto) continue;
    const h = m.habit;
    const value =
      h?.input === "count" ? { count: h.target ?? 1 } : h?.input === "sleep" ? { bedtime: "23:50", hoursSlept: 7.5 } : null;
    out.push({ day, key: m.key, done: true, value, updatedAt: `${day}T20:00:00Z` });
  }
  return out;
}

/** 6 meses perfectos (todo el plan) con ~1 récord cada 2 entrenos. */
function perfectSeason(ratio = 1) {
  const start = D("2026-12-21");
  const end = D("2027-06-27");
  const days = [...eachDay(start, end)];
  const comps = days.flatMap((d, i) => (i % 100 < ratio * 100 ? perfectDay(d) : []));
  const game = computeGame({ plan, habits: DEFAULT_HABITS, completions: indexCompletions(comps), start, today: end });
  const recordDays = days.filter((d, i) => i % 3 === 0 && i % 100 < ratio * 100);
  return { game, recordDays };
}

describe("personaje", () => {
  it("nivel de estadística con la curva factor·L·(L−1)", () => {
    expect(statLevel(0).level).toBe(1);
    expect(statLevel(STAT_LEVEL_FACTOR * 2).level).toBe(2);
    expect(statLevel(STAT_LEVEL_FACTOR * 2 - 1).level).toBe(1);
  });

  it("los días de baja no suman y los récords suman confianza", () => {
    const { game, recordDays } = perfectSeason();
    const raw = rawStats(game.days, recordDays);
    const fewer = rawStats(game.days, recordDays.slice(1));
    expect(raw.confianza - fewer.confianza).toBe(15);
    expect(raw.fuerza).toBeGreaterThan(0);
  });

  it("calibración: con 6 meses perfectos todas las estadísticas quedan entre 30 y 40", () => {
    const { game, recordDays } = perfectSeason();
    const stats = computeStats(game.days, recordDays);
    // 70 %: claramente por debajo.
    const partial = perfectSeason(0.7);
    const lower = computeStats(partial.game.days, partial.recordDays);
    lower.forEach((s, i) => expect(s.level).toBeLessThan(stats[i].level));
    for (const s of stats) {
      expect(s.level, s.key).toBeGreaterThanOrEqual(30);
      expect(s.level, s.key).toBeLessThanOrEqual(40);
    }
  });

  it("la evolución es monótona: hace 30 días nunca es mayor que hoy", () => {
    const { game, recordDays } = perfectSeason();
    const now = computeStats(game.days, recordDays);
    const before = computeStats(game.days, recordDays, D("2027-05-28"));
    now.forEach((s, i) => expect(s.points).toBeGreaterThanOrEqual(before[i].points));
  });
});
