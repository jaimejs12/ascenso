"use client";

import { useState } from "react";
import { FREEZERS_PER_MONTH, RANKS, type RankId } from "@/lib/game/config";
import { nextStreakTier, remainingTodayXp, type GameState } from "@/lib/game/engine";
import { daysToNextRank } from "@/lib/game/ascension";
import { activeTitle } from "@/lib/game/unlocks";
import { RankEmblem } from "@/components/rank/RankEmblem";
import { PanelAvatar } from "@/components/panels/Panels";
import { useAvatar } from "@/lib/game/use-panels";
import { powerFor } from "@/lib/game/power";
import { startVision, useDisplayRank } from "@/lib/rank/display";
import { usePower } from "@/lib/rank/use-power";
import { useStore } from "@/lib/store/game-store";

const fmt = new Intl.NumberFormat("es-ES");
const mult = (n: number) => `×${String(Math.round(n * 100) / 100).replace(".", ",")}`;
const SEGMENTS = 20;
/** El emblema crece con el rango (las alas de B/A/S lo ensanchan aún más). */
const EMBLEM_SIZE: Record<RankId, number> = { E: 48, D: 50, C: 54, B: 52, A: 56, S: 56 };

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
  const shownRank = useDisplayRank(game.rank);
  const shownInfo = RANKS.find((r) => r.id === shownRank) ?? RANKS[0];
  const power = usePower(game);
  const shownPower = power ? (shownRank === game.rank ? power.now : powerFor(power.statSum, shownRank)) : 0;
  const title = activeTitle(useStore((s) => s.profile?.title ?? null), game.level);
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
  const avatar = useAvatar(game);

  return (
    <>
    <header className="sticky top-0 z-30 -mx-4 bg-void/90 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+10px)] backdrop-blur-md">
      <div className="relative">
      <div className="status-aura" aria-hidden="true" />
      <div className="sys-panel px-4 pb-3.5 pt-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            {avatar ? (
              <span className="relative shrink-0">
                <PanelAvatar p={avatar} size={54} className="header-avatar" />
                <RankEmblem rank={shownRank} size={24} className="absolute -bottom-2 -right-2.5" />
              </span>
            ) : (
              <RankEmblem rank={shownRank} size={EMBLEM_SIZE[shownRank]} className="shrink-0" />
            )}
            <div>
              <p className="sys-label">Nivel</p>
              <p className="num font-display text-[36px] leading-[0.9] text-ink">{game.level}</p>
            </div>
            <div className="min-w-0">
              <p className="whitespace-nowrap font-display text-[11px] tracking-[0.12em] text-ether">RANGO {shownInfo.id}</p>
              <p className="truncate text-sm text-dim">{title.name}</p>
              {power && (
                <p className="num mt-0.5 whitespace-nowrap font-display text-[11px] tracking-[0.08em] text-arc" title="Poder: estadísticas × rango">
                  PODER {fmt.format(shownPower)}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-baseline justify-between">
          <span className="sys-label">Experiencia</span>
          <div className="relative">
            {flash && flash.delta > 0 && (
              <span
                key={flash.id}
                className="xp-float pointer-events-none absolute bottom-full right-0 font-display text-sm text-arc drop-shadow-[0_0_8px_rgb(var(--glow-rgb))]"
                aria-hidden="true"
              >
                +{fmt.format(flash.delta)}
              </span>
            )}
            <p className="num whitespace-nowrap font-display text-[11px] text-dim">
              {fmt.format(into)}
              <span className="text-faint">/{fmt.format(needed)}</span>
            </p>
          </div>
        </div>
        <div
          className="mt-1.5 grid gap-[3px]"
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
        <RankLine game={game} />
      </div>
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

/** Lo siguiente siempre a la vista: cuenta atrás, prueba disponible o en curso. */
function RankLine({ game }: { game: GameState }) {
  const next = game.nextRank;
  if (!next) return null;
  const t = game.trial?.target === next.id ? game.trial : null;
  let text: string;
  let tone = "text-dim";
  if (t?.status === "active") {
    text = `Prueba de ascenso a rango ${next.id}: día ${t.days.length} de 7`;
    tone = "text-arc";
  } else if (next.eligible) {
    text = `Prueba de ascenso a rango ${next.id} disponible`;
    tone = "text-arc";
  } else {
    const days = daysToNextRank(game);
    text = days
      ? `Prueba de rango ${next.id} en ~${days} ${days === 1 ? "día" : "días"} a tu ritmo (nivel ${next.minLevel})`
      : `Prueba de rango ${next.id} al llegar al nivel ${next.minLevel}`;
  }
  return (
    <p className={`mt-1.5 flex items-center gap-1.5 border-t border-line pt-1.5 text-[12px] ${tone}`}>
      <span className="font-display text-[9px] tracking-[0.14em] text-faint">SIGUIENTE</span>
      <span className="min-w-0 flex-1">{text}</span>
      <button
        type="button"
        onClick={() => startVision(next.id)}
        className="shrink-0 font-display text-[9px] tracking-[0.12em] text-arc"
        aria-label={`Ver cómo serías en rango ${next.id}`}
      >
        VER
      </button>
    </p>
  );
}
