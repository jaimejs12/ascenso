/**
 * Revisión corporal mensual (plan: objetivos_6_meses.md §6.1 y nutricion.md §4.8).
 * Una entrada al mes: peso, BIA y perímetros. Se guarda como hecho en
 * `completions` (clave "__body", valor { body }), así viaja con la misma
 * sincronización offline que las misiones. No da XP.
 */
import { addDays, asDayKey, diffDays, type DayKey } from "@/lib/time/madrid";
import type { Completion } from "@/lib/game/types";

export const BODY_KEY = "__body";

export const BODY_FIELDS = [
  { key: "weight", label: "Peso", unit: "kg", how: "Al levantarte, tras orinar, antes de comer. Si te pesas varios días esa semana, pon la media." },
  { key: "fat", label: "% grasa (BIA)", unit: "%", how: "Misma báscula, en ayunas, tras orinar, sin entrenar 12 h antes y con los pies secos. Solo vale como tendencia." },
  { key: "muscle", label: "Masa muscular (BIA)", unit: "kg", how: "La que da la báscula en la misma medición." },
  { key: "arm", label: "Brazo relajado", unit: "cm", how: "Punto medio entre el hombro (acromion) y el codo. Siempre el mismo brazo." },
  { key: "armFlexed", label: "Brazo contraído", unit: "cm", how: "Flexionado a 90°, en el punto más ancho." },
  { key: "chest", label: "Pecho", unit: "cm", how: "A la altura de los pezones, tras soltar el aire, brazos relajados." },
  { key: "waist", label: "Cintura", unit: "cm", how: "A la altura del ombligo, tras soltar el aire, sin meter tripa." },
  { key: "hip", label: "Cadera", unit: "cm", how: "En la parte más ancha de los glúteos." },
  { key: "thigh", label: "Muslo", unit: "cm", how: "15 cm por encima de la rótula, de pie y relajado. Siempre el mismo." },
  { key: "neck", label: "Cuello", unit: "cm", how: "Justo debajo de la nuez." },
] as const;

export type BodyField = (typeof BODY_FIELDS)[number]["key"];
export type BodyValues = Partial<Record<BodyField, number>>;

export interface BodyEntry {
  day: DayKey;
  values: BodyValues;
  /** Viene del Excel (no editable desde la app). */
  imported?: boolean;
}

/** Medidas de la hoja "Medidas" del Excel. */
export const IMPORTED: readonly BodyEntry[] = [
  { day: asDayKey("2026-08-02"), imported: true, values: { weight: 64.1, fat: 14.3, muscle: 31, arm: 30, chest: 89, waist: 73, hip: 84, thigh: 55, neck: 35 } },
  { day: asDayKey("2026-09-02"), imported: true, values: { weight: 63.6, fat: 10.7, muscle: 32, arm: 31, chest: 88, waist: 71, hip: 82, thigh: 54, neck: 35 } },
  { day: asDayKey("2026-12-02"), imported: true, values: { weight: 63, fat: 10.3, muscle: 32, arm: 29.5, chest: 87, waist: 71, hip: 81, thigh: 53, neck: 35 } },
];

/** Días de revisión del plan (primer fin de semana de enero y domingos de las semanas de descarga). */
export const REVIEW_DAYS: readonly DayKey[] = ["2027-01-03", "2027-02-07", "2027-03-14", "2027-04-18", "2027-05-23", "2027-06-27"].map(
  asDayKey,
);

/** Objetivos a final de mes: [realista, exigente]. Mes "2026-12" = punto de partida. */
type Range = readonly [number, number];
export const TARGETS: Record<string, Partial<Record<BodyField, Range>>> = {
  "2026-12": { weight: [63, 63], fat: [10.3, 10.3], muscle: [32, 32], arm: [29.5, 29.5], chest: [87, 87], thigh: [53, 53], waist: [71, 71] },
  "2027-01": { weight: [64.3, 64.8], fat: [10.8, 10.5], muscle: [32.5, 33], arm: [30, 30.5], chest: [88, 89], thigh: [53.5, 54], waist: [72, 72] },
  "2027-02": { weight: [65.2, 66.2], fat: [11.5, 11], muscle: [32.9, 33.7], arm: [30.5, 31.2], chest: [89, 90.5], thigh: [54, 55], waist: [72.5, 72.5] },
  "2027-03": { weight: [66, 67.5], fat: [12, 11], muscle: [33.2, 34.4], arm: [30.8, 31.8], chest: [90, 92], thigh: [54.8, 56], waist: [73, 73] },
  "2027-04": { weight: [66.8, 68.8], fat: [12.5, 11.5], muscle: [33.5, 35], arm: [31.2, 32.4], chest: [91, 93], thigh: [55.2, 56.8], waist: [74, 73.5] },
  "2027-05": { weight: [67.5, 70], fat: [13, 11.5], muscle: [33.8, 35.6], arm: [31.6, 33], chest: [91.5, 94], thigh: [55.6, 57.5], waist: [74.5, 74] },
  "2027-06": { weight: [68, 71], fat: [13.5, 12], muscle: [34, 36], arm: [32, 33.5], chest: [92, 95], thigh: [56, 58], waist: [75, 74] },
};
export const FINAL_MONTH = "2027-06";

const month = (day: string) => day.slice(0, 7);

/** Entradas del usuario (y del Excel), ordenadas por fecha; si coinciden en día, gana la del usuario. */
export function bodyEntries(completions: readonly Completion[]): BodyEntry[] {
  const byDay = new Map<string, BodyEntry>(IMPORTED.map((e) => [e.day, e]));
  for (const c of completions) {
    if (c.key !== BODY_KEY) continue;
    if (!c.done || !c.value?.body) byDay.delete(c.day);
    else byDay.set(c.day, { day: c.day, values: c.value.body });
  }
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
}

export interface MonthPoint {
  month: string;
  day: DayKey;
  value: number;
}

/** Una medida por mes (la última del mes). */
export function monthlySeries(entries: readonly BodyEntry[], field: BodyField): MonthPoint[] {
  const byMonth = new Map<string, MonthPoint>();
  for (const e of entries) {
    const v = e.values[field];
    if (v === undefined) continue;
    byMonth.set(month(e.day), { month: month(e.day), day: e.day, value: v });
  }
  return [...byMonth.values()];
}

export const latest = (entries: readonly BodyEntry[], field: BodyField) => {
  for (let i = entries.length - 1; i >= 0; i--) {
    const v = entries[i].values[field];
    if (v !== undefined) return { day: entries[i].day, value: v };
  }
  return null;
};

/** Revisión pendiente: el día de revisión más reciente (hasta 6 días después) sin entrada desde 10 días antes. */
export function reviewDue(today: DayKey, entries: readonly BodyEntry[]): DayKey | null {
  for (const r of REVIEW_DAYS) {
    const since = diffDays(r, today);
    if (since < 0 || since > 6) continue;
    const done = entries.some((e) => !e.imported && e.day >= addDays(r, -10));
    return done ? null : r;
  }
  return null;
}

export interface Advice {
  tone: "ok" | "warn" | "bad";
  title: string;
  body: string;
}

/**
 * Árbol de decisión del plan (parte corporal), con las dos últimas medidas.
 * Ritmo de peso normalizado a 30 días: objetivo +1,1–1,6 kg/mes.
 */
export function bodyAdvice(entries: readonly BodyEntry[]): Advice[] {
  const withWeight = entries.filter((e) => e.values.weight !== undefined);
  const out: Advice[] = [];
  const waistNow = latest(entries, "waist");
  if (waistNow && waistNow.value > 76) {
    out.push({ tone: "bad", title: "Cintura por encima de 76 cm", body: "Señal de alarma del plan: baja 150–200 kcal al día." });
  }
  if (withWeight.length < 2) return out;
  const a = withWeight[withWeight.length - 2];
  const b = withWeight[withWeight.length - 1];
  const days = Math.max(1, diffDays(a.day, b.day));
  const perMonth = ((b.values.weight! - a.values.weight!) / days) * 30;
  const d = (f: BodyField) =>
    a.values[f] !== undefined && b.values[f] !== undefined ? ((b.values[f]! - a.values[f]!) / days) * 30 : null;
  const waist = d("waist");
  const muscles = [d("arm"), d("chest"), d("thigh")].filter((x): x is number => x !== null);
  const musclesUp = muscles.some((x) => x > 0.2);
  const fmt = (n: number) => `${n > 0 ? "+" : ""}${n.toLocaleString("es-ES", { maximumFractionDigits: 1 })}`;

  if (perMonth < 0.8) {
    out.push({
      tone: "warn",
      title: `Peso ${fmt(perMonth)} kg/mes: por debajo del objetivo`,
      body: "Comes menos de lo necesario. Añade 200–300 kcal al día (un vaso de leche entera, un plátano o una cucharada de aceite) y revisa que haces las 5 comidas.",
    });
  } else if (waist !== null && waist > 1 && !musclesUp) {
    out.push({
      tone: "warn",
      title: `Cintura ${fmt(waist)} cm/mes sin que suban brazo, pecho ni muslo`,
      body: "Superávit algo alto o poco estímulo: baja 150 kcal al día y revisa el RIR (¿llegas de verdad cerca del fallo?).",
    });
  } else if (perMonth > 2 && diffDays(asDayKey("2026-12-21"), b.day) > 35 && waist !== null && waist > 1) {
    out.push({
      tone: "warn",
      title: `Peso ${fmt(perMonth)} kg/mes y la cintura sube`,
      body: "Vas demasiado rápido: baja 150 kcal al día.",
    });
  } else {
    out.push({
      tone: "ok",
      title: `Peso ${fmt(perMonth)} kg/mes: en rango`,
      body: musclesUp ? "Peso en rango y perímetros musculares subiendo: va perfecto, no toques nada." : "Ritmo correcto (objetivo +1,1–1,6 kg/mes). Mantén las calorías.",
    });
  }
  return out;
}

/** Valor objetivo de un mes (o null si el plan no marca ese campo). */
export const targetFor = (m: string, f: BodyField): Range | null => TARGETS[m]?.[f] ?? null;
