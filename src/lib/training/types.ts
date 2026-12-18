import type { DayKey } from "@/lib/time/madrid";

/** Una serie registrada. id lo genera el móvil (uuid) para poder guardar offline. */
export interface SetLog {
  id: string;
  day: DayKey;
  sessionId: string | null;
  exerciseId: string | null;
  exerciseName: string;
  setIndex: number;
  weightKg: number | null;
  reps: number | null;
  rir: number | null;
  deleted: boolean;
  updatedAt: string;
}

export type RunType = "suave" | "calidad" | "larga" | "test" | "otra";

export interface RunLog {
  id: string;
  day: DayKey;
  type: RunType;
  planned: string | null;
  distanceKm: number | null;
  durationS: number | null;
  rpe: number | null;
  notes: string | null;
  deleted: boolean;
  updatedAt: string;
}
