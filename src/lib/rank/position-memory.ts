/** Último puesto visto en la clasificación (para avisar de cambios entre sesiones). */
const KEY = "ascenso:lastPosition";

export interface SeenPosition {
  day: string;
  position: number;
}

export function rememberPosition(day: string, position: number) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify({ day, position } satisfies SeenPosition));
}

export function lastPosition(): SeenPosition | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as SeenPosition) : null;
  } catch {
    return null;
  }
}
