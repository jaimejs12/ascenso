"use client";

import { useMemo } from "react";
import type { GameState } from "@/lib/game/engine";
import { computePower, type PowerView } from "@/lib/game/power";
import { recordDays } from "@/lib/training/logic";
import { useLogs } from "@/lib/training/store";

/** Poder actual y hace 30 días (memorizado por estado del juego y registros). */
export function usePower(game: GameState | null): PowerView | null {
  const sets = useLogs((s) => s.sets);
  const records = useMemo(() => recordDays(sets), [sets]);
  return useMemo(() => (game ? computePower(game, records) : null), [game, records]);
}
