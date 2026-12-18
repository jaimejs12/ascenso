"use client";

import { useEffect } from "react";
import { pushNotice } from "@/lib/feedback/notices";
import { standings } from "@/lib/game/rivals";
import { lastPosition, rememberPosition } from "@/lib/rank/position-memory";
import { useLogs } from "@/lib/training/store";
import { useGame } from "@/lib/store/use-game";

/**
 * Al abrir la app (o cambiar de día) compara tu puesto con el último visto y
 * avisa de quién te ha adelantado o a quién has pasado mientras no mirabas.
 */
export function RankingWatcher() {
  const game = useGame();
  const ready = useLogs((s) => s.ready);
  const day = game?.today.day ?? null;
  useEffect(() => {
    if (!game || !day || !ready) return;
    const entries = standings(game.days, day);
    const me = entries.find((e) => e.isUser)!;
    const seen = lastPosition();
    if (seen && seen.day !== day && seen.position !== me.position) {
      if (me.position > seen.position) {
        const by = entries.slice(seen.position - 1, me.position - 1).map((e) => e.name);
        pushNotice({ tone: "bad", title: `Has caído al puesto #${me.position}`, body: `Te ha adelantado ${by.join(", ")}.` }, 5000);
      } else {
        pushNotice({ tone: "ok", title: `Puesto #${me.position}`, body: `Subes ${seen.position - me.position} puestos desde ayer.` }, 4200);
      }
    }
    if (!seen || seen.day !== day || seen.position !== me.position) rememberPosition(day, me.position);
    // Solo al cambiar de día o al cargar: los cambios dentro del día los avisa recordMission.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, ready]);
  return null;
}
