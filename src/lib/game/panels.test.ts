import { describe, expect, it } from "vitest";
import { addDays, asDayKey, type DayKey } from "@/lib/time/madrid";
import type { DaySummary } from "./engine";
import { currentPanel, PANEL_WINDOWS, panelStates } from "./panels";

const day = (d: DayKey, gained: number, penalty = 0) => ({ day: d, gainedXp: gained, penaltyXp: penalty }) as DaySummary;
const w0 = PANEL_WINDOWS[0];
const fill = (perDay: number, n: number, from = w0.start) => Array.from({ length: n }, (_, i) => day(addDays(from, i), perDay));

describe("paneles", () => {
  it("14 ventanas seguidas: 13 de 2 semanas desde el 21 dic y el jefe final en la semana de tests", () => {
    expect(PANEL_WINDOWS).toHaveLength(14);
    expect(w0.start).toBe("2026-12-21");
    PANEL_WINDOWS.slice(1).forEach((w, i) => expect(w.start).toBe(addDays(PANEL_WINDOWS[i].end, 1)));
    expect(PANEL_WINDOWS.at(-1)!.end).toBe("2027-06-27");
    // La vida sigue a la XP posible de la ventana: el último de 2 semanas es mucho más duro que el primero.
    expect(PANEL_WINDOWS[12].cost).toBeGreaterThan(PANEL_WINDOWS[0].cost * 2);
  });

  it("antes de empezar: el primero se acerca", () => {
    const s = panelStates([], asDayKey("2026-12-19"));
    expect(s[0].status).toBe("upcoming");
    expect(currentPanel(s, asDayKey("2026-12-19"))?.def.id).toBe(w0.def.id);
  });

  it("cae cuando el daño acumulado llega a su vida; brillante si sobra margen", () => {
    const per = Math.ceil(w0.cost / 8);
    const s = panelStates(fill(per, 14), addDays(w0.end, 1))[0];
    expect(s.status).toBe("won");
    expect(s.wonOn).toBe(addDays(w0.start, 7));
    expect(s.shiny).toBe(true);
    const slow = panelStates(fill(Math.ceil(w0.cost / 14), 14), addDays(w0.end, 1))[0];
    expect(slow.status).toBe("won");
    expect(slow.shiny).toBe(false);
  });

  it("huye si no le llega el daño; los días fallados le curan", () => {
    const days = [...fill(Math.floor(w0.cost / 14), 13), day(addDays(w0.start, 13), 0, 200)];
    const s = panelStates(days, addDays(w0.end, 1))[0];
    expect(s.status).toBe("expired");
    expect(s.charge).toBeLessThan(w0.cost);
  });

  it("en combate: ritmo y lo que hace falta al día", () => {
    const s = panelStates(fill(100, 4), addDays(w0.start, 4))[0];
    expect(s.status).toBe("active");
    expect(s.pacePerDay).toBe(100);
    expect(s.daysLeft).toBe(10);
    expect(s.needPerDay).toBe(Math.ceil((w0.cost - 400) / 10));
  });
});
