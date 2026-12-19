"use client";

import { useSyncExternalStore } from "react";

/** Contrato de bienvenida: se firma una vez por dispositivo. */
const KEY = "ascenso:contract";

export interface Contract {
  signedAt: string;
  name: string;
  id: string;
}

let open: "first" | "replay" | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function loadContract(): Contract | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Contract) : null;
  } catch {
    return null;
  }
}

export function signContract(name: string): Contract {
  const now = new Date();
  const id = `ASC-${now.getFullYear()}-${now.getTime().toString(36).slice(-5).toUpperCase()}`;
  const c: Contract = { signedAt: now.toISOString(), name, id };
  localStorage.setItem(KEY, JSON.stringify(c));
  return c;
}

/** Abre la introducción: la primera vez sola, o a petición desde Ajustes. */
export function openIntro(mode: "first" | "replay") {
  open = mode;
  emit();
}

export function closeIntro() {
  open = null;
  emit();
}

export function useIntroOpen() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => open,
    () => null,
  );
}
