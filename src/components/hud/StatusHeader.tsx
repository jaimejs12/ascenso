"use client";

import { useState } from "react";
import { FREEZERS_PER_MONTH, RANKS } from "@/lib/game/config";
import { nextStreakTier, remainingTodayXp, type GameState } from "@/lib/game/engine";

const fmt = new Intl.NumberFormat("es-ES");
const mult = (n: number) => `×${String(Math.round(n * 100) / 100).replace(".", ",")}`;
const SEGMENTS = 20;

interface Flash {
  id: number;
  delta: number;
  /** Segmentos que se acaban de llenar (para la animación de carga). */
  from: number;
  to: number;
}

/**
 * Panel de estado: nivel, rango, barra de XP por segmentos (con lo que aún
 * puedes ganar hoy en hueco), racha con su bonus y días de baja.
 */
export function StatusHeader({ game }: { game: GameState }) {
  const rank = RANKS.find((r) => r.id === game.rank) ?? RANKS[0];
  const { into, needed, ratio } = game.progress;
  const remaining = remainingTodayXp(game.today);
  const ghostRatio = Math.min(1, (into + remaining) / needed);
  const canLevelToday = into + remaining >= needed;

  const filled = ratio * SEGMENTS;
  const full = Math.floor(filled);
  const partial = filled - full;
  const ghostTo = Math.ceil(ghostRatio * SEGMENTS);

  // Detecta ganancias de XP para animar (patrón "ajustar estado al renderizar").
  const [prev, setPrev] = useState({ xp: game.totalXp, level: game.level, full });
  const [flash, setFlash] = useState<Flash | null>(null);
  if (prev.xp !== game.totalXp) {
    const delta = game.totalXp - prev.xp;
    if (delta > 0) {
      const sameLevel = prev.level === game.level;
      setFlash({ id: game.totalXp, delta, from: sameLevel ? prev.full : 0, to: full });
    }
    setPrev({ xp: game.totalXp, level: game.level, full });
  }

  const tier = nextStreakTier(game.streak);

  return (
    <>
    <header className="sticky top-0 z-30 -mx-4 bg-void/90 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+10px)] backdrop-blur-md">
      <div className="sys-panel px-4 pb-3.5 pt-3">
        <div className="flex items-end justify-between gap-3">
          <div className="flex items-end gap-3">
            <div>
              <p className="sys-label">Nivel</p>
              <p className="num font-display text-[44px] leading-[0.9] text-ink">{game.level}</p>
            </div>
            <div className="pb-0.5">
              <p className="font-display text-[11px] tracking-[0.12em] text-ether">RANGO {rank.id}</p>
              <p className="text-sm text-dim">{rank.title}</p>
            </div>
          </div>
          <div className="relative text-right">
            {flash && flash.delta > 0 && (
              <span
                key={flash.id}
                className="xp-float pointer-events-none absolute -top-5 right-0 font-display text-sm text-arc drop-shadow-[0_0_8px_rgb(79_157_255)]"
                aria-hidden="true"
              >
                +{fmt.format(flash.delta)}
              </span>
            )}
            <p className="num font-display text-[13px] text-ink">
              {fmt.format(into)}
              <span className="text-faint"> / {fmt.format(needed)}</span>
            </p>
            <p className="sys-label mt-0.5">XP</p>
          </div>
        </div>

        <div
          className="mt-3 grid gap-[3px]"
          style={{ gridTemplateColumns: `repeat(${SEGMENTS}, minmax(0, 1fr))` }}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={needed}
          aria-valuenow={into}
          aria-label={`Experiencia: ${into} de ${needed} para el nivel ${game.level + 1}`}
        >
          {Array.from({ length: SEGMENTS }, (_, i) => {
            const state = i < full ? "full" : i < ghostTo && remaining > 0 ? "ghost" : "empty";
            const fresh = flash && i >= flash.from && i < flash.to ? "true" : undefined;
            return (
              <div
                key={`${i}-${fresh ? flash?.id : ""}`}
                className="xp-seg"
                data-state={state}
                data-fresh={fresh}
                style={fresh ? { animationDelay: `${(i - (flash?.from ?? 0)) * 45}ms` } : undefined}
              >
                {i === full && partial > 0 && (
                  <span className="xp-seg-part" style={{ width: `${Math.round(partial * 100)}%` }} />
                )}
              </div>
            );
          })}
        </div>

        <p className="mt-2 text-[13px]">
          {remaining > 0 ? (
            <span className="text-ether">
              {canLevelToday ? "Hoy puedes subir al nivel " + (game.level + 1) : `Hoy puedes ganar +${fmt.format(remaining)} XP`}
            </span>
          ) : game.today.frozen ? (
            <span className="text-dim">Día de baja: hoy no se gana ni se pierde XP</span>
          ) : (
            <span className="text-ok">Has ganado todo el XP de hoy</span>
          )}
          <span className="text-faint"> · faltan {fmt.format(needed - into)} para el nivel {game.level + 1}</span>
        </p>
      </div>
    </header>

      <div className="mt-1 grid grid-cols-2 gap-2">
        <div className="sys-panel px-3 py-2.5">
          <p className="sys-label">Racha</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className={`num text-2xl font-black ${game.streak > 0 ? "text-warn" : "text-faint"}`}>{game.streak}</span>
            <span className="text-sm text-dim">{game.streak === 1 ? "día" : "días"}</span>
            <span className="ml-auto font-display text-[12px] text-ether" title="Multiplicador de XP por racha">
              {mult(game.multiplier)}
            </span>
          </p>
          <p className="mt-0.5 text-xs text-faint">
            {tier ? `XP ${mult(tier.multiplier)} a los ${tier.days} días` : "Bonus máximo de XP"}
          </p>
        </div>
        <div className="sys-panel px-3 py-2.5">
          <p className="sys-label">Días de baja</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="num text-2xl font-black text-arc">{game.freezersLeft}</span>
            <span className="text-sm text-dim">de {FREEZERS_PER_MONTH} este mes</span>
          </p>
          <p className="mt-0.5 text-xs text-faint">Enfermo o lesionado: la racha no se rompe</p>
        </div>
      </div>
    </>
  );
}
