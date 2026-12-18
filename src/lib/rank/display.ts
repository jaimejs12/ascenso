"use client";

import { useSyncExternalStore } from "react";
import type { RankId } from "@/lib/game/config";

/**
 * Rango con el que se pinta la interfaz. Normalmente es el conquistado, salvo:
 * - `vision`: vistazo temporal al siguiente rango (5 s).
 * - `held`: durante la ceremonia se mantiene el rango anterior hasta la transformación.
 */
interface DisplayState {
  vision: { rank: RankId; until: number } | null;
  held: RankId | null;
}

let state: DisplayState = { vision: null, held: null };
const listeners = new Set<() => void>();
const emit = (next: DisplayState) => {
  state = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const VISION_MS = 5000;
let visionTimer: ReturnType<typeof setTimeout> | undefined;

export function startVision(rank: RankId) {
  clearTimeout(visionTimer);
  emit({ ...state, vision: { rank, until: Date.now() + VISION_MS } });
  visionTimer = setTimeout(() => emit({ ...state, vision: null }), VISION_MS);
}

export function endVision() {
  clearTimeout(visionTimer);
  emit({ ...state, vision: null });
}

export function holdRank(rank: RankId | null) {
  emit({ ...state, held: rank });
}

export function useDisplayState(): DisplayState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

/** Rango para pintar la interfaz a partir del real. */
export function useDisplayRank(real: RankId): RankId {
  const s = useDisplayState();
  return s.vision?.rank ?? s.held ?? real;
}
