import type { Habit } from "./types";

/** Misiones fijas iniciales (editables en Ajustes). */
export const DEFAULT_HABITS: Habit[] = ([
  {
    id: "sueno",
    title: "Dormir a mi hora",
    subtitle: "Anota a qué hora te acostaste anoche y cuánto dormiste",
    xp: 30,
    stats: ["concentracion", "disciplina"],
    input: "sleep",
    target: null,
    bedtime: "00:00",
    toleranceMin: 30,
    activeFrom: "2000-01-01",
    activeUntil: null,
    sort: 10,
  },
  {
    id: "postura",
    title: "Estiramientos de postura",
    subtitle: "10 min de corrección postural",
    xp: 20,
    stats: ["disciplina"],
    input: "check",
    target: null,
    bedtime: null,
    toleranceMin: null,
    activeFrom: "2000-01-01",
    activeUntil: null,
    sort: 20,
  },
  {
    id: "movilidad",
    title: "Movilidad",
    subtitle: "10 min de flexibilidad",
    xp: 20,
    stats: ["disciplina"],
    input: "check",
    target: null,
    bedtime: null,
    toleranceMin: null,
    activeFrom: "2000-01-01",
    activeUntil: null,
    sort: 30,
  },
  {
    id: "lectura",
    title: "Leer 10 páginas",
    subtitle: "Papel, lejos de pantallas",
    xp: 25,
    stats: ["sabiduria", "concentracion"],
    input: "count",
    target: 10,
    bedtime: null,
    toleranceMin: null,
    activeFrom: "2000-01-01",
    activeUntil: null,
    sort: 40,
  },
  {
    id: "flexiones",
    title: "Flexiones",
    subtitle: "30 en las series que quieras, sin llegar al fallo",
    xp: 20,
    stats: ["fuerza", "disciplina"],
    input: "count",
    target: 30,
    bedtime: null,
    toleranceMin: null,
    activeFrom: "2000-01-01",
    activeUntil: null,
    sort: 50,
  },
  {
    id: "agua",
    title: "Beber agua",
    subtitle: "10 vasos de 250 ml (2,5 L), mejor entre horas que en las comidas",
    xp: 20,
    stats: ["disciplina"],
    input: "count",
    target: 10,
    bedtime: null,
    toleranceMin: null,
    // Misión añadida después del arranque: no cuenta para días anteriores.
    activeFrom: "2026-12-18",
    activeUntil: null,
    sort: 15,
  },
] satisfies Habit[]).sort((a, b) => a.sort - b.sort);

/** Misiones por defecto que aún no tiene el usuario (añadidas en versiones nuevas). */
export function missingDefaultHabits(habits: readonly Habit[]): Habit[] {
  const ids = new Set(habits.map((h) => h.id));
  return DEFAULT_HABITS.filter((h) => !ids.has(h.id));
}

export function withDefaultHabits(habits: readonly Habit[]): Habit[] {
  return [...habits, ...missingDefaultHabits(habits)].sort((a, b) => a.sort - b.sort);
}
