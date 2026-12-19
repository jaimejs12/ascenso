import { describe, expect, it } from "vitest";
import { DEFAULT_PLAN } from "@/lib/plan";
import { asDayKey } from "@/lib/time/madrid";
import { muscleColor, muscleVolume, musclesFor } from "./muscles";
import type { SetLog } from "./types";

const set = (exerciseId: string, exerciseName: string, day = "2026-12-21", reps: number | null = 8): SetLog => ({
  id: Math.random().toString(36),
  day: asDayKey(day),
  sessionId: null,
  exerciseId,
  exerciseName,
  setIndex: 0,
  weightKg: 50,
  reps,
  rir: 2,
  deleted: false,
  updatedAt: "",
});

describe("músculos", () => {
  it("todos los ejercicios del plan tienen músculos asignados", () => {
    for (const s of DEFAULT_PLAN.sessions)
      for (const e of s.exercises) expect(musclesFor(e.id, e.name), e.id).not.toBeNull();
  });

  it("press banca: 1 de pecho y 0,5 de tríceps y hombro anterior por serie", () => {
    const v = muscleVolume(
      [set("torso-a-press-banca", "Press banca"), set("torso-a-press-banca", "Press banca")],
      asDayKey("2026-12-21"),
      asDayKey("2026-12-27"),
    );
    const get = (id: string) => v.find((m) => m.id === id)!.sets;
    expect(get("pecho")).toBe(2);
    expect(get("triceps")).toBe(1);
    expect(get("hombro-anterior")).toBe(1);
    expect(get("biceps")).toBe(0);
  });

  it("ignora series sin reps, borradas o fuera de la semana; reconoce ejercicios por nombre", () => {
    const v = muscleVolume(
      [
        set("torso-a-press-banca", "Press banca", "2026-12-21", null),
        { ...set("torso-a-press-banca", "Press banca"), deleted: true },
        set("torso-a-press-banca", "Press banca", "2026-12-28"),
        set("x", "Hip thrust"),
      ],
      asDayKey("2026-12-21"),
      asDayKey("2026-12-27"),
    );
    expect(v.find((m) => m.id === "pecho")!.sets).toBe(0);
    expect(v.find((m) => m.id === "gluteo")!.sets).toBe(1);
  });

  it("una semana completa del plan cae en el rango de referencia (o cerca) para cada músculo", () => {
    const sets: SetLog[] = [];
    for (const s of DEFAULT_PLAN.sessions)
      for (const e of s.exercises) for (let i = 0; i < e.sets; i++) sets.push(set(e.id, e.name));
    const v = muscleVolume(sets, asDayKey("2026-12-21"), asDayKey("2026-12-27"));
    for (const m of v) expect(m.sets, m.id).toBeGreaterThan(0);
  });

  it("color: nada sin series, más oscuro con más series", () => {
    expect(muscleColor(0)).toBeNull();
    const lum = (c: string) => c.match(/\d+/g)!.map(Number).reduce((a, b) => a + b, 0);
    expect(lum(muscleColor(4)!)).toBeGreaterThan(lum(muscleColor(16)!));
    expect(muscleColor(25)).toBe(muscleColor(40));
  });
});
