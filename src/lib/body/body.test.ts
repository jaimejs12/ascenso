import { describe, expect, it } from "vitest";
import type { Completion } from "@/lib/game/types";
import { completionFromRow } from "@/lib/store/mappers";
import { asDayKey } from "@/lib/time/madrid";
import { BODY_KEY, bodyAdvice, bodyEntries, monthlySeries, reviewDue, type BodyValues } from "./body";

const entry = (day: string, body: BodyValues, done = true): Completion => ({
  day: asDayKey(day),
  key: BODY_KEY,
  done,
  value: done ? { body } : null,
  updatedAt: `${day}T09:00:00Z`,
});

describe("revisión corporal", () => {
  it("incluye las medidas del Excel y las del usuario, ordenadas; borrar quita la entrada", () => {
    const e = bodyEntries([entry("2027-01-03", { weight: 64.4 })]);
    expect(e.map((x) => x.day)).toEqual(["2026-08-02", "2026-09-02", "2026-12-02", "2027-01-03"]);
    expect(bodyEntries([entry("2027-01-03", {}, false)]).length).toBe(3);
  });

  it("una medida por mes (la última)", () => {
    const e = bodyEntries([entry("2027-01-03", { weight: 64 }), entry("2027-01-20", { weight: 64.6 })]);
    const s = monthlySeries(e, "weight");
    expect(s.at(-1)).toMatchObject({ month: "2027-01", value: 64.6 });
  });

  it("la revisión aparece el día que toca y desaparece al hacerla", () => {
    expect(reviewDue(asDayKey("2027-02-06"), bodyEntries([]))).toBeNull();
    expect(reviewDue(asDayKey("2027-02-07"), bodyEntries([]))).toBe("2027-02-07");
    expect(reviewDue(asDayKey("2027-02-12"), bodyEntries([]))).toBe("2027-02-07");
    expect(reviewDue(asDayKey("2027-02-14"), bodyEntries([]))).toBeNull();
    expect(reviewDue(asDayKey("2027-02-08"), bodyEntries([entry("2027-02-07", { weight: 66 })]))).toBeNull();
  });

  it("consejo: poco peso → más kcal; en rango → mantener; cintura sin músculo → menos kcal; cintura > 76 → alarma", () => {
    const base = entry("2027-01-03", { weight: 64, waist: 72, arm: 30, chest: 88, thigh: 53.5 });
    expect(bodyAdvice(bodyEntries([base, entry("2027-02-07", { weight: 64.3 })]))[0].title).toContain("por debajo");
    expect(bodyAdvice(bodyEntries([base, entry("2027-02-07", { weight: 65.4, waist: 72.5, arm: 30.6 })]))[0].tone).toBe("ok");
    expect(
      bodyAdvice(bodyEntries([base, entry("2027-02-07", { weight: 65.6, waist: 74, arm: 30, chest: 88, thigh: 53.5 })]))[0].title,
    ).toContain("Cintura");
    expect(bodyAdvice(bodyEntries([entry("2027-02-07", { waist: 77 })]))[0].tone).toBe("bad");
  });

  it("el valor { body } sobrevive a la lectura de Supabase", () => {
    const c = completionFromRow({ day: "2027-01-03", key: BODY_KEY, done: true, value: { body: { weight: 64.4, waist: 72 } }, updated_at: "2027-01-03T09:00:00Z" });
    expect(c.value?.body).toEqual({ weight: 64.4, waist: 72 });
  });
});

describe("aviso de revisión", () => {
  it("solo la noche antes de un día de revisión", async () => {
    const { buildBodyReminder } = await import("@/lib/push/reminder");
    expect(buildBodyReminder(asDayKey("2027-02-06"))?.tag).toBe("body-2027-02-07");
    expect(buildBodyReminder(asDayKey("2027-02-07"))).toBeNull();
  });
});
