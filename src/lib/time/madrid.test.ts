import { describe, expect, it } from "vitest";
import { addDays, asDayKey, diffDays, isoWeekday, madridDay, madridTime, msUntilDayChange } from "./madrid";

describe("día de Madrid", () => {
  it("el día cambia a las 04:00 de Madrid en invierno (UTC+1)", () => {
    expect(madridDay(new Date("2026-12-20T23:30:00Z"))).toBe("2026-12-20"); // 00:30
    expect(madridDay(new Date("2026-12-21T02:59:00Z"))).toBe("2026-12-20"); // 03:59
    expect(madridDay(new Date("2026-12-21T03:00:00Z"))).toBe("2026-12-21"); // 04:00
  });
  it("el día cambia a las 04:00 de Madrid en verano (UTC+2)", () => {
    expect(madridDay(new Date("2027-06-27T01:59:00Z"))).toBe("2027-06-26");
    expect(madridDay(new Date("2027-06-27T02:00:00Z"))).toBe("2027-06-27");
  });
  it("noches del cambio de hora", () => {
    expect(madridDay(new Date("2027-03-28T01:30:00Z"))).toBe("2027-03-27"); // 03:30 (verano)
    expect(madridDay(new Date("2027-03-28T02:00:00Z"))).toBe("2027-03-28"); // 04:00
    expect(madridDay(new Date("2027-10-31T02:30:00Z"))).toBe("2027-10-30"); // 03:30 (invierno)
    expect(madridDay(new Date("2027-10-31T03:00:00Z"))).toBe("2027-10-31"); // 04:00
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
  it("ms hasta el cambio de día", () => {
    const ms = msUntilDayChange(new Date("2026-12-21T02:30:00Z")); // 03:30
    expect(Math.abs(ms - 30 * 60_000)).toBeLessThanOrEqual(60_000);
  });
});
