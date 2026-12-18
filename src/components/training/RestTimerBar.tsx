"use client";

import { useEffect, useState } from "react";
import { playFx } from "@/lib/feedback/fx";
import { pushNotice } from "@/lib/feedback/notices";
import { addRest, stopRest, useRestTimer } from "@/lib/training/rest-timer";
import { formatDuration } from "@/lib/training/logic";

/** Barra fija sobre la navegación mientras corre el descanso. */
export function RestTimerBar() {
  const timer = useRestTimer();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!timer) return;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t >= timer.endsAt) {
        playFx("rest");
        pushNotice({ tone: "ok", title: "Descanso terminado", body: `Siguiente serie · ${timer.label}` }, 3200);
        stopRest();
      }
    };
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [timer]);

  if (!timer) return null;
  const left = Math.min(timer.totalSec, Math.max(0, Math.ceil((timer.endsAt - now) / 1000)));
  const ratio = timer.totalSec > 0 ? left / timer.totalSec : 0;

  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={`Descanso: quedan ${left} segundos`}
      className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+64px)] z-40 mx-auto max-w-lg px-3"
    >
      <div className="sys-panel relative overflow-hidden px-4 py-3">
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 bg-arc/15 transition-[width] duration-300 ease-linear"
          style={{ width: `${ratio * 100}%` }}
        />
        <div className="relative flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="sys-label">Descanso</p>
            <p className="truncate text-sm text-dim">{timer.label}</p>
          </div>
          <span className="num font-display text-2xl text-arc">{formatDuration(left)}</span>
          <button
            type="button"
            onClick={() => addRest(30)}
            className="num h-11 border border-line-bright px-3 text-sm text-ink active:scale-95"
          >
            +30 s
          </button>
          <button
            type="button"
            onClick={stopRest}
            className="h-11 border border-line-bright px-3 text-sm text-dim active:scale-95"
          >
            Saltar
          </button>
        </div>
      </div>
    </div>
  );
}
