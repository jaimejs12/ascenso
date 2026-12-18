"use client";

import { useEffect } from "react";
import { setFxRank, setFxTheme } from "@/lib/feedback/fx";
import { activeTheme } from "@/lib/game/unlocks";
import { useDisplayRank } from "@/lib/rank/display";
import { useStore } from "@/lib/store/game-store";
import { useGame } from "@/lib/store/use-game";

/**
 * Pone en <html> el tema elegido (si está desbloqueado) y el rango con el que
 * se pinta la interfaz (data-rank), y avisa a los sonidos.
 */
export function ThemeApplier() {
  const chosen = useStore((s) => s.profile?.theme ?? null);
  const game = useGame();
  const realRank = game?.rank ?? "E";
  const rank = useDisplayRank(realRank);
  // El tema se valida con el rango mostrado: en la visión ves tu tema con el poder del siguiente.
  const theme = activeTheme(chosen, game?.level ?? 1, realRank).id;
  useEffect(() => {
    const html = document.documentElement;
    html.dataset.theme = theme;
    html.dataset.rank = rank;
    setFxTheme(theme);
    setFxRank(rank);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#04060b");
  }, [theme, rank]);
  return null;
}
