import { describe, expect, it } from "vitest";
import type { Completion } from "@/lib/game/types";
import { asDayKey, type DayKey } from "@/lib/time/madrid";
import { dayPlan } from "./calendar";
import { DEFAULT_PLAN } from "./index";
import { canMove, moveKey, movesFrom, weekWarnings, withMoves, type MoveKind } from "./moves";

const d = (s: string) => asDayKey(s);
const mv = (kind: MoveKind, from: string, to: string, at = "2026-12-21T10:00:00Z"): Completion => ({
  day: d(from),
  key: moveKey(kind, d(to)),
  done: true,
  value: null,
  updatedAt: at,
});
const never = () => false;

// Semana 1: lunes 21 dic (Torso A) … domingo 27 dic (descanso).
describe("mover entreno", () => {
  it("mover Torso A del lunes al domingo deja el lunes de descanso", () => {
    const p = withMoves(DEFAULT_PLAN, movesFrom([mv("gym", "2026-12-21", "2026-12-27")]));
    expect(dayPlan(p, d("2026-12-27")).gym?.id).toBe("torso-a");
    expect(dayPlan(p, d("2026-12-21")).gym).toBeNull();
    expect(dayPlan(p, d("2026-12-21")).rest).toBe(true);
    expect(dayPlan(p, d("2026-12-27")).rest).toBe(false);
  });

  it("entre dos días con entreno, se intercambian", () => {
    const p = withMoves(DEFAULT_PLAN, movesFrom([mv("gym", "2026-12-21", "2026-12-23")]));
    expect(dayPlan(p, d("2026-12-21")).gym?.id).toBe("torso-b");
    expect(dayPlan(p, d("2026-12-23")).gym?.id).toBe("torso-a");
  });

  it("deshacer (done false) vuelve al plan original; otras semanas no cambian", () => {
    const p = withMoves(DEFAULT_PLAN, movesFrom([{ ...mv("gym", "2026-12-21", "2026-12-27"), done: false }]));
    expect(dayPlan(p, d("2026-12-21")).gym?.id).toBe("torso-a");
    const q = withMoves(DEFAULT_PLAN, movesFrom([mv("gym", "2026-12-21", "2026-12-27")]));
    expect(dayPlan(q, d("2026-12-28")).gym?.id).toBe("torso-a");
  });

  it("las carreras también se mueven", () => {
    const sat = dayPlan(DEFAULT_PLAN, d("2026-12-26")).run;
    const p = withMoves(DEFAULT_PLAN, movesFrom([mv("run", "2026-12-26", "2026-12-27")]));
    expect(dayPlan(p, d("2026-12-27")).run).toEqual(sat);
    expect(dayPlan(p, d("2026-12-26")).run).toBeNull();
  });

  it("reglas: misma semana, no al pasado, no lo hecho, máximo 2 por semana", () => {
    const today = d("2026-12-22") as DayKey;
    const P = DEFAULT_PLAN;
    expect(canMove(P, [], "gym", d("2026-12-22"), d("2026-12-29"), today, never).ok).toBe(false);
    expect(canMove(P, [], "gym", d("2026-12-21"), d("2026-12-27"), today, never).ok).toBe(false);
    expect(canMove(P, [], "gym", d("2026-12-22"), d("2026-12-27"), today, () => true).ok).toBe(false);
    expect(canMove(P, [], "gym", d("2026-12-27"), d("2026-12-26"), today, never).ok).toBe(false);
    expect(canMove(P, [], "gym", d("2026-12-22"), d("2026-12-27"), today, never).ok).toBe(true);
    const two = movesFrom([mv("gym", "2026-12-23", "2026-12-27"), mv("run", "2026-12-24", "2026-12-25")]);
    expect(canMove(withMoves(P, two), two, "gym", d("2026-12-22"), d("2026-12-23"), today, never).ok).toBe(false);
  });

  it("avisa de dos piernas seguidas y de pierna antes de la tirada larga", () => {
    expect(weekWarnings(DEFAULT_PLAN, d("2026-12-21"))).toEqual([]);
    const p = withMoves(DEFAULT_PLAN, movesFrom([mv("gym", "2026-12-24", "2026-12-23")]));
    const w = weekWarnings(p, d("2026-12-21"));
    expect(w.some((x) => x.includes("seguidos"))).toBe(true);
    const q = withMoves(DEFAULT_PLAN, movesFrom([mv("gym", "2026-12-24", "2026-12-25")]));
    expect(weekWarnings(q, d("2026-12-21")).some((x) => x.includes("tirada larga"))).toBe(true);
  });
});
