"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_HABITS, missingDefaultHabits, withDefaultHabits } from "@/lib/game/defaults";
import { applyDemoClock } from "@/lib/dev/load-demo";
import { LOCAL_MODE } from "@/lib/local-mode";
import type { Completion, CompletionValue, Habit } from "@/lib/game/types";
import { DEFAULT_PLAN, parsePlan, type Plan } from "@/lib/plan";
import { movesFrom, withMoves } from "@/lib/plan/moves";
import { supabaseBrowser } from "@/lib/supabase/client";
import { asDayKey, madridDay, type DayKey } from "@/lib/time/madrid";
import { clearLogs, initLogs, onLogsChanged, pendingLogs, syncLogs } from "@/lib/training/store";
import {
  ackOutbox,
  clearLocal,
  kvGet,
  kvSet,
  loadCompletions,
  loadOutbox,
  putCompletionLocal,
  replaceCompletionsFromServer,
  type Profile,
} from "./local";
import { completionFromRow, completionToRow, habitFromRow, habitToRow } from "./mappers";

export interface StoreState {
  status: "loading" | "ready" | "error";
  error: string | null;
  userId: string | null;
  profile: Profile | null;
  plan: Plan;
  habits: Habit[];
  completions: Completion[];
  online: boolean;
  syncing: boolean;
  pending: number;
  lastSyncAt: string | null;
}

let state: StoreState = {
  status: "loading",
  error: null,
  userId: null,
  profile: null,
  plan: DEFAULT_PLAN,
  habits: DEFAULT_HABITS,
  completions: [],
  online: true,
  syncing: false,
  pending: 0,
  lastSyncAt: null,
};

const listeners = new Set<() => void>();

/** Plan tal cual se guarda; `state.plan` es este con los cambios de día aplicados. */
let basePlan: Plan = DEFAULT_PLAN;
let moveSig = "";

function set(patch: Partial<StoreState>) {
  if (patch.plan) basePlan = patch.plan.moved ? { ...patch.plan, moved: undefined } : patch.plan;
  state = { ...state, ...patch };
  if (patch.plan || patch.completions) {
    const moves = movesFrom(state.completions);
    const sig = moves.map((m) => `${m.kind}${m.from}${m.to}`).join("|");
    // Mismo objeto si no cambia nada: hay cachés que dependen de la identidad del plan.
    if (patch.plan || sig !== moveSig) {
      moveSig = sig;
      state = { ...state, plan: withMoves(basePlan, moves) };
    }
  }
  for (const l of listeners) l();
}

/** El plan sin cambios de día (para guardarlo). */
export function getBasePlan(): Plan {
  return basePlan;
}

export function getState(): StoreState {
  return state;
}

export function useStore<T>(selector: (s: StoreState) => T): T {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => selector(state),
    () => selector(state),
  );
}

let initPromise: Promise<void> | null = null;
let previewMode = false;

/** Solo para /preview (NEXT_PUBLIC_PREVIEW=1): estado de ejemplo sin Supabase. */
export function enterPreview(patch: Partial<StoreState>): void {
  previewMode = true;
  initPromise = Promise.resolve();
  set({ ...patch, status: "ready", online: true });
}

/** Carga lo local (instantáneo, también offline) y luego sincroniza. */
export function initStore(): Promise<void> {
  initPromise ??= (async () => {
    applyDemoClock();
    try {
      void initLogs();
      onLogsChanged(() => void sync());
      const [completions, profile, plan, habits, userId, lastSyncAt, outbox] = await Promise.all([
        loadCompletions(),
        kvGet<Profile>("profile"),
        kvGet<unknown>("plan"),
        kvGet<Habit[]>("habits"),
        kvGet<string>("userId"),
        kvGet<string>("lastSyncAt"),
        loadOutbox(),
      ]);
      set({
        completions,
        profile: profile ?? null,
        plan: plan ? safePlan(plan) : DEFAULT_PLAN,
        habits: habits ? withDefaultHabits(habits) : DEFAULT_HABITS,
        userId: userId ?? null,
        lastSyncAt: lastSyncAt ?? null,
        pending: outbox.length,
        online: typeof navigator === "undefined" ? true : navigator.onLine,
        status: profile ? "ready" : "loading",
      });

      if (LOCAL_MODE) {
        const localProfile = profile ?? { startDay: madridDay(), displayName: "Local" };
        await Promise.all([
          kvSet("profile", localProfile),
          kvSet("habits", habits ? withDefaultHabits(habits) : DEFAULT_HABITS),
          kvSet("plan", plan ?? DEFAULT_PLAN),
        ]);
        set({ profile: localProfile, pending: 0, status: "ready" });
        return;
      }

      window.addEventListener("online", () => {
        set({ online: true });
        void sync();
      });
      window.addEventListener("offline", () => set({ online: false }));
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") void sync();
      });

      await sync();
      if (!state.profile) {
        set({ status: "error", error: "Sin conexión. Abre la app con internet la primera vez." });
      } else {
        set({ status: "ready" });
      }
    } catch (e) {
      set({ status: "error", error: e instanceof Error ? e.message : String(e) });
    }
  })();
  return initPromise;
}

function safePlan(value: unknown): Plan {
  try {
    return parsePlan(value);
  } catch {
    return DEFAULT_PLAN;
  }
}

/** Crea perfil, hábitos y plan la primera vez que entras. */
async function bootstrapAccount(userId: string): Promise<void> {
  const sb = supabaseBrowser();
  const today = madridDay();
  await sb.from("profiles").upsert({ user_id: userId, start_day: today }, { onConflict: "user_id", ignoreDuplicates: true });
  await sb
    .from("habits")
    .upsert(DEFAULT_HABITS.map((h) => habitToRow(h, userId)), { onConflict: "user_id,id", ignoreDuplicates: true });
  await sb
    .from("plans")
    .upsert({ user_id: userId, data: DEFAULT_PLAN, version: DEFAULT_PLAN.version }, { onConflict: "user_id", ignoreDuplicates: true });
}

let syncing: Promise<void> | null = null;

export function sync(): Promise<void> {
  if (previewMode || LOCAL_MODE) return Promise.resolve();
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    set({ online: false });
    return Promise.resolve();
  }
  syncing ??= doSync().finally(() => {
    syncing = null;
  });
  return syncing;
}

async function doSync(): Promise<void> {
  const sb = supabaseBrowser();
  set({ syncing: true });
  try {
    const { data: auth } = await sb.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) return;
    if (state.userId && state.userId !== userId) await Promise.all([clearLocal(), clearLogs()]);
    await kvSet("userId", userId);
    set({ userId });

    // 1) Subir lo pendiente.
    const outbox = await loadOutbox();
    if (outbox.length > 0) {
      const { error } = await sb
        .from("completions")
        .upsert(outbox.map((c) => completionToRow(c, userId)), { onConflict: "user_id,day,key" });
      if (error) throw error;
      await ackOutbox(outbox);
    }

    // 2) Bajar el estado completo (son pocas filas: ~10 al día).
    let { data: profileRow } = await sb.from("profiles").select("start_day, display_name").maybeSingle();
    if (!profileRow) {
      await bootstrapAccount(userId);
      ({ data: profileRow } = await sb.from("profiles").select("start_day, display_name").maybeSingle());
    }
    const [habitsRes, planRes, compsRes] = await Promise.all([
      sb.from("habits").select("*").order("sort"),
      sb.from("plans").select("data").maybeSingle(),
      sb.from("completions").select("day, key, done, value, updated_at"),
    ]);
    if (habitsRes.error) throw habitsRes.error;
    if (compsRes.error) throw compsRes.error;

    // Preferencias aparte: si la columna aún no existe en la BD, no rompe la sincronización.
    const prefsRes = await sb.from("profiles").select("title, theme").maybeSingle();
    const prefs = prefsRes.error ? null : (prefsRes.data as { title: string | null; theme: string | null } | null);
    const profile: Profile | null = profileRow
      ? {
          startDay: profileRow.start_day as string,
          displayName: profileRow.display_name as string,
          title: prefs?.title ?? state.profile?.title ?? null,
          theme: prefs?.theme ?? state.profile?.theme ?? null,
        }
      : null;
    let habits = (habitsRes.data ?? []).map(habitFromRow);
    const missing = missingDefaultHabits(habits);
    if (missing.length > 0) {
      const { error } = await sb
        .from("habits")
        .upsert(missing.map((h) => habitToRow(h, userId)), { onConflict: "user_id,id", ignoreDuplicates: true });
      if (error) throw error;
      habits = withDefaultHabits(habits);
    }
    const plan = planRes.data?.data ? safePlan(planRes.data.data) : DEFAULT_PLAN;
    const completions = await replaceCompletionsFromServer((compsRes.data ?? []).map(completionFromRow));
    const lastSyncAt = new Date().toISOString();

    await Promise.all([
      kvSet("profile", profile),
      kvSet("habits", habits),
      kvSet("plan", plan),
      kvSet("lastSyncAt", lastSyncAt),
    ]);
    set({ profile, habits, plan, completions, lastSyncAt, online: true });

    // 3) Series y carreras (cola propia, descarga incremental).
    await syncLogs(sb, userId);
    set({ pending: (await loadOutbox()).length + (await pendingLogs()) });
  } catch (e) {
    console.warn("[sync]", e);
  } finally {
    set({ syncing: false });
  }
}

/** Registra (o deshace) una misión. Funciona offline. */
export async function setCompletion(
  day: DayKey,
  key: string,
  done: boolean,
  value: CompletionValue | null = null,
): Promise<void> {
  const c: Completion = { day, key, done, value, updatedAt: new Date().toISOString() };
  const others = state.completions.filter((x) => !(x.day === day && x.key === key));
  set({ completions: [...others, c], pending: previewMode ? 0 : state.pending + 1 });
  if (previewMode) return;
  await putCompletionLocal(c);
  if (LOCAL_MODE) {
    await ackOutbox([c]);
    set({ pending: 0 });
    return;
  }
  set({ pending: (await loadOutbox()).length });
  void sync();
}

export async function saveHabits(habits: Habit[]): Promise<void> {
  const userId = state.userId;
  set({ habits });
  await kvSet("habits", habits);
  if (!userId) return;
  const { error } = await supabaseBrowser()
    .from("habits")
    .upsert(habits.map((h) => habitToRow(h, userId)), { onConflict: "user_id,id" });
  if (error) throw new Error("No se pudieron guardar los cambios. ¿Tienes conexión?");
}

export async function signOut(): Promise<void> {
  await supabaseBrowser().auth.signOut();
  await Promise.all([clearLocal(), clearLogs()]);
  initPromise = null;
  // Recarga completa a propósito: vacía el estado en memoria del store.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = "/login";
}

/** Guarda título y tema (local al instante; en Supabase si hay sesión). */
export async function saveProfilePrefs(patch: { title?: string; theme?: string }): Promise<void> {
  if (!state.profile) return;
  const profile = { ...state.profile, ...patch };
  set({ profile });
  if (previewMode) return;
  await kvSet("profile", profile);
  if (LOCAL_MODE || !state.userId) return;
  const { error } = await supabaseBrowser().from("profiles").update(patch).eq("user_id", state.userId);
  if (error) console.warn("[prefs]", error.message);
}

export function startDay(): DayKey {
  return asDayKey(state.profile?.startDay ?? madridDay());
}
