import raw from "./plan.json";
import { planSchema, type Plan } from "./schema";

/** Plan por defecto, generado con `python scripts/build_plan.py`. */
export const DEFAULT_PLAN: Plan = planSchema.parse(raw);

export function parsePlan(value: unknown): Plan {
  return planSchema.parse(value);
}

export * from "./schema";
export * from "./calendar";
