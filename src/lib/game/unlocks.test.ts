import { describe, expect, it } from "vitest";
import { activeTheme, activeTitle, computeTieredBadges, THEMES, TITLES, unlocksAt, type BadgeMetrics } from "./unlocks";

describe("desbloqueos", () => {
  it("títulos y temas ordenados y el primero siempre disponible", () => {
    expect(TITLES[0].minLevel).toBe(1);
    expect(THEMES[0].minLevel).toBe(1);
    for (const list of [TITLES, THEMES]) {
      for (let i = 1; i < list.length; i++) expect(list[i].minLevel).toBeGreaterThan(list[i - 1].minLevel);
    }
  });
  it("si el elegido aún no está desbloqueado, se usa el por defecto", () => {
    expect(activeTitle("elite", 39).id).toBe("inquebrantable");
    expect(activeTitle(null, 3).id).toBe("despertado");
    expect(activeTitle("elite", 40).id).toBe("elite");
    expect(activeTheme("escarcha", 10, "D").id).toBe("arco");
    expect(activeTheme("escarcha", 16, "C").id).toBe("escarcha");
    expect(activeTheme(null, 10, "E").id).toBe("arco");
    // En rango E los temas están sellados aunque tengas nivel.
    expect(activeTheme("brasa", 9, "E").id).toBe("arco");
    expect(activeTheme("brasa", 9, "D").id).toBe("brasa");
  });
  it("Monarca exige nivel 50 y rango S", () => {
    expect(activeTheme("monarca", 52, "A").id).toBe("arco");
    expect(activeTheme("monarca", 52, "S").id).toBe("monarca");
  });
  it("avisa de lo que se desbloquea en cada nivel", () => {
    expect(unlocksAt(8)).toEqual(["título «Aprendiz de hierro»", "tema Brasa"]);
    expect(unlocksAt(2)).toEqual([]);
  });
});

describe("insignias por niveles", () => {
  const zero: BadgeMetrics = {
    bestStreak: 0, perfectDays: 0, records: 0, volumeKg: 0, km: 0, pages: 0, pushups: 0,
    waterDays: 0, sleepDays: 0, tests5k: 0, best5kS: null, best10kS: null,
  };
  const by = (m: BadgeMetrics) => Object.fromEntries(computeTieredBadges(m).map((b) => [b.id, b]));

  it("sin nada: ningún nivel y el siguiente es Bronce", () => {
    const b = by(zero);
    expect(b.racha.tier).toBe(0);
    expect(b.racha.next).toMatchObject({ target: 14, current: 0 });
  });
  it("niveles por umbral y Maestro sin siguiente", () => {
    const b = by({ ...zero, bestStreak: 35, volumeKg: 520_000 });
    expect(b.racha.tier).toBe(2);
    expect(b.racha.next?.target).toBe(60);
    expect(b.volumen.tier).toBe(4);
    expect(b.volumen.next).toBeNull();
  });
  it("tests de carrera: por marcas y en orden", () => {
    expect(by({ ...zero, tests5k: 1, best5kS: 26 * 60 }).tests.tier).toBe(2);
    // Sin el 5 km no cuenta el 10 km aunque sea rápido.
    expect(by({ ...zero, best10kS: 49 * 60 }).tests.tier).toBe(0);
  });
});
