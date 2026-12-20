import { z } from "zod";
import { STAT_KEYS } from "@/lib/game/config";
import type { Completion, Habit } from "@/lib/game/types";
import { asDayKey } from "@/lib/time/madrid";

export const completionValueSchema = z
  .object({
    count: z.number().int().nonnegative().optional(),
    bedtime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
    hoursSlept: z.number().min(0).max(24).optional(),
    avatar: z.string().max(40).nullable().optional(),
    body: z
      .object({
        weight: z.number().min(20).max(300).optional(),
        fat: z.number().min(1).max(70).optional(),
        muscle: z.number().min(5).max(150).optional(),
        arm: z.number().min(10).max(80).optional(),
        armFlexed: z.number().min(10).max(80).optional(),
        chest: z.number().min(40).max(200).optional(),
        waist: z.number().min(40).max(200).optional(),
        hip: z.number().min(40).max(200).optional(),
        thigh: z.number().min(20).max(120).optional(),
        neck: z.number().min(20).max(80).optional(),
      })
      .optional(),
  })
  .nullable();

const completionRow = z.object({
  day: z.string(),
  key: z.string(),
  done: z.boolean(),
  value: completionValueSchema,
  updated_at: z.string(),
});

export function completionFromRow(row: unknown): Completion {
  const r = completionRow.parse(row);
  return {
    day: asDayKey(r.day),
    key: r.key,
    done: r.done,
    value: r.value,
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

export function completionToRow(c: Completion, userId: string) {
  return { user_id: userId, day: c.day, key: c.key, done: c.done, value: c.value, updated_at: c.updatedAt };
}

const habitRow = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string(),
  xp: z.number().int(),
  stats: z.array(z.enum(STAT_KEYS)),
  input: z.enum(["check", "count", "sleep"]),
  target: z.number().int().nullable(),
  bedtime: z.string().nullable(),
  tolerance_min: z.number().int().nullable(),
  active_from: z.string(),
  active_until: z.string().nullable(),
  sort: z.number().int(),
});

export function habitFromRow(row: unknown): Habit {
  const r = habitRow.parse(row);
  return {
    id: r.id,
    title: r.title,
    subtitle: r.subtitle,
    xp: r.xp,
    stats: r.stats,
    input: r.input,
    target: r.target,
    bedtime: r.bedtime,
    toleranceMin: r.tolerance_min,
    activeFrom: r.active_from,
    activeUntil: r.active_until,
    sort: r.sort,
  };
}

export function habitToRow(h: Habit, userId: string) {
  return {
    user_id: userId,
    id: h.id,
    title: h.title,
    subtitle: h.subtitle,
    xp: h.xp,
    stats: h.stats,
    input: h.input,
    target: h.target,
    bedtime: h.bedtime,
    tolerance_min: h.toleranceMin,
    active_from: h.activeFrom,
    active_until: h.activeUntil,
    sort: h.sort,
    updated_at: new Date().toISOString(),
  };
}
