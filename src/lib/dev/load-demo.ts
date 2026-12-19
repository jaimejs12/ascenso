"use client";

/** Carga/quita datos de demostración. Solo funciona con NEXT_PUBLIC_LOCAL_MODE=1 (nunca en producción). */
import { LOCAL_MODE } from "@/lib/local-mode";
import { getBasePlan, getState } from "@/lib/store/game-store";
import { clearLocal, kvSet, replaceCompletionsFromServer } from "@/lib/store/local";
import { asDayKey, setClockOverride } from "@/lib/time/madrid";
import { clearLogs, replaceLogsLocal } from "@/lib/training/store";
import { generateDemo, type Scenario } from "./demo-data";

export const DEMO_TODAY_KEY = "ascenso:demoToday";

/** Aplica la fecha simulada guardada (se llama al cargar el store). */
export function applyDemoClock(): void {
  if (!LOCAL_MODE || typeof window === "undefined") return;
  const d = localStorage.getItem(DEMO_TODAY_KEY);
  if (d) setClockOverride(asDayKey(d));
}

export function demoToday(): string | null {
  if (!LOCAL_MODE || typeof window === "undefined") return null;
  return localStorage.getItem(DEMO_TODAY_KEY);
}

export async function loadDemo(sc: Scenario): Promise<void> {
  if (!LOCAL_MODE) throw new Error("Los datos de demostración solo existen en local.");
  const { habits } = getState();
  const plan = getBasePlan();
  const data = generateDemo(plan, habits, sc);
  await clearLocal();
  await Promise.all([
    kvSet("profile", { startDay: data.startDay, displayName: "Demo" }),
    kvSet("habits", habits),
    kvSet("plan", plan),
  ]);
  await replaceCompletionsFromServer(data.completions);
  await replaceLogsLocal(data.sets, data.runs);
  localStorage.setItem(DEMO_TODAY_KEY, data.today);
  localStorage.removeItem("ascenso:seenRank");
  localStorage.removeItem("ascenso:lastPosition");
  window.location.reload();
}

export async function clearDemo(): Promise<void> {
  if (!LOCAL_MODE) return;
  await Promise.all([clearLocal(), clearLogs()]);
  localStorage.removeItem(DEMO_TODAY_KEY);
  localStorage.removeItem("ascenso:seenRank");
  localStorage.removeItem("ascenso:lastPosition");
  window.location.reload();
}
