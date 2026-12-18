"use client";

import { useSyncExternalStore } from "react";

/** Temporizador de descanso global: sobrevive a cambiar de pantalla. Se guarda la hora de fin, no un contador. */
export interface RestTimer {
  endsAt: number;
  totalSec: number;
  label: string;
}

let timer: RestTimer | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function startRest(totalSec: number, label: string) {
  timer = { endsAt: Date.now() + totalSec * 1000, totalSec, label };
  emit();
}

export function addRest(sec: number) {
  if (!timer) return;
  const endsAt = Math.max(Date.now(), timer.endsAt) + sec * 1000;
  timer = { ...timer, endsAt, totalSec: timer.totalSec + sec };
  emit();
}

export function stopRest() {
  timer = null;
  emit();
}

export function useRestTimer(): RestTimer | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => timer,
    () => null,
  );
}
