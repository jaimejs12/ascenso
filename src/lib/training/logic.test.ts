import { describe, expect, it } from "vitest";
import { DEFAULT_PLAN } from "@/lib/plan";
import { asDayKey } from "@/lib/time/madrid";
import {
  detectRecords,
  e1rm,
  exerciseHistory,
  exerciseTarget,
  formatDuration,
  lastSession,
  loadIncrement,
  paceSecPerKm,
  parseDuration,
  prefillSets,
  suggestLoad,
  type ExerciseTarget,
} from "./logic";
import type { SetLog } from "./types";

const D = asDayKey;
let n = 0;
function set(day: string, idx: number, weightKg: number | null, reps: number | null, ex = "press"): SetLog {
  n += 1;
  return {
    id: `s${n}`,
    day: D(day),
    sessionId: "torso-a",
    exerciseId: ex,
    exerciseName: ex,
    setIndex: idx,
    weightKg,
    reps,
    rir: null,
    deleted: false,
    updatedAt: "2027-01-01T00:00:00.000Z",
  };
}
const T: ExerciseTarget = { sets: 3, reps: [8, 10], rir: "RIR 2", restSec: 120, deload: false };

describe("objetivo y salto de carga", () => {
  const plan = DEFAULT_PLAN;
  const torso = plan.sessions.find((s) => s.id === "torso-a")!;
  const pierna = plan.sessions.find((s) => s.id === "pierna-a")!;
  it("press banca en bloque 3 usa su rango específico", () => {
    const week = plan.weeks.find((w) => w.block === 3 && !w.deload)!;
    const t = exerciseTarget(plan, week, torso.exercises[0]);
    expect(t.reps).toEqual([5, 7]);
  });
  it("descarga: RIR 4 y menos series", () => {
    const week = plan.weeks.find((w) => w.deload)!;
    const normal = plan.weeks.find((w) => w.block === week.block && !w.deload)!;
    const ex = torso.exercises[0];
    expect(exerciseTarget(plan, week, ex).sets).toBeLessThan(exerciseTarget(plan, normal, ex).sets);
    expect(exerciseTarget(plan, week, ex).rir).toBe("RIR 4");
  });
  it("pierna con barra sube 5 kg, torso 2,5 kg", () => {
    expect(loadIncrement(plan, pierna, pierna.exercises[0])).toBe(5);
    expect(loadIncrement(plan, torso, torso.exercises[0])).toBe(2.5);
  });
});

describe("última sesión", () => {
  it("toma el día anterior más reciente e ignora borradas y vacías", () => {
    const logs = [
      set("2027-01-04", 1, 60, 8),
      set("2027-01-11", 2, 62.5, 7),
      set("2027-01-11", 1, 62.5, 8),
      { ...set("2027-01-11", 3, 62.5, 9), deleted: true },
      set("2027-01-18", 1, 65, 8),
    ];
    const last = lastSession(logs, "press", D("2027-01-18"));
    expect(last.map((s) => [s.setIndex, s.weightKg])).toEqual([
      [1, 62.5],
      [2, 62.5],
    ]);
  });
});

describe("doble progresión", () => {
  it("primera vez: sin peso sugerido", () => {
    expect(suggestLoad(T, [], 2.5)).toMatchObject({ kind: "first", weightKg: null });
  });
  it("tope en todas las series: sube carga", () => {
    const last = [set("2027-01-04", 1, 60, 10), set("2027-01-04", 2, 60, 10), set("2027-01-04", 3, 60, 11)];
    expect(suggestLoad(T, last, 2.5)).toMatchObject({ kind: "up", weightKg: 62.5 });
  });
  it("dentro del rango: mantiene", () => {
    const last = [set("2027-01-04", 1, 60, 10), set("2027-01-04", 2, 60, 9), set("2027-01-04", 3, 60, 8)];
    expect(suggestLoad(T, last, 2.5)).toMatchObject({ kind: "same", weightKg: 60 });
  });
  it("por debajo del mínimo en todas: baja un 10 %", () => {
    const last = [set("2027-01-04", 1, 60, 6), set("2027-01-04", 2, 60, 5)];
    expect(suggestLoad(T, last, 2.5)).toMatchObject({ kind: "down", weightKg: 54 });
  });
  it("descarga: −10 % aunque tocara subir", () => {
    const last = [set("2027-01-04", 1, 60, 10), set("2027-01-04", 2, 60, 10)];
    expect(suggestLoad({ ...T, deload: true }, last, 2.5)).toMatchObject({ kind: "deload", weightKg: 54 });
  });
  it("peso corporal: sugiere lastre", () => {
    const last = [set("2027-01-04", 1, 0, 10), set("2027-01-04", 2, 0, 10)];
    const s = suggestLoad(T, last, 2.5);
    expect(s.kind).toBe("up");
    expect(s.text).toContain("lastre");
  });
});

describe("prellenado", () => {
  it("al subir carga empieza en el mínimo del rango", () => {
    const last = [set("2027-01-04", 1, 60, 10), set("2027-01-04", 2, 60, 10), set("2027-01-04", 3, 60, 10)];
    const s = suggestLoad(T, last, 2.5);
    expect(prefillSets(T, last, s)).toEqual([
      { weightKg: 62.5, reps: 8 },
      { weightKg: 62.5, reps: 8 },
      { weightKg: 62.5, reps: 8 },
    ]);
  });
  it("manteniendo, repite las reps de cada serie", () => {
    const last = [set("2027-01-04", 1, 60, 10), set("2027-01-04", 2, 60, 9)];
    const s = suggestLoad(T, last, 2.5);
    expect(prefillSets(T, last, s).map((d) => d.reps)).toEqual([10, 9, 9]);
  });
});

describe("récords", () => {
  it("1RM estimado (Epley) solo hasta 12 reps", () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(60, 10)).toBeCloseTo(80);
    expect(e1rm(20, 15)).toBeNull();
  });
  it("la primera serie de un ejercicio no es récord", () => {
    const s = set("2027-01-04", 1, 60, 8, "nuevo");
    expect(detectRecords([s], s)).toEqual([]);
  });
  it("detecta peso y 1RM", () => {
    const prev = [set("2027-01-04", 1, 60, 8)];
    const s = set("2027-01-11", 1, 62.5, 8);
    expect(detectRecords([...prev, s], s).map((h) => h.kind)).toEqual(["weight", "e1rm"]);
  });
  it("más reps con el mismo peso", () => {
    const prev = [set("2027-01-04", 1, 60, 8), set("2027-01-04", 2, 60, 12)];
    const s = set("2027-01-11", 1, 60, 13);
    expect(detectRecords([...prev, s], s).map((h) => h.kind)).toEqual(["reps"]);
  });
  it("igualar no es récord", () => {
    const prev = [set("2027-01-04", 1, 60, 8)];
    const s = set("2027-01-11", 1, 60, 8);
    expect(detectRecords([...prev, s], s)).toEqual([]);
  });
  it("historial: un punto por día con la mejor serie", () => {
    const logs = [set("2027-01-11", 1, 62.5, 8), set("2027-01-04", 1, 60, 8), set("2027-01-04", 2, 60, 10)];
    const h = exerciseHistory(logs, "press");
    expect(h.map((p) => [p.day, p.topWeight, p.sets])).toEqual([
      ["2027-01-04", 60, 2],
      ["2027-01-11", 62.5, 1],
    ]);
    expect(h[0].bestE1rm).toBeCloseTo(80);
  });
});

describe("carreras", () => {
  it("lee duraciones", () => {
    expect(parseDuration("25:30")).toBe(1530);
    expect(parseDuration("1:05:00")).toBe(3900);
    expect(parseDuration("45")).toBe(2700);
    expect(parseDuration("25:75")).toBeNull();
    expect(parseDuration("abc")).toBeNull();
  });
  it("ritmo y formato", () => {
    expect(paceSecPerKm(5, 1500)).toBe(300);
    expect(paceSecPerKm(0, 1500)).toBeNull();
    expect(formatDuration(3900)).toBe("1:05:00");
    expect(formatDuration(330)).toBe("5:30");
  });
});

describe("historial de récords", () => {
  it("cuenta un récord por serie que mejora lo anterior", async () => {
    const { recordDays } = await import("./logic");
    const logs = [
      set("2027-01-04", 1, 60, 8, "x"),
      set("2027-01-11", 1, 62.5, 8, "x"),
      set("2027-01-11", 2, 62.5, 8, "x"),
      set("2027-01-18", 1, 62.5, 9, "x"),
    ];
    expect(recordDays(logs)).toEqual(["2027-01-11", "2027-01-18"]);
  });
});
