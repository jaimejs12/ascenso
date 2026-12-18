import { describe, expect, it } from "vitest";
import { DEFAULT_HABITS } from "@/lib/game/defaults";
import { computeGame, indexCompletions } from "@/lib/game/engine";
import { buildMissions } from "@/lib/game/missions";
import { CHECKIN_KEY, FREEZE_KEY, type Completion } from "@/lib/game/types";
import { DEFAULT_PLAN } from "@/lib/plan";
import { asDayKey, eachDay, type DayKey } from "@/lib/time/madrid";
import { buildReminder } from "./reminder";

const c = (day: DayKey, key: string, value: Completion["value"] = null): Completion => ({ day, key, done: true, value, updatedAt: `${day}T20:00:00Z` });
const full = (day: DayKey) => [
  c(day, CHECKIN_KEY),
  ...buildMissions(DEFAULT_PLAN, DEFAULT_HABITS, day)
    .filter((m) => !m.auto)
    .map((m) => c(day, m.key, m.habit?.input === "count" ? { count: m.habit.target ?? 1 } : m.habit?.input === "sleep" ? { bedtime: "23:45", hoursSlept: 8 } : null)),
];
const game = (today: string, comps: Completion[]) =>
  computeGame({ plan: DEFAULT_PLAN, habits: DEFAULT_HABITS, completions: indexCompletions(comps), start: asDayKey("2026-12-21"), today: asDayKey(today) });

describe("recordatorio de la noche", () => {
  const past = [...eachDay(asDayKey("2026-12-21"), asDayKey("2026-12-25"))].flatMap(full);
  it("avisa de la racha y lo que falta si el día no cuenta", () => {
    const r = buildReminder(game("2026-12-26", past))!;
    expect(r.title).toContain("racha de 5 días");
    expect(r.body).toContain("Te falta:");
    expect(r.body).toContain("Usuario de rango E");
  });
  it("no avisa si el día ya cuenta o es de baja", () => {
    expect(buildReminder(game("2026-12-26", [...past, ...full(asDayKey("2026-12-26"))]))).toBeNull();
    expect(buildReminder(game("2026-12-26", [...past, c(asDayKey("2026-12-26"), FREEZE_KEY)]))).toBeNull();
  });
});
