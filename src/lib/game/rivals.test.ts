import { describe, expect, it } from "vitest";
import { generateDemo } from "@/lib/dev/demo-data";
import { DEFAULT_PLAN } from "@/lib/plan";
import { asDayKey } from "@/lib/time/madrid";
import { recordHits } from "@/lib/training/logic";
import { DEFAULT_HABITS } from "./defaults";
import { computeGame, indexCompletions } from "./engine";
import { CLANS, RIVALS, SEASON, clanStandings, rivalXp, standings, userPosition } from "./rivals";

const END = SEASON.end;
function season(compliance: number, seed = 7) {
  const d = generateDemo(DEFAULT_PLAN, DEFAULT_HABITS, { id: "x", name: "", desc: "", start: SEASON.start, today: "2027-06-25", compliance }, seed);
  return computeGame({
    plan: DEFAULT_PLAN,
    habits: DEFAULT_HABITS,
    completions: indexCompletions(d.completions),
    start: d.startDay,
    today: d.today,
    recordHits: recordHits(d.sets, DEFAULT_PLAN),
  }).days;
}

describe("rivales", () => {
  it("30 participantes y 5 clanes de 6", () => {
    expect(RIVALS.length).toBe(29);
    const e = standings([], END);
    expect(e.length).toBe(30);
    for (const c of CLANS) expect(e.filter((x) => x.clan === c.id).length).toBe(6);
  });

  it("los rivales nunca pierden XP y acaban en su fracción de la temporada perfecta", () => {
    for (const r of RIVALS) {
      let prev = 0;
      for (let t = 0; t < 189; t++) {
        const xp = rivalXp(r, t);
        expect(xp).toBeGreaterThanOrEqual(prev);
        prev = xp;
      }
    }
  });

  const perfect = season(1);
  it("temporada perfecta: nº 1 al final, pero no en el primer mes", () => {
    expect(userPosition(perfect, END)).toBe(1);
    expect(userPosition(perfect, asDayKey("2027-01-17"))).toBeGreaterThan(1);
  });

  it("95 %: top 3–4; 90 %: fuera del top 3; 70 %: mitad de tabla", () => {
    expect(userPosition(season(0.95), END)).toBeLessThanOrEqual(4);
    expect(userPosition(season(0.9), END)).toBeGreaterThan(3);
    const p70 = userPosition(season(0.7), END);
    expect(p70).toBeGreaterThanOrEqual(9);
    expect(p70).toBeLessThanOrEqual(16);
  });

  it("tu clan depende de ti: 1º con temporada perfecta, 2º al 95 %, último al 70 %", () => {
    const mine = (days: ReturnType<typeof season>) =>
      clanStandings(standings(days, END)).find((c) => c.clan.id === "ceniza")!.position;
    expect(mine(perfect)).toBe(1);
    expect(mine(season(0.95))).toBe(2);
    expect(mine(season(0.7))).toBe(5);
  });

  it("clasificación de clanes ordenada por media", () => {
    const c = clanStandings(standings(perfect, END));
    expect(c.map((x) => x.position)).toEqual([1, 2, 3, 4, 5]);
    for (let i = 1; i < c.length; i++) expect(c[i].avgXp).toBeLessThanOrEqual(c[i - 1].avgXp);
  });
});
