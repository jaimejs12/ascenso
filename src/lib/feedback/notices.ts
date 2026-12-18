"use client";

import { useSyncExternalStore } from "react";

/** Avisos del sistema ("[SISTEMA] Misión completada") y la pantalla de subida de nivel. */
export interface Notice {
  id: number;
  tone: "arc" | "ether" | "ok" | "bad";
  title: string;
  body?: string;
}

export interface LevelUpEvent {
  level: number;
  rank: string | null;
  /** Frase del sistema (cambia con el rango). */
  line?: string;
}

export interface AscensionEvent {
  rank: string;
  /** Rango anterior (para romper su emblema en la ceremonia). */
  from: string;
}

interface NoticeState {
  notices: Notice[];
  levelUp: LevelUpEvent | null;
  /** Rango recién conquistado (ceremonia de ascenso). */
  ascension: AscensionEvent | null;
}

let state: NoticeState = { notices: [], levelUp: null, ascension: null };
const listeners = new Set<() => void>();
let nextId = 1;

function emit(next: NoticeState) {
  state = next;
  for (const l of listeners) l();
}

export function pushNotice(n: Omit<Notice, "id">, ttlMs = 2600) {
  const id = nextId++;
  emit({ ...state, notices: [...state.notices.slice(-2), { ...n, id }] });
  setTimeout(() => emit({ ...state, notices: state.notices.filter((x) => x.id !== id) }), ttlMs);
}

export function showLevelUp(e: LevelUpEvent) {
  emit({ ...state, levelUp: e });
}

export function showAscension(e: AscensionEvent) {
  emit({ ...state, ascension: e, levelUp: null });
}

export function dismissAscension() {
  emit({ ...state, ascension: null });
}

export function dismissLevelUp() {
  emit({ ...state, levelUp: null });
}

export function useNotices(): NoticeState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => state,
  );
}
