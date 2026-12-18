"use client";

import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Completion, Habit } from "@/lib/game/types";

export interface Profile {
  startDay: string;
  displayName: string;
  /** Fase 3: título y tema elegidos (null = por defecto). */
  title?: string | null;
  theme?: string | null;
}

interface AscensoDB extends DBSchema {
  completions: { key: string; value: Completion };
  outbox: { key: string; value: Completion };
  kv: { key: string; value: unknown };
}

let dbPromise: Promise<IDBPDatabase<AscensoDB>> | null = null;

function db() {
  dbPromise ??= openDB<AscensoDB>("ascenso", 1, {
    upgrade(d) {
      d.createObjectStore("completions");
      d.createObjectStore("outbox");
      d.createObjectStore("kv");
    },
  });
  return dbPromise;
}

export const completionId = (c: Pick<Completion, "day" | "key">) => `${c.day}|${c.key}`;

export async function loadCompletions(): Promise<Completion[]> {
  return (await db()).getAll("completions");
}

/** Guarda localmente y deja el cambio en la cola de envío. */
export async function putCompletionLocal(c: Completion): Promise<void> {
  const tx = (await db()).transaction(["completions", "outbox"], "readwrite");
  await Promise.all([
    tx.objectStore("completions").put(c, completionId(c)),
    tx.objectStore("outbox").put(c, completionId(c)),
    tx.done,
  ]);
}

/** Sustituye la copia local por la del servidor, respetando lo pendiente de enviar. */
export async function replaceCompletionsFromServer(server: Completion[]): Promise<Completion[]> {
  const d = await db();
  const pending = await d.getAll("outbox");
  const merged = new Map<string, Completion>();
  for (const c of server) merged.set(completionId(c), c);
  for (const c of pending) {
    const prev = merged.get(completionId(c));
    if (!prev || prev.updatedAt <= c.updatedAt) merged.set(completionId(c), c);
  }
  const tx = d.transaction("completions", "readwrite");
  await tx.store.clear();
  await Promise.all([...[...merged].map(([id, c]) => tx.store.put(c, id)), tx.done]);
  return [...merged.values()];
}

export async function loadOutbox(): Promise<Completion[]> {
  return (await db()).getAll("outbox");
}

/** Quita de la cola solo si no ha cambiado desde que se envió. */
export async function ackOutbox(sent: Completion[]): Promise<void> {
  const tx = (await db()).transaction("outbox", "readwrite");
  for (const c of sent) {
    const current = await tx.store.get(completionId(c));
    if (current && current.updatedAt === c.updatedAt) await tx.store.delete(completionId(c));
  }
  await tx.done;
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  return (await (await db()).get("kv", key)) as T | undefined;
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  await (await db()).put("kv", value, key);
}

export async function clearLocal(): Promise<void> {
  const d = await db();
  await Promise.all([d.clear("completions"), d.clear("outbox"), d.clear("kv")]);
}

export type { Habit };
