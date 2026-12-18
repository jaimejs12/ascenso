import { describe, expect, it } from "vitest";
import { addDays, asDayKey, diffDays, isoWeekday, madridDay, madridTime, msUntilMadridMidnight } from "./madrid";

describe("día de Madrid", () => {
  it("medianoche de Madrid en invierno (UTC+1)", () => {
    expect(madridDay(new Date("2026-12-20T22:59:00Z"))).toBe("2026-12-20");
    expect(madridDay(new Date("2026-12-20T23:00:00Z"))).toBe("2026-12-21");
  });
  it("medianoche de Madrid en verano (UTC+2)", () => {
    expect(madridDay(new Date("2027-06-26T21:59:00Z"))).toBe("2027-06-26");
    expect(madridDay(new Date("2027-06-26T22:00:00Z"))).toBe("2027-06-27");
  });
  it("cambio de hora de marzo no rompe la aritmética", () => {
    const d = asDayKey("2027-03-27");
    expect(addDays(d, 1)).toBe("2027-03-28");
    expect(addDays(d, 2)).toBe("2027-03-29");
    expect(diffDays(d, asDayKey("2027-03-29"))).toBe(2);
  });
  it("día de la semana ISO", () => {
    expect(isoWeekday(asDayKey("2026-12-21"))).toBe(1);
    expect(isoWeekday(asDayKey("2027-06-27"))).toBe(7);
  });
  it("hora local", () => {
    expect(madridTime(new Date("2026-12-20T23:30:00Z"))).toBe("00:30");
  });
  it("ms hasta medianoche", () => {
    const ms = msUntilMadridMidnight(new Date("2026-12-20T22:30:00Z"));
    expect(Math.abs(ms - 30 * 60_000)).toBeLessThanOrEqual(60_000);
  });
});
