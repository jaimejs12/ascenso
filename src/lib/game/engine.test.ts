import { describe, expect, it } from "vitest";
import { DEFAULT_PLAN, dayPlan } from "@/lib/plan";
import { addDays, asDayKey, eachDay, type DayKey } from "@/lib/time/madrid";
import { DEFAULT_HABITS } from "./defaults";
import {
  checkinBonus,
  computeGame,
  indexCompletions,
  nextStreakTier,
  penaltyFor,
  remainingTodayXp,
  streakMultiplier,
} from "./engine";
import { levelForXp, rankForLevel, xpToReach } from "./levels";
import { bedtimeDelayMin, buildMissions } from "./missions";
import { CHECKIN_KEY, FREEZE_KEY, type Completion } from "./types";

const plan = DEFAULT_PLAN;
const habits = DEFAULT_HABITS;
const D = (s: string) => asDayKey(s);

function done(day: DayKey, key: string, value: Completion["value"] = null): Completion {
  return { day, key, done: true, value, updatedAt: `${day}T20:00:00Z` };
}

/** Todas las misiones del día hechas cumpliendo el objetivo. */
function perfectDay(day: DayKey): Completion[] {
  const out: Completion[] = [done(day, CHECKIN_KEY)];
  for (const m of buildMissions(plan, habits, day)) {
    if (m.auto) continue;
    const h = m.habit;
    if (h?.input === "count") out.push(done(day, m.key, { count: h.target ?? 1 }));
    else if (h?.input === "sleep") out.push(done(day, m.key, { bedtime: "23:50", hoursSlept: 7.5 }));
    else out.push(done(day, m.key));
  }
  return out;
}

function run(start: string, today: string, completions: Completion[]) {
  return computeGame({
    plan,
    habits,
    completions: indexCompletions(completions),
    start: D(start),
    today: D(today),
  });
}

describe("niveles", () => {
  it("curva 50·L·(L−1)", () => {
    expect(xpToReach(1)).toBe(0);
    expect(xpToReach(2)).toBe(100);
    expect(xpToReach(10)).toBe(4500);
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(99)).toBe(1);
    expect(levelForXp(100)).toBe(2);
    expect(levelForXp(4499)).toBe(9);
    expect(levelForXp(4500)).toBe(10);
  });
  it("rangos E→S", () => {
    expect(rankForLevel(1)).toBe("E");
    expect(rankForLevel(10)).toBe("D");
    expect(rankForLevel(39)).toBe("B");
    expect(rankForLevel(50)).toBe("S");
  });
});

describe("misiones del día", () => {
  it("lunes de bloque 1: Torso A + hábitos", () => {
    const keys = buildMissions(plan, habits, D("2027-01-04")).map((m) => m.key);
    expect(keys).toEqual(["gym", ...habits.map((h) => `habit:${h.id}`)]);
  });
  it("martes: rodaje + Pierna A, la principal es el gimnasio", () => {
    const ms = buildMissions(plan, habits, D("2027-01-05"));
    expect(ms.find((m) => m.key === "run")?.required).toBe(true);
    expect(ms.find((m) => m.key === "gym")?.main).toBe(true);
  });
  it("domingo: Recuperación automática", () => {
    const ms = buildMissions(plan, habits, D("2027-01-10"));
    expect(ms[0]).toMatchObject({ key: "recovery", auto: true, required: true });
    expect(ms.some((m) => m.kind === "gym" || m.kind === "run")).toBe(false);
  });
  it("semana de descarga: recuperación obligatoria y entrenos opcionales", () => {
    const day = D("2027-02-02"); // martes, semana 7
    expect(dayPlan(plan, day).deload).toBe(true);
    const ms = buildMissions(plan, habits, day);
    expect(ms.find((m) => m.key === "recovery")?.auto).toBe(true);
    expect(ms.find((m) => m.key === "gym")?.required).toBe(false);
    expect(ms.find((m) => m.key === "run")?.required).toBe(false);
  });
  it("antes del plan: solo hábitos", () => {
    const ms = buildMissions(plan, habits, D("2026-12-18"));
    expect(ms.every((m) => m.kind === "habit")).toBe(true);
  });
  it("test de 10 km el domingo 27 de junio", () => {
    const run = buildMissions(plan, habits, D("2027-06-27")).find((m) => m.key === "run");
    expect(run?.isTest).toBe(true);
    expect(run?.title).toBe("Test 10 km");
  });
  it("hora de acostarse cruza la medianoche", () => {
    expect(bedtimeDelayMin("23:40", "00:00")).toBe(-20);
    expect(bedtimeDelayMin("00:45", "00:00")).toBe(45);
    expect(bedtimeDelayMin("01:00", "23:30")).toBe(90);
  });
});

describe("reglas", () => {
  it("multiplicador por racha", () => {
    expect(streakMultiplier(0)).toBe(1);
    expect(streakMultiplier(3)).toBe(1.1);
    expect(streakMultiplier(7)).toBe(1.2);
    expect(streakMultiplier(14)).toBe(1.35);
    expect(streakMultiplier(100)).toBe(1.5);
  });
  it("bonus por entrar crece y tiene tope", () => {
    expect(checkinBonus(1)).toBe(10);
    expect(checkinBonus(2)).toBe(12);
    expect(checkinBonus(50)).toBe(30);
  });
  it("penalización con tope", () => {
    expect(penaltyFor(1)).toBe(35);
    expect(penaltyFor(20)).toBe(80);
  });
});

describe("computeGame", () => {
  it("una semana perfecta sube la racha y da boost", () => {
    const start = "2027-01-04";
    const comps = [...eachDay(D(start), D("2027-01-10"))].flatMap(perfectDay);
    const g = run(start, "2027-01-10", comps);
    expect(g.streak).toBe(7);
    expect(g.days.every((d) => d.perfect)).toBe(true);
    expect(g.today.boostXp).toBeGreaterThan(0);
    expect(g.days[3]?.multiplier).toBe(1.1);
  });

  it("un día fallido rompe la racha y resta XP, sin bajar de nivel", () => {
    const start = "2027-01-04";
    const comps = [...eachDay(D(start), D("2027-01-06"))].flatMap(perfectDay);
    const g = run(start, "2027-01-08", comps);
    const missed = g.days.find((d) => d.day === "2027-01-07");
    expect(missed?.qualifies).toBe(false);
    expect(missed?.penaltyXp).toBeGreaterThan(0);
    expect(g.streak).toBe(0);
    expect(g.totalXp).toBeGreaterThanOrEqual(xpToReach(g.level));
  });

  it("el XP nunca baja del nivel máximo alcanzado", () => {
    const start = "2027-01-04";
    const comps = perfectDay(D(start));
    const g = run(start, "2027-03-01", comps);
    const peak = Math.max(...g.days.map((d) => d.gainedXp));
    expect(peak).toBeGreaterThan(0);
    expect(g.level).toBeGreaterThanOrEqual(levelForXp(g.days[0]!.gainedXp));
    expect(g.totalXp).toBe(xpToReach(g.level));
  });

  it("congeladores: 2 al mes mantienen la racha; el tercero no cuenta", () => {
    const start = "2027-01-04";
    const comps: Completion[] = [
      ...perfectDay(D("2027-01-04")),
      done(D("2027-01-05"), FREEZE_KEY),
      done(D("2027-01-06"), FREEZE_KEY),
      ...perfectDay(D("2027-01-07")),
    ];
    const g = run(start, "2027-01-08", comps);
    expect(g.days.find((d) => d.day === "2027-01-05")?.frozen).toBe(true);
    expect(g.days.find((d) => d.day === "2027-01-06")?.frozen).toBe(true);
    expect(g.freezersLeft).toBe(0);
    expect(g.days.find((d) => d.day === "2027-01-07")?.streakBefore).toBe(1);

    const third = run(start, "2027-01-09", [...comps, done(D("2027-01-08"), FREEZE_KEY)]);
    expect(third.days.find((d) => d.day === "2027-01-08")?.frozen).toBe(false);
  });

  it("hoy no penaliza aunque esté vacío", () => {
    const g = run("2027-01-04", "2027-01-04", []);
    expect(g.today.penaltyXp).toBe(0);
    expect(g.totalXp).toBe(0);
  });

  it("dormir tarde no cumple la misión de sueño", () => {
    const day = D("2027-01-04");
    const comps = perfectDay(day).map((c) =>
      c.key === "habit:sueno" ? { ...c, value: { bedtime: "01:30", hoursSlept: 6 } } : c,
    );
    const g = run("2027-01-04", "2027-01-04", comps);
    expect(g.today.perfect).toBe(false);
    expect(g.today.qualifies).toBe(true); // 5/6 ≥ 80 %
  });

  it("6 meses perfectos ≈ rango A (calibración de la curva)", () => {
    const start = D(plan.startDate);
    const end = D(plan.endDate);
    const comps = [...eachDay(start, end)].flatMap(perfectDay);
    const g = run(plan.startDate, plan.endDate, comps);
    // Por nivel llegas a A; el rango conquistado depende de las pruebas (ascension.test.ts).
    expect(g.rankByLevel).toBe("A");
    expect(g.level).toBeGreaterThanOrEqual(40);
    expect(g.level).toBeLessThan(50);
  });

  it("es determinista", () => {
    const comps = perfectDay(D("2027-01-04"));
    expect(run("2027-01-04", addDays(D("2027-01-04"), 3), comps)).toEqual(
      run("2027-01-04", addDays(D("2027-01-04"), 3), comps),
    );
  });
});

describe("XP pendiente y tramos", () => {
  it("lo que queda por ganar baja a 0 al completar el día", () => {
    const day = D("2027-01-04");
    const empty = run("2027-01-04", "2027-01-04", [done(day, CHECKIN_KEY)]);
    expect(remainingTodayXp(empty.today)).toBeGreaterThan(0);
    const full = run("2027-01-04", "2027-01-04", perfectDay(day));
    expect(remainingTodayXp(full.today)).toBe(0);
    expect(empty.totalXp + remainingTodayXp(empty.today)).toBe(full.totalXp);
  });
  it("siguiente tramo de racha", () => {
    expect(nextStreakTier(0)).toEqual({ days: 3, multiplier: 1.1 });
    expect(nextStreakTier(10)).toEqual({ days: 14, multiplier: 1.35 });
    expect(nextStreakTier(40)).toBeNull();
  });
});

describe("misiones nuevas por defecto", () => {
  it("añade las que faltan sin duplicar ni tocar las editadas", async () => {
    const { DEFAULT_HABITS, withDefaultHabits } = await import("./defaults");
    const old = DEFAULT_HABITS.filter((h) => h.id !== "agua").map((h) => (h.id === "lectura" ? { ...h, target: 20 } : h));
    const merged = withDefaultHabits(old);
    expect(merged.map((h) => h.id).sort()).toEqual(DEFAULT_HABITS.map((h) => h.id).sort());
    expect(merged.find((h) => h.id === "lectura")?.target).toBe(20);
    expect(withDefaultHabits(merged)).toHaveLength(merged.length);
  });
});
