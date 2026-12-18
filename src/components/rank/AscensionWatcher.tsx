"use client";

import { useEffect } from "react";
import { RANKS, type RankId } from "@/lib/game/config";
import { holdRank } from "@/lib/rank/display";
import { showAscension } from "@/lib/feedback/notices";
import { useLogs } from "@/lib/training/store";
import { useGame } from "@/lib/store/use-game";

const KEY = "ascenso:seenRank";
const idx = (r: string | null) => (r ? RANKS.findIndex((x) => x.id === r) : -1);

/**
 * Lanza la ceremonia cuando el rango conquistado supera al último visto.
 * Espera a tener los registros de entreno (los récords cuentan para las
 * pruebas) y nunca baja el rango visto, para no repetir la ceremonia.
 */
export function AscensionWatcher() {
  const rank = useGame()?.rank ?? null;
  const logsReady = useLogs((s) => s.ready);
  useEffect(() => {
    if (!rank || !logsReady) return;
    const seen = localStorage.getItem(KEY);
    if (idx(rank) <= idx(seen)) return;
    if (seen) {
      // La interfaz sigue con el rango anterior hasta que la ceremonia la transforme.
      holdRank(seen as RankId);
      showAscension({ rank, from: seen });
    }
    localStorage.setItem(KEY, rank);
  }, [rank, logsReady]);
  return null;
}
