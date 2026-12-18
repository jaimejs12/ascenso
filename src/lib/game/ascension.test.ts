import { describe, expect, it } from "vitest";
import { DEFAULT_PLAN } from "@/lib/plan";
import { addDays, asDayKey, eachDay, type DayKey } from "@/lib/time/madrid";
import { trialRequirements, withAutoTrials } from "./ascension";
import { DEFAULT_HABITS } from "./defaults";
import { computeGame, indexCompletions, type RecordHit } from "./engine";
import { buildMissions } from "./missions";
import { CHECKIN_KEY, FREEZE_KEY, HUNT_KEY, TRIAL_KEY, type Completion } from "./types";

const plan = DEFAULT_PLAN;
const habits = DEFAULT_HABITS;
const D = asDayKey;
const START = D("2026-12-21");

const c = (day: DayKey, key: string, value: Completion["value"] = null): Completion => ({
  day,
  key,
  done: true,
  value,
  updatedAt: `${day}T20:00:00Z`,
});

/** Día perfecto; `skip` deja sin hacer esas misiones. */
function dayDone(day: DayKey, skip: string[] = []): Completion[] {
  const out = [c(day, CHECKIN_KEY)];
  for (const m of buildMissions(plan, habits, day)) {
    if (m.auto || skip.includes(m.key)) continue;
    const h = m.habit;
    out.push(
      c(day, m.key, h?.input === "count" ? { count: h.target ?? 1 } : h?.input === "sleep" ? { bedtime: "23:45", hoursSlept: 8 } : null),
    );
  }
  return out;
}

const perfectUntil = (end: string) => [...eachDay(START, D(end))].flatMap((d) => dayDone(d));
/** Un récord básico cada lunes y uno normal cada jueves. */
const weeklyRecords = (end: string): RecordHit[] =>
  [...eachDay(START, D(end))].flatMap((d): RecordHit[] => {
    const w = new Date(`${d}T12:00:00Z`).getUTCDay();
    return w === 1 ? [{ day: d, basic: true }] : w === 4 ? [{ day: d, basic: false }] : [];
  });

function game(end: string, comps: Completion[], recordHits: RecordHit[] = []) {
  return computeGame({ plan, habits, completions: indexCompletions(comps), start: START, today: D(end), recordHits });
}

describe("pruebas de ascenso", () => {
  it("sin prueba no se asciende aunque tengas nivel", () => {
    const g = game("2027-01-20", perfectUntil("2027-01-20"));
    expect(g.level).toBeGreaterThanOrEqual(10);
    expect(g.rank).toBe("E");
    expect(g.nextRank).toMatchObject({ id: "D", eligible: true });
  });

  it("una prueba aceptada antes de tener nivel no cuenta", () => {
    const comps = [...perfectUntil("2027-01-20"), c(START, TRIAL_KEY)];
    expect(game("2027-01-20", comps).trial).toBeNull();
  });

  it("7 días cumplidos → rango D y Segundo aliento", () => {
    const g0 = game("2027-01-20", perfectUntil("2027-01-20"));
    const eligibleDay = g0.days.find((d, i) => i > 0 && d.day && game(d.day, perfectUntil(d.day)).nextRank?.eligible)!.day;
    const comps = [...perfectUntil("2027-01-20"), c(eligibleDay, TRIAL_KEY)];
    const g = game(addDays(eligibleDay, 7), [...comps, ...dayDone(addDays(eligibleDay, 7))]);
    expect(g.trial?.status).toBe("passed");
    expect(g.rank).toBe("D");
    expect(g.skills).toEqual(["aliento"]);
  });

  it("un día fallado rompe la prueba; un día de baja no", () => {
    const base = perfectUntil("2027-01-20");
    const eligible = withAutoTrials({ plan, habits, start: START, today: D("2027-01-20") }, base).find((x) => x.key === TRIAL_KEY)!.day;
    const fail = addDays(eligible, 2);
    const withFail = base.filter((x) => x.day !== fail);
    const g = game(addDays(eligible, 4), [...withFail, c(eligible, TRIAL_KEY)]);
    expect(g.trial).toMatchObject({ status: "failed", endedOn: fail });

    const frozenDay = addDays(eligible, 2);
    const withFreeze = [...base.filter((x) => x.day !== frozenDay), c(frozenDay, FREEZE_KEY), c(eligible, TRIAL_KEY)];
    const g2 = game(addDays(eligible, 6), withFreeze);
    expect(g2.trial?.status).toBe("active"); // el día de baja no cuenta: aún le falta uno
    expect(g2.trial?.days.length).toBe(6);
    const g3 = game(addDays(eligible, 7), withFreeze);
    expect(g3.rank).toBe("D");
  });

  it("6 meses perfectos aceptando cada prueba → rango A con sus habilidades", () => {
    const end = "2027-06-27";
    const recs = weeklyRecords(end);
    const comps = withAutoTrials({ plan, habits, start: START, today: D(end), recordHits: recs }, perfectUntil(end));
    const g = game(end, comps, recs);
    expect(g.rank).toBe("A");
    expect(g.skills).toEqual(["aliento", "caza", "escudo", "dominio"]);
  });

  it("requisitos de la prueba a rango C", () => {
    expect(trialRequirements("C", null).map((r) => r.label)).toEqual([
      "7 días cumplidos seguidos",
      "5 de ellos perfectos",
      "Un récord en el gimnasio",
    ]);
  });
});

describe("habilidades", () => {
  const end = "2027-03-31";
  const recs = weeklyRecords(end);
  const comps = withAutoTrials({ plan, habits, start: START, today: D(end), recordHits: recs }, perfectUntil(end));
  const base = game(end, comps, recs);

  it("llega a rango C con Día de caza", () => {
    expect(["C", "B"]).toContain(base.rank);
    expect(base.skills).toContain("caza");
  });

  it("Día de caza: XP base ×2, una vez por semana", () => {
    const day = D("2027-03-30");
    const nextDay = D("2027-03-31");
    const g = game(end, [...comps, c(day, HUNT_KEY), c(nextDay, HUNT_KEY)], recs);
    const d1 = g.days.find((d) => d.day === day)!;
    const d2 = g.days.find((d) => d.day === nextDay)!;
    expect(d1.hunt).toBe(true);
    expect(d1.baseXp).toBe(base.days.find((d) => d.day === day)!.baseXp * 2);
    expect(d2.hunt).toBe(false);
  });

  it("Segundo aliento salva un día al 70-79 % una vez por semana", () => {
    // Quita 1 de 6 hábitos (83 %) no basta para probarlo; quitamos 2 (≈71 %) en dos días de la misma semana.
    const a = D("2027-03-22");
    const b = D("2027-03-23");
    const skip = ["habit:lectura", "habit:flexiones"];
    const mod = [...comps.filter((x) => x.day !== a && x.day !== b), ...dayDone(a, skip), ...dayDone(b, skip)];
    const g = game(end, mod, recs);
    const da = g.days.find((d) => d.day === a)!;
    const db = g.days.find((d) => d.day === b)!;
    expect(da.ratio).toBeGreaterThanOrEqual(0.7);
    expect(da.ratio).toBeLessThan(0.8);
    expect(da).toMatchObject({ qualifies: true, rescued: true });
    expect(db).toMatchObject({ qualifies: false, rescued: false });
  });
});
