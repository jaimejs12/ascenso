"use client";

/**
 * Registro de series y carreras, offline-first:
 * - IndexedDB propia ("ascenso-logs") con copia local + cola de envío.
 * - Al sincronizar: sube la cola (upsert por id) y baja solo lo cambiado
 *   desde el último cursor (updated_at del servidor).
 */
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { useSyncExternalStore } from "react";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { LOCAL_MODE } from "@/lib/local-mode";
import { asDayKey } from "@/lib/time/madrid";
import type { RunLog, SetLog } from "./types";

type Outbox = { table: "workout_sets"; row: SetLog } | { table: "runs"; row: RunLog };

interface LogsDB extends DBSchema {
  sets: { key: string; value: SetLog };
  runs: { key: string; value: RunLog };
  outbox: { key: string; value: Outbox };
  kv: { key: string; value: unknown };
}

let dbPromise: Promise<IDBPDatabase<LogsDB>> | null = null;
function db() {
  dbPromise ??= openDB<LogsDB>("ascenso-logs", 1, {
    upgrade(d) {
      d.createObjectStore("sets");
      d.createObjectStore("runs");
      d.createObjectStore("outbox");
      d.createObjectStore("kv");
    },
  });
  return dbPromise;
}

export interface LogsState {
  ready: boolean;
  sets: SetLog[];
  runs: RunLog[];
}

let state: LogsState = { ready: false, sets: [], runs: [] };
const listeners = new Set<() => void>();
function set(patch: Partial<LogsState>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

export function useLogs<T>(selector: (s: LogsState) => T): T {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => selector(state),
    () => selector(state),
  );
}

export function getLogs(): LogsState {
  return state;
}

let initPromise: Promise<void> | null = null;
export function initLogs(): Promise<void> {
  initPromise ??= (async () => {
    try {
      const d = await db();
      const [sets, runs] = await Promise.all([d.getAll("sets"), d.getAll("runs")]);
      set({ ready: true, sets, runs });
    } catch (e) {
      console.warn("[logs] init", e);
      set({ ready: true });
    }
  })();
  return initPromise;
}

const outboxKey = (o: Outbox) => `${o.table}:${o.row.id}`;

async function putLocal(item: Outbox): Promise<void> {
  const d = await db();
  const tx = d.transaction([item.table === "workout_sets" ? "sets" : "runs", "outbox"], "readwrite");
  const store = item.table === "workout_sets" ? tx.objectStore("sets") : tx.objectStore("runs");
  await Promise.all([
    store.put(item.row as SetLog & RunLog, item.row.id),
    LOCAL_MODE ? Promise.resolve() : tx.objectStore("outbox").put(item, outboxKey(item)),
    tx.done,
  ]);
}

export function newId(): string {
  return crypto.randomUUID();
}

export async function saveSet(s: Omit<SetLog, "updatedAt">): Promise<SetLog> {
  const row: SetLog = { ...s, updatedAt: new Date().toISOString() };
  set({ sets: [...state.sets.filter((x) => x.id !== row.id), row] });
  await putLocal({ table: "workout_sets", row });
  requestSync();
  return row;
}

export async function deleteSet(id: string): Promise<void> {
  const prev = state.sets.find((x) => x.id === id);
  if (!prev) return;
  await saveSet({ ...prev, deleted: true });
}

export async function saveRun(r: Omit<RunLog, "updatedAt">): Promise<RunLog> {
  const row: RunLog = { ...r, updatedAt: new Date().toISOString() };
  set({ runs: [...state.runs.filter((x) => x.id !== row.id), row] });
  await putLocal({ table: "runs", row });
  requestSync();
  return row;
}

/* ---------- sincronización ---------- */

let syncHook: (() => void) | null = null;
/** game-store registra aquí su sync() para no crear importaciones circulares. */
export function onLogsChanged(fn: () => void) {
  syncHook = fn;
}
function requestSync() {
  if (!LOCAL_MODE) syncHook?.();
}

export async function pendingLogs(): Promise<number> {
  if (LOCAL_MODE) return 0;
  return (await db()).count("outbox");
}

const num = z.union([z.number(), z.string()]).nullable().transform((v) => (v === null ? null : Number(v)));

const setRow = z.object({
  id: z.string(),
  day: z.string(),
  session_id: z.string().nullable(),
  exercise_id: z.string().nullable(),
  exercise_name: z.string(),
  set_index: z.number(),
  weight_kg: num,
  reps: z.number().nullable(),
  rir: num,
  deleted: z.boolean(),
  updated_at: z.string(),
});

const runRow = z.object({
  id: z.string(),
  day: z.string(),
  type: z.enum(["suave", "calidad", "larga", "test", "otra"]),
  planned: z.string().nullable(),
  distance_km: num,
  duration_s: z.number().nullable(),
  rpe: num,
  notes: z.string().nullable(),
  deleted: z.boolean(),
  updated_at: z.string(),
});

function setFromRow(raw: unknown): SetLog {
  const r = setRow.parse(raw);
  return {
    id: r.id,
    day: asDayKey(r.day),
    sessionId: r.session_id,
    exerciseId: r.exercise_id,
    exerciseName: r.exercise_name,
    setIndex: r.set_index,
    weightKg: r.weight_kg,
    reps: r.reps,
    rir: r.rir,
    deleted: r.deleted,
    updatedAt: r.updated_at,
  };
}

function runFromRow(raw: unknown): RunLog {
  const r = runRow.parse(raw);
  return {
    id: r.id,
    day: asDayKey(r.day),
    type: r.type,
    planned: r.planned,
    distanceKm: r.distance_km,
    durationS: r.duration_s,
    rpe: r.rpe,
    notes: r.notes,
    deleted: r.deleted,
    updatedAt: r.updated_at,
  };
}

function toRow(o: Outbox, userId: string) {
  if (o.table === "workout_sets") {
    const s = o.row;
    return {
      id: s.id,
      user_id: userId,
      day: s.day,
      session_id: s.sessionId,
      exercise_id: s.exerciseId,
      exercise_name: s.exerciseName,
      set_index: s.setIndex,
      weight_kg: s.weightKg,
      reps: s.reps,
      rir: s.rir,
      deleted: s.deleted,
    };
  }
  const r = o.row;
  return {
    id: r.id,
    user_id: userId,
    day: r.day,
    type: r.type,
    planned: r.planned,
    distance_km: r.distanceKm,
    duration_s: r.durationS,
    rpe: r.rpe,
    notes: r.notes,
    deleted: r.deleted,
  };
}

const PAGE = 1000;

/** Sube la cola y baja lo nuevo. La llama game-store dentro de su sync. */
export async function syncLogs(sb: SupabaseClient, userId: string): Promise<void> {
  if (LOCAL_MODE) return;
  await initLogs();
  const d = await db();

  // 1) Subir.
  const outbox = await d.getAll("outbox");
  for (const table of ["workout_sets", "runs"] as const) {
    const items = outbox.filter((o) => o.table === table);
    if (items.length === 0) continue;
    const { error } = await sb.from(table).upsert(items.map((o) => toRow(o, userId)), { onConflict: "id" });
    if (error) throw error;
    const tx = d.transaction("outbox", "readwrite");
    for (const o of items) {
      const current = await tx.store.get(outboxKey(o));
      if (current && current.row.updatedAt === o.row.updatedAt) await tx.store.delete(outboxKey(o));
    }
    await tx.done;
  }

  // 2) Bajar lo cambiado desde el cursor (paginado).
  const pending = new Set((await d.getAll("outbox")).map(outboxKey));
  for (const table of ["workout_sets", "runs"] as const) {
    const cursorKey = `cursor:${table}`;
    const saved = (await d.get("kv", cursorKey)) as string | undefined;
    // 2 min de solape por si una escritura concurrente quedó con hora anterior.
    let cursor = saved ? new Date(Date.parse(saved) - 120_000).toISOString() : "1970-01-01T00:00:00Z";
    for (;;) {
      const { data, error } = await sb
        .from(table)
        .select("*")
        .gt("updated_at", cursor)
        .order("updated_at", { ascending: true })
        .limit(PAGE);
      if (error) throw error;
      const rows = data ?? [];
      if (rows.length === 0) break;
      const tx = d.transaction([table === "workout_sets" ? "sets" : "runs", "kv"], "readwrite");
      const store = table === "workout_sets" ? tx.objectStore("sets") : tx.objectStore("runs");
      for (const raw of rows) {
        const row = table === "workout_sets" ? setFromRow(raw) : runFromRow(raw);
        // Lo que aún no se ha subido manda sobre lo del servidor.
        if (!pending.has(`${table}:${row.id}`)) await store.put(row as SetLog & RunLog, row.id);
      }
      cursor = (rows[rows.length - 1] as { updated_at: string }).updated_at;
      await tx.objectStore("kv").put(cursor, cursorKey);
      await tx.done;
      if (rows.length < PAGE) break;
    }
  }

  const [sets, runs] = await Promise.all([d.getAll("sets"), d.getAll("runs")]);
  set({ sets, runs });
}

export async function clearLogs(): Promise<void> {
  const d = await db();
  await Promise.all([d.clear("sets"), d.clear("runs"), d.clear("outbox"), d.clear("kv")]);
  set({ sets: [], runs: [] });
}

/** Solo datos de demostración en local: sustituye todo el registro. */
export async function replaceLogsLocal(sets: SetLog[], runs: RunLog[]): Promise<void> {
  const d = await db();
  const tx = d.transaction(["sets", "runs", "outbox", "kv"], "readwrite");
  await Promise.all([
    tx.objectStore("sets").clear(),
    tx.objectStore("runs").clear(),
    tx.objectStore("outbox").clear(),
    tx.objectStore("kv").clear(),
  ]);
  for (const s of sets) await tx.objectStore("sets").put(s, s.id);
  for (const r of runs) await tx.objectStore("runs").put(r, r.id);
  await tx.done;
  set({ sets, runs });
}
