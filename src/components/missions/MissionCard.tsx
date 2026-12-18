"use client";

import { useRef, useState } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import type { MissionStatus } from "@/lib/game/engine";
import type { RankId } from "@/lib/game/config";
import type { Mission } from "@/lib/game/types";
import { missionArt } from "@/lib/missions-art";

const HABIT_ICONS: Record<string, IconName> = {
  sueno: "bed",
  postura: "spine",
  movilidad: "stretch",
  lectura: "book",
  flexiones: "pushup",
  agua: "drop",
};

export function missionIcon(m: Mission): IconName {
  if (m.kind === "gym") return "barbell";
  if (m.kind === "run") return "run";
  if (m.kind === "recovery") return "moon";
  return HABIT_ICONS[m.habit?.id ?? ""] ?? "spark";
}

const SWIPE_THRESHOLD = 96;

const ACCENT: Record<Mission["kind"], string> = {
  gym: "var(--color-arc)",
  run: "var(--color-ok)",
  recovery: "var(--color-faint)",
  habit: "var(--color-ether)",
};

const KIND_LABEL: Record<Mission["kind"], string> = {
  gym: "Fuerza",
  run: "Running",
  recovery: "Descanso",
  habit: "Diaria",
};

interface Props {
  status: MissionStatus;
  streak: number;
  multiplier: number;
  /** Rango conquistado: cambia el marco de la tarjeta. */
  rank?: RankId;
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
export function MissionCard({ status, streak, multiplier, rank = "E", disabled, onOpen, onToggle }: Props) {
  const { mission, done, completion } = status;
  const [dx, setDx] = useState(0);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const swiping = useRef(false);
  const justSwiped = useRef(false);
  const [dragging, setDragging] = useState(false);
  // Efecto al completar (según el tema): solo cuando cambia a hecha mientras la ves.
  const [prevDone, setPrevDone] = useState(done);
  const [burst, setBurst] = useState(0);
  if (prevDone !== done) {
    setPrevDone(done);
    if (done) setBurst((b) => b + 1);
  }

  const progressText = (() => {
    const h = mission.habit;
    if (!h) return null;
    if (h.input === "count") return `${completion?.value?.count ?? 0} / ${h.target ?? 1}${h.id === "agua" ? " vasos" : ""}`;
    if (h.input === "sleep" && completion?.value?.bedtime) {
      const hrs = completion.value.hoursSlept;
      return `${completion.value.bedtime}${hrs != null ? ` · ${String(hrs).replace(".", ",")} h` : ""}`;
    }
    return null;
  })();

  const xpShown = Math.round(mission.xp * multiplier);
  const art = missionArt(mission);
  const interactive = !mission.auto && !disabled;

  return (
    <li className="mission-frame relative" data-rank={rank}>
      {/* Fondo que aparece al deslizar */}
      <div
        className="absolute inset-0 flex items-center bg-gradient-to-r from-arc-soft/70 to-transparent pl-5 text-arc"
        style={{ opacity: Math.min(1, dx / SWIPE_THRESHOLD) }}
        aria-hidden="true"
      >
        <Icon name="check" className="size-7" />
      </div>

      <div
        className={`sys-panel sys-accent relative flex touch-pan-y items-stretch gap-3 overflow-hidden pl-5 pr-4 transition-[transform,opacity] ${
          art ? "min-h-[136px] items-end pb-4 pt-10" : "min-h-[92px] py-4"
        } ${dragging ? "duration-0" : "duration-300"} ${done && !art ? "opacity-75" : ""}`}
        style={{ transform: `translateX(${dx}px)`, ["--accent" as string]: done ? "var(--color-ok)" : ACCENT[mission.kind] }}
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
        {burst > 0 && <span key={burst} className="complete-burst" aria-hidden="true" />}
        {art && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- fondo decorativo, ya optimizado y cacheado offline */}
            <img
              src={art.src}
              alt=""
              aria-hidden="true"
              loading="lazy"
              decoding="async"
              draggable={false}
              className={`pointer-events-none absolute inset-0 size-full object-cover transition duration-500 ${
                done ? "scale-100 opacity-35 grayscale" : "scale-[1.02] opacity-90"
              }`}
              style={{ objectPosition: art.position }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-void via-void/75 to-void/5"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-void/70 via-transparent to-transparent"
            />
            {done && <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-ok/10" />}
          </>
        )}
        <button
          type="button"
          onClick={() => {
            if (!justSwiped.current) onOpen();
          }}
          className="relative flex min-w-0 flex-1 items-start gap-3 text-left"
          aria-label={`${mission.title}. ${done ? "Completada" : "Pendiente"}. Ver detalles`}
        >
          {!art && (
          <span
            className={`mt-0.5 grid size-11 shrink-0 place-items-center border ${
              done ? "border-ok/40 bg-ok/10 text-ok" : "border-line-bright/60 bg-deep text-arc"
            }`}
          >
            <Icon name={missionIcon(mission)} className="size-6" />
          </span>
          )}
          <span className="min-w-0 flex-1 [text-shadow:0_1px_8px_rgb(0_0_0/0.9)]">
            <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="sys-label text-[11px]" style={{ color: ACCENT[mission.kind] }}>
                {KIND_LABEL[mission.kind]}
              </span>
              {streak > 1 && (
                <span className="num flex items-center gap-1 text-sm text-warn">
                  <Icon name="flame" className="size-3.5" />
                  {streak} días seguidos
                </span>
              )}
              {!mission.required && <span className="text-sm text-faint">Opcional</span>}
              {mission.isTest && <span className="text-sm font-bold text-ether">Reto</span>}
            </span>
            <span className={`mt-1 block font-black leading-tight ${art ? "text-2xl" : "text-xl"} ${done ? "text-dim line-through decoration-ok/60" : ""}`}>
              {mission.title}
            </span>
            <span className="num mt-2 flex items-center gap-2 text-sm">
              <span className={`font-display text-[13px] ${done ? "text-ok" : "text-ether"}`}>
                {done ? "✓ " : "+"}
                {xpShown} XP
              </span>
              {progressText && <span className="text-dim">· {progressText}</span>}
            </span>
          </span>
        </button>

        {mission.auto ? (
          <span className="relative grid size-12 shrink-0 place-items-center self-center border border-ok/40 text-ok" aria-label="Se completa sola">
            <Icon name="check" className="size-6" />
          </span>
        ) : (
          <button
            type="button"
            disabled={!interactive}
            onClick={onToggle}
            aria-pressed={done}
            aria-label={done ? `Desmarcar ${mission.title}` : `Completar ${mission.title}`}
            className={`relative grid size-12 shrink-0 place-items-center border-2 transition active:scale-90 ${
              art ? "self-end" : "self-center"
            } ${
              done ? "border-ok bg-ok text-void" : "border-ink/60 bg-void/60 text-transparent backdrop-blur-sm hover:text-arc/50"
            }`}
          >
            <Icon name="check" className="size-6" strokeWidth={2.4} />
          </button>
        )}
      </div>
    </li>
  );
}
