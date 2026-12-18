"use client";

import { useEffect, useMemo, useState } from "react";
import { computeGame, indexCompletions, type GameState } from "@/lib/game/engine";
import { asDayKey, madridDay, msUntilDayChange, type DayKey } from "@/lib/time/madrid";
import { cachedRecordHits } from "@/lib/training/logic";
import { useLogs } from "@/lib/training/store";
import { useStore } from "./game-store";

/** Día de Madrid actual; se actualiza solo al cambiar de día (04:00). */
export function useMadridToday(): DayKey {
  const [today, setToday] = useState<DayKey>(() => madridDay());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        setToday(madridDay());
        schedule();
      }, msUntilDayChange() + 1000);
    };
    schedule();
    const onVisible = () => {
      if (document.visibilityState === "visible") setToday(madridDay());
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return today;
}

export function useGame(): GameState | null {
  const today = useMadridToday();
  const completions = useStore((s) => s.completions);
  const habits = useStore((s) => s.habits);
  const plan = useStore((s) => s.plan);
  const startDayRaw = useStore((s) => s.profile?.startDay ?? null);
  const sets = useLogs((s) => s.sets);

  return useMemo(() => {
    if (!startDayRaw) return null;
    const start = asDayKey(startDayRaw);
    return computeGame({
      plan,
      habits,
      completions: indexCompletions(completions),
      start: start <= today ? start : today,
      today,
      recordHits: cachedRecordHits(sets, plan),
    });
  }, [completions, habits, plan, startDayRaw, today, sets]);
}
