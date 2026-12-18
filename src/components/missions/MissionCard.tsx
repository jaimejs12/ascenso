"use client";

import { useRef, useState } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import type { MissionStatus } from "@/lib/game/engine";
import type { Mission } from "@/lib/game/types";

const HABIT_ICONS: Record<string, IconName> = {
  sueno: "bed",
  postura: "spine",
  movilidad: "stretch",
  lectura: "book",
  flexiones: "pushup",
};

export function missionIcon(m: Mission): IconName {
  if (m.kind === "gym") return "barbell";
  if (m.kind === "run") return "run";
  if (m.kind === "recovery") return "moon";
  return HABIT_ICONS[m.habit?.id ?? ""] ?? "spark";
}

const SWIPE_THRESHOLD = 96;

interface Props {
  status: MissionStatus;
  streak: number;
  multiplier: number;
  disabled?: boolean;
  /** Toque en la tarjeta: abre detalles o el registro (cantidad, sueño). */
  onOpen: () => void;
  /** Toque en el check o deslizar a la derecha. */
  onToggle: () => void;
}

/**
 * Tarjeta de misión. Desliza a la derecha o toca el cuadro para completarla.
 * Las automáticas (recuperación) se muestran hechas y sin controles.
 */
export function MissionCard({ status, streak, multiplier, disabled, onOpen, onToggle }: Props) {
  const { mission, done, completion } = status;
  const [dx, setDx] = useState(0);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const swiping = useRef(false);
  const justSwiped = useRef(false);
  const [dragging, setDragging] = useState(false);

  const progressText = (() => {
    const h = mission.habit;
    if (!h) return null;
    if (h.input === "count") return `${completion?.value?.count ?? 0} / ${h.target ?? 1}`;
    if (h.input === "sleep" && completion?.value?.bedtime) {
      const hrs = completion.value.hoursSlept;
      return `${completion.value.bedtime}${hrs != null ? ` · ${String(hrs).replace(".", ",")} h` : ""}`;
    }
    return null;
  })();

  const xpShown = Math.round(mission.xp * multiplier);
  const interactive = !mission.auto && !disabled;

  return (
    <li className="relative">
      {/* Fondo que aparece al deslizar */}
      <div
        className="absolute inset-0 flex items-center rounded-[14px] bg-gradient-to-r from-arc-soft/70 to-transparent pl-5 text-arc"
        style={{ opacity: Math.min(1, dx / SWIPE_THRESHOLD) }}
        aria-hidden="true"
      >
        <Icon name="check" className="size-7" />
      </div>

      <div
        className={`sys-panel relative flex min-h-[92px] touch-pan-y items-stretch gap-3 p-4 transition-[transform,opacity] ${
          dragging ? "duration-0" : "duration-300"
        } ${done ? "opacity-75" : ""}`}
        style={{ transform: `translateX(${dx}px)` }}
        onPointerDown={(e) => {
          if (!interactive || done) return;
          start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
        }}
        onPointerMove={(e) => {
          const s = start.current;
          if (!s || s.id !== e.pointerId) return;
          const mx = e.clientX - s.x;
          const my = e.clientY - s.y;
          if (!swiping.current && Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my) * 1.5) {
            swiping.current = true;
            setDragging(true);
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          if (swiping.current) setDx(Math.max(0, Math.min(mx, 160)));
        }}
        onPointerUp={() => {
          const wasSwipe = swiping.current;
          const shouldComplete = dx >= SWIPE_THRESHOLD;
          if (wasSwipe) {
            justSwiped.current = true;
            setTimeout(() => (justSwiped.current = false), 50);
          }
          start.current = null;
          swiping.current = false;
          setDragging(false);
          setDx(0);
          if (wasSwipe && shouldComplete) onToggle();
        }}
        onPointerCancel={() => {
          start.current = null;
          swiping.current = false;
          setDragging(false);
          setDx(0);
        }}
      >
        <button
          type="button"
          onClick={() => {
            if (!justSwiped.current) onOpen();
          }}
          className="flex min-w-0 flex-1 items-start gap-3 text-left"
          aria-label={`${mission.title}. ${done ? "Completada" : "Pendiente"}. Ver detalles`}
        >
          <span
            className={`mt-0.5 grid size-11 shrink-0 place-items-center rounded-xl border ${
              done ? "border-ok/40 bg-ok/10 text-ok" : "border-line-bright/60 bg-deep text-arc"
            }`}
          >
            <Icon name={missionIcon(mission)} className="size-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {streak > 1 && (
                <span className="num flex items-center gap-1 rounded-md border border-warn/40 px-1.5 text-xs text-warn">
                  <Icon name="flame" className="size-3.5" />
                  {streak} d
                </span>
              )}
              {!mission.required && <span className="text-xs text-faint">Opcional</span>}
              {mission.isTest && <span className="text-xs font-semibold text-ether">Reto</span>}
            </span>
            <span className={`mt-0.5 block text-lg font-semibold leading-snug ${done ? "line-through decoration-ok/60" : ""}`}>
              {mission.title}
            </span>
            <span className="block text-sm leading-snug text-dim">{mission.subtitle}</span>
            <span className="num mt-1.5 flex items-center gap-2 text-xs">
              <span className="text-ether">+{xpShown} XP</span>
              {progressText && <span className="text-dim">· {progressText}</span>}
            </span>
          </span>
        </button>

        {mission.auto ? (
          <span className="grid size-12 shrink-0 place-items-center self-center rounded-xl border border-ok/40 text-ok" aria-label="Se completa sola">
            <Icon name="check" className="size-6" />
          </span>
        ) : (
          <button
            type="button"
            disabled={!interactive}
            onClick={onToggle}
            aria-pressed={done}
            aria-label={done ? `Desmarcar ${mission.title}` : `Completar ${mission.title}`}
            className={`grid size-12 shrink-0 place-items-center self-center rounded-xl border-2 transition active:scale-90 ${
              done ? "border-ok bg-ok text-void" : "border-line-bright bg-deep text-transparent hover:text-arc/50"
            }`}
          >
            <Icon name="check" className="size-6" strokeWidth={2.4} />
          </button>
        )}
      </div>
    </li>
  );
}
