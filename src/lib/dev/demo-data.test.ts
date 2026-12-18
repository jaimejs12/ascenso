import { describe, expect, it } from "vitest";
import { DEFAULT_HABITS } from "@/lib/game/defaults";
import { computeGame, indexCompletions } from "@/lib/game/engine";
import { DEFAULT_PLAN } from "@/lib/plan";
import { recordDays, recordHits } from "@/lib/training/logic";
import { trialRequirements } from "@/lib/game/ascension";
import { generateDemo, SCENARIOS } from "./demo-data";

const sc = (id: string) => SCENARIOS.find((s) => s.id === id)!;

describe("datos de demostración", () => {
  it("deterministas y sin nada el día simulado", () => {
    const a = generateDemo(DEFAULT_PLAN, DEFAULT_HABITS, sc("mes-1"));
    const b = generateDemo(DEFAULT_PLAN, DEFAULT_HABITS, sc("mes-1"));
    expect(a.completions.length).toBe(b.completions.length);
    expect(a.completions.some((c) => c.day === a.today)).toBe(false);
  });
  it("6 meses perfectos: nivel alto, series con progresión y récords", () => {
    const d = generateDemo(DEFAULT_PLAN, DEFAULT_HABITS, sc("mes-6"));
    const g = computeGame({ plan: DEFAULT_PLAN, habits: DEFAULT_HABITS, completions: indexCompletions(d.completions), start: d.startDay, today: d.today, recordHits: recordHits(d.sets, DEFAULT_PLAN) });
    expect(g.level).toBeGreaterThanOrEqual(35);
    expect(g.rank).toBe("A");
    expect(recordDays(d.sets).length).toBeGreaterThan(20);
  });
});

describe("escenarios de prueba de ascenso", () => {
  it.each(["rango-c", "rango-b", "rango-a"])("%s: prueba en el día 7 y el resto de requisitos cumplidos", (id) => {
    const d = generateDemo(DEFAULT_PLAN, DEFAULT_HABITS, sc(id));
    const g = computeGame({ plan: DEFAULT_PLAN, habits: DEFAULT_HABITS, completions: indexCompletions(d.completions), start: d.startDay, today: d.today, recordHits: recordHits(d.sets, DEFAULT_PLAN) });
    const t = g.trial!;
    expect(t.status).toBe("active");
    expect(t.days.map((x) => x.state)).toEqual([...Array(6).fill("ok"), "pending"]);
    expect(trialRequirements(t.target, t).slice(1).every((r) => r.done)).toBe(true);
  });
});

describe("récords en una pasada", () => {
  it("coincide con detectRecords serie a serie", async () => {
    const { detectRecords, recordSets } = await import("@/lib/training/logic");
    const d = generateDemo(DEFAULT_PLAN, DEFAULT_HABITS, sc("mes-3"));
    const fast = recordSets(d.sets).map((s) => s.id).sort();
    const byEx = new Map<string, typeof d.sets>();
    for (const s of d.sets) byEx.set(s.exerciseId!, [...(byEx.get(s.exerciseId!) ?? []), s]);
    const slow: string[] = [];
    for (const sets of byEx.values()) {
      sets.sort((a, b) => (a.day === b.day ? a.setIndex - b.setIndex : a.day < b.day ? -1 : 1));
      sets.forEach((s, i) => {
        if (detectRecords(sets.slice(0, i + 1), s).length > 0) slow.push(s.id);
      });
    }
    expect(fast).toEqual(slow.sort());
  });
});
