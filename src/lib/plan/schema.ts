import { z } from "zod";

const range = z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()]);

export const exerciseSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  sets: z.number().int().positive(),
  reps: range,
  repsByBlock: z.record(z.string(), range).optional(),
  perSide: z.boolean(),
  rir: z.string(),
  restSec: range,
  star: z.boolean(),
  kind: z.enum(["basico", "compuesto", "aislamiento"]),
  supersetNote: z.string().optional(),
  note: z.string().optional(),
});

export const sessionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  weekday: z.number().int().min(1).max(7),
  durationMin: z.number().int().positive(),
  exercises: z.array(exerciseSchema).min(1),
});

export const runSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  week: z.number().int().positive(),
  type: z.enum(["suave", "calidad", "larga", "test"]),
  desc: z.string(),
  test: z.enum(["5k", "10k"]).optional(),
});

export const planSchema = z.object({
  version: z.number().int(),
  startDate: z.string(),
  endDate: z.string(),
  blocks: z.array(
    z.object({
      id: z.number().int(),
      name: z.string(),
      weeks: z.array(z.number().int()),
      repsBasicos: range,
      note: z.string(),
    }),
  ),
  weeks: z.array(
    z.object({
      n: z.number().int().positive(),
      start: z.string(),
      block: z.number().int(),
      blockWeek: z.number().int().nullable(),
      deload: z.boolean(),
      gymNote: z.string(),
    }),
  ),
  sessions: z.array(sessionSchema),
  schedule: z.record(
    z.string(),
    z.object({ gym: z.string().optional(), run: z.boolean().optional(), rest: z.boolean().optional() }),
  ),
  runs: z.array(runSchema),
  /**
   * Cambios de día hechos por el usuario (no vienen del plan guardado: los
   * calcula la app a partir de los hechos "__move"). null = ese día no tiene.
   */
  moved: z
    .record(z.string(), z.object({ gym: z.string().nullable().optional(), run: runSchema.nullable().optional() }))
    .optional(),
  rules: z.object({
    starExtraSetFromBlock: z.number().int(),
    block0SetDelta: z.number().int(),
    deloadSetFactor: z.number(),
    deloadLoadFactor: z.number(),
    progression: z.object({ lowerBodyBarbellKg: z.number(), upperBodyBarbellKg: z.number() }),
  }),
});

export type Plan = z.infer<typeof planSchema>;
export type PlanSession = z.infer<typeof sessionSchema>;
export type PlanExercise = z.infer<typeof exerciseSchema>;
export type PlanRun = z.infer<typeof runSchema>;
export type PlanWeek = Plan["weeks"][number];
