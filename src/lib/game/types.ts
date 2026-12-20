import type { DayKey } from "@/lib/time/madrid";
import type { StatKey } from "./config";

export type HabitInput = "check" | "count" | "sleep";

/** Misión fija configurable por el usuario (tabla `habits`). */
export interface Habit {
  id: string;
  title: string;
  subtitle: string;
  xp: number;
  stats: StatKey[];
  input: HabitInput;
  /** count: cantidad objetivo · sleep: no se usa. */
  target: number | null;
  /** sleep: hora objetivo "HH:MM" y margen en minutos. */
  bedtime: string | null;
  toleranceMin: number | null;
  /** Primer día en que la misión existe (las altas no penalizan días pasados). */
  activeFrom: string;
  /** Último día en que existe; null = activa. */
  activeUntil: string | null;
  sort: number;
}

export function habitActiveOn(h: Habit, day: string): boolean {
  return h.activeFrom <= day && (h.activeUntil === null || day <= h.activeUntil);
}

export type MissionKind = "gym" | "run" | "recovery" | "habit";

export interface Mission {
  /** Clave estable dentro del día: "gym", "run", "recovery" o "habit:<id>". */
  key: string;
  kind: MissionKind;
  title: string;
  subtitle: string;
  xp: number;
  stats: StatKey[];
  /** Cuenta para el porcentaje del día y la racha. */
  required: boolean;
  /** Se completa sola (descanso y descargas). */
  auto: boolean;
  /** Es la misión principal del día (entreno o recuperación). */
  main: boolean;
  habit?: Habit;
  isTest?: boolean;
}

export interface CompletionValue {
  count?: number;
  /** Hora a la que te acostaste anoche, "HH:MM" (Madrid). */
  bedtime?: string;
  hoursSlept?: number;
  /** Panel elegido como foto de perfil (clave "__avatar"); null = ninguno. */
  avatar?: string | null;
  /** Revisión corporal mensual (clave "__body"). */
  body?: Partial<Record<"weight" | "fat" | "muscle" | "arm" | "armFlexed" | "chest" | "waist" | "hip" | "thigh" | "neck", number>>;
}

/** Hecho guardado (tabla `completions`). Claves especiales: "__checkin" y "__freeze". */
export interface Completion {
  day: DayKey;
  key: string;
  done: boolean;
  value: CompletionValue | null;
  updatedAt: string;
}

export const CHECKIN_KEY = "__checkin";
export const FREEZE_KEY = "__freeze";
/** Empieza una prueba de ascenso ese día (al siguiente rango). */
export const TRIAL_KEY = "__trial";
/** Activa el Día de caza ese día (habilidad de rango C). */
export const HUNT_KEY = "__hunt";
