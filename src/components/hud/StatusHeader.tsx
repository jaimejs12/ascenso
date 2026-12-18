"use client";

import { RANKS } from "@/lib/game/config";
import type { GameState } from "@/lib/game/engine";
import { Icon } from "@/components/ui/Icon";

const fmt = new Intl.NumberFormat("es-ES");

/** Cabecera fija: rango, nivel, barra de XP, racha y congeladores. */
export function StatusHeader({ game }: { game: GameState }) {
  const rank = RANKS.find((r) => r.id === game.rank) ?? RANKS[0];
  const pct = Math.round(game.progress.ratio * 100);
  const toNext = game.progress.needed - game.progress.into;

  return (
    <header className="sticky top-0 z-30 -mx-4 bg-void/85 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+10px)] backdrop-blur-md">
      <div className="flex items-center gap-3">
        <div
          className="grid size-12 shrink-0 place-items-center rounded-xl border border-ether/50 bg-ether-soft/30 text-2xl font-bold text-ether shadow-sys"
          aria-label={`Rango ${rank.id}`}
        >
          {rank.id}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="num text-2xl font-semibold">Nv. {game.level}</span>
            <span className="truncate text-sm text-dim">{rank.title}</span>
          </div>
          <div
            className="relative mt-1.5 h-2.5 overflow-hidden rounded-full bg-panel-2"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={game.progress.needed}
            aria-valuenow={game.progress.into}
            aria-label="Experiencia hacia el siguiente nivel"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-arc to-ether transition-[width] duration-700 ease-out"
              style={{ width: `${pct}%` }}
            />
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
              <div className="h-full w-1/3 animate-scan bg-gradient-to-r from-transparent via-white/15 to-transparent" />
            </div>
          </div>
          <p className="num mt-1 text-xs text-dim">
            {fmt.format(game.progress.into)} / {fmt.format(game.progress.needed)} XP · faltan {fmt.format(toNext)}
          </p>
        </div>
      </div>

      <div className="mt-3 flex gap-2 text-sm">
        <Chip icon="flame" tone={game.streak > 0 ? "text-warn" : "text-faint"} label="Racha">
          {game.streak} {game.streak === 1 ? "día" : "días"}
        </Chip>
        <Chip icon="spark" tone="text-ether" label="Multiplicador">
          ×{game.multiplier.toFixed(2).replace(/\.?0+$/, "")}
        </Chip>
        <Chip icon="snow" tone="text-arc" label="Congeladores este mes">
          {game.freezersLeft}
        </Chip>
        <Chip icon="spark" tone="text-dim" label="Experiencia total">
          {fmt.format(game.totalXp)}
        </Chip>
      </div>
    </header>
  );
}

function Chip({
  icon,
  tone,
  label,
  children,
}: {
  icon: Parameters<typeof Icon>[0]["name"];
  tone: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className="num flex h-8 items-center gap-1.5 rounded-lg border border-line bg-panel px-2.5"
      aria-label={label}
      title={label}
    >
      <Icon name={icon} className={`size-4 ${tone}`} />
      {children}
    </span>
  );
}
