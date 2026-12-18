import { describe, expect, it } from "vitest";
import { powerFor, RANK_POWER } from "./power";

describe("poder", () => {
  it("×3 por rango y escala con las estadísticas", () => {
    expect(RANK_POWER.A / RANK_POWER.E).toBe(81);
    expect(powerFor(25, "E")).toBe(100);
    expect(powerFor(150, "A")).toBe(48600);
    expect(powerFor(150, "A")).toBeGreaterThan(powerFor(150, "B") * 2.9);
  });
});
