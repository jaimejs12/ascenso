/**
 * Paneles (gacha): cada 2 semanas sale un banner limitado con un panel. Lo
 * invocas cargando su coste con la XP que ganas en esas 2 semanas (los días
 * fallados restan su penalización). Si no llegas antes de que caduque el
 * banner, ese panel no vuelve. Los conseguidos se pueden usar de foto de perfil.
 *
 * Es puramente cosmético: no da XP, así que no descalibra a los rivales.
 * Coste = fracción de la XP de una temporada perfecta en esa ventana (season-curve).
 */
import { addDays, diffDays, type DayKey } from "@/lib/time/madrid";
import { PERFECT_DAILY_XP } from "./season-curve";
import type { DaySummary } from "./engine";

/** Día 0 de PERFECT_DAILY_XP. */
const CURVE_START = "2026-12-18" as DayKey;
export const PANELS_START = "2026-12-21" as DayKey;
/** Días de margen con los que el panel sale en su variante brillante. */
export const SHINY_DAYS_LEFT = 3;

export type Rarity = "N" | "R" | "SR" | "SSR" | "UR" | "LR";

export const RARITY: Record<Rarity, { stars: number; hue: number; label: string }> = {
  N: { stars: 1, hue: 215, label: "N" },
  R: { stars: 2, hue: 200, label: "R" },
  SR: { stars: 3, hue: 275, label: "SR" },
  SSR: { stars: 4, hue: 44, label: "SSR" },
  UR: { stars: 5, hue: 335, label: "UR" },
  LR: { stars: 6, hue: 50, label: "LR" },
};

export interface PanelDef {
  id: string;
  /** Número de archivo en /public/panels (01…14). */
  n: number;
  name: string;
  epithet: string;
  rarity: Rarity;
  /** Fracción de la XP perfecta de la ventana. */
  power: number;
  days: number;
  lore: string;
}

/** 13 banners de 2 semanas (semanas 1-26 del plan) + el final (semana 27, la de los tests). */
export const PANELS: readonly PanelDef[] = [
  { id: "herido", n: 1, name: "El Herido", epithet: "Sobrevivió a duras penas", rarity: "N", power: 0.55, days: 14, lore: "Perdió su primera pelea. Volvió al día siguiente." },
  { id: "novato", n: 2, name: "El Novato", epithet: "Espada de madera", rarity: "N", power: 0.6, days: 14, lore: "Todavía no sabe pelear. Pero no se va." },
  { id: "errante", n: 3, name: "La Errante", epithet: "Viajera sin nombre", rarity: "N", power: 0.63, days: 14, lore: "Nadie sabe de dónde viene. Solo que no para." },
  { id: "mercenaria", n: 4, name: "La Mercenaria", epithet: "Cobra por adelantado", rarity: "R", power: 0.66, days: 14, lore: "La cicatriz de la nariz fue su último error." },
  { id: "cazador", n: 5, name: "El Cazador de Ruinas", epithet: "Ballesta y paciencia", rarity: "R", power: 0.68, days: 14, lore: "Entra en las mazmorras que otros abandonan." },
  { id: "guardian", n: 6, name: "El Guardián", epithet: "La puerta no se cruza", rarity: "R", power: 0.7, days: 14, lore: "Lleva años en el mismo sitio. No se ha movido ni un paso atrás." },
  { id: "carmesi", n: 7, name: "Hoja Carmesí", epithet: "Un solo corte", rarity: "SR", power: 0.72, days: 14, lore: "La cicatriz del ojo es la única vez que alguien la tocó." },
  { id: "ceniza", n: 8, name: "La Bruja de Ceniza", epithet: "Sonríe antes de quemar", rarity: "SR", power: 0.74, days: 14, lore: "Lo que toca se vuelve ceniza. Lo que mira, también." },
  { id: "lobo", n: 9, name: "El Lobo de Hierro", epithet: "Caza bajo la luna", rarity: "SR", power: 0.76, days: 14, lore: "Lleva la piel del lobo que lo crio." },
  { id: "eclipse", n: 10, name: "El Caballero del Eclipse", epithet: "Ojos de sol y sangre", rarity: "SSR", power: 0.78, days: 14, lore: "Juró servir a la luz. Luego vio el eclipse." },
  { id: "escarcha", n: 11, name: "La Reina de Escarcha", epithet: "Corona de hielo", rarity: "SSR", power: 0.8, days: 14, lore: "Su reino no conoce el verano. Ni la piedad." },
  { id: "guerra", n: 12, name: "El Señor de la Guerra", epithet: "Ojos de fuego", rarity: "SSR", power: 0.8, days: 14, lore: "Cada cicatriz es un ejército que ya no existe." },
  { id: "abismo", n: 13, name: "El Heraldo del Abismo", epithet: "La grieta que mira", rarity: "UR", power: 0.82, days: 14, lore: "Anuncia lo que viene. Lo que viene eres tú." },
  { id: "monarca", n: 14, name: "El Monarca", epithet: "Panel final", rarity: "LR", power: 0.8, days: 7, lore: "Lleva toda la temporada mirándote desde el trono." },
];

export const panelImg = (d: PanelDef, face = false) => `/panels/${String(d.n).padStart(2, "0")}${face ? "-face" : ""}.webp`;

export interface PanelWindow {
  def: PanelDef;
  index: number;
  start: DayKey;
  end: DayKey;
  cost: number;
}

export const PANEL_WINDOWS: readonly PanelWindow[] = (() => {
  let start = PANELS_START;
  return PANELS.map((def, index) => {
    const end = addDays(start, def.days - 1);
    let perfect = 0;
    for (let d = 0; d < def.days; d++) {
      const i = diffDays(CURVE_START, addDays(start, d));
      perfect += PERFECT_DAILY_XP[Math.min(PERFECT_DAILY_XP.length - 1, Math.max(0, i))];
    }
    const w = { def, index, start, end, cost: Math.round((perfect * def.power) / 50) * 50 };
    start = addDays(end, 1);
    return w;
  });
})();

export type PanelStatus = "upcoming" | "active" | "won" | "expired";

export interface PanelState extends PanelWindow {
  status: PanelStatus;
  /** XP cargada (hasta el coste). */
  charge: number;
  /** Día en que se invocó. */
  wonOn: DayKey | null;
  shiny: boolean;
  daysLeft: number;
  /** XP diaria que hace falta desde hoy (activo). */
  needPerDay: number;
  /** XP diaria media hasta ahora en la ventana (activo). */
  pacePerDay: number;
}

/** Estado de todos los paneles a partir de los días calculados por el motor. */
export function panelStates(days: readonly DaySummary[], today: DayKey): PanelState[] {
  const byDay = new Map(days.map((d) => [d.day, d]));
  return PANEL_WINDOWS.map((w) => {
    let charge = 0;
    let wonOn: DayKey | null = null;
    let elapsed = 0;
    for (let d = w.start; d <= w.end && d <= today; d = addDays(d, 1)) {
      const s = byDay.get(d);
      if (s) charge = Math.max(0, charge + s.gainedXp - s.penaltyXp);
      if (d < today) elapsed++;
      if (!wonOn && charge >= w.cost) wonOn = d;
    }
    const status: PanelStatus = wonOn ? "won" : today < w.start ? "upcoming" : today > w.end ? "expired" : "active";
    const daysLeft = Math.max(0, diffDays(today, w.end) + 1);
    const remaining = Math.max(0, w.cost - charge);
    return {
      ...w,
      status,
      charge: Math.min(charge, w.cost),
      wonOn,
      shiny: !!wonOn && diffDays(wonOn, w.end) >= SHINY_DAYS_LEFT,
      daysLeft,
      needPerDay: daysLeft > 0 ? Math.ceil(remaining / daysLeft) : remaining,
      pacePerDay: elapsed > 0 ? Math.round(charge / Math.max(1, elapsed)) : 0,
    };
  });
}

/** El banner de hoy: el activo, o el próximo si estamos antes de la temporada. */
export const currentPanel = (states: readonly PanelState[], today: DayKey) =>
  states.find((s) => s.start <= today && today <= s.end) ?? states.find((s) => s.status === "upcoming") ?? null;

export const AVATAR_KEY = "__avatar";
