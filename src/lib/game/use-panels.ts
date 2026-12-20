"use client";

import { useMemo } from "react";
import { useStore } from "@/lib/store/game-store";
import type { GameState } from "./engine";
import { AVATAR_KEY, panelStates, type PanelState } from "./panels";

/** Estado de los paneles (memoizado sobre los días del motor). */
export function usePanels(game: GameState | null): PanelState[] {
  return useMemo(() => (game ? panelStates(game.days, game.today.day) : []), [game]);
}

/** Panel usado como foto de perfil: el último elegido, si está conseguido. */
export function useAvatar(game: GameState | null): PanelState | null {
  const panels = usePanels(game);
  const completions = useStore((s) => s.completions);
  return useMemo(() => {
    let last: { at: string; id: string | null } | null = null;
    for (const c of completions) {
      if (c.key !== AVATAR_KEY || !c.done) continue;
      if (!last || c.updatedAt > last.at) last = { at: c.updatedAt, id: c.value?.avatar ?? null };
    }
    if (!last?.id) return null;
    return panels.find((p) => p.def.id === last.id && p.status === "won") ?? null;
  }, [completions, panels]);
}
