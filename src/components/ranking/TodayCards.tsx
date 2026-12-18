"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Icon } from "@/components/ui/Icon";
import { EVENT_XP } from "@/lib/game/events";
import type { GameState } from "@/lib/game/engine";
import { standings } from "@/lib/game/rivals";

const fmt = new Intl.NumberFormat("es-ES");

/** Tu puesto y a quién tienes delante. */
export function RankingCard({ game }: { game: GameState }) {
  const info = useMemo(() => {
    const e = standings(game.days, game.today.day);
    const me = e.find((x) => x.isUser)!;
    return { me, above: e[me.position - 2] ?? null };
  }, [game]);
  const { me, above } = info;
  return (
    <Link href="/ranking" className="sys-panel mt-4 flex items-center gap-3 px-4 py-3 active:scale-[0.99]">
      <span className="num font-display text-2xl text-arc">#{me.position}</span>
      <span className="min-w-0 flex-1 text-sm">
        <span className="block font-display text-[10px] tracking-[0.12em] text-faint">CLASIFICACIÓN</span>
        {above ? (
          <span className="block truncate">
            <span className="num font-bold text-warn">{fmt.format(above.xp - me.xp + 1)} XP</span> para pasar a {above.name}
          </span>
        ) : (
          <span className="block font-bold text-warn">Eres el nº 1 de la temporada</span>
        )}
      </span>
      <Icon name="trophy" className="size-5 text-faint" />
    </Link>
  );
}

/** Mazmorra de la semana con su progreso. */
export function EventCard({ game }: { game: GameState }) {
  const ev = game.event;
  const done = ev.doneOn !== null;
  const pct = Math.min(1, ev.progress / ev.target);
  return (
    <section
      className={`sys-panel mt-4 px-4 py-3 ${done ? "border-ok/50" : ""}`}
      aria-label={`Mazmorra de la semana: ${ev.def.name}`}
    >
      <div className="flex items-start gap-3">
        <Icon name="spark" className={`mt-0.5 size-5 shrink-0 ${done ? "text-ok" : "text-ether"}`} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-[10px] tracking-[0.12em] text-faint">MAZMORRA DE LA SEMANA</p>
          <p className="font-bold">{ev.def.name}</p>
          <p className="text-sm text-dim">{ev.def.desc}</p>
        </div>
        <span className={`num shrink-0 font-display text-[12px] ${done ? "text-ok" : "text-ether"}`}>
          {done ? "✓ " : ""}+{EVENT_XP} XP
        </span>
      </div>
      <div className="mt-2.5 flex items-center gap-2">
        <div className="h-1.5 flex-1 bg-panel-2" aria-hidden="true">
          <div className={`h-full ${done ? "bg-ok" : "bg-ether"}`} style={{ width: `${pct * 100}%` }} />
        </div>
        <span className="num text-xs text-faint">
          {Math.min(ev.progress, ev.target)}/{ev.target}
        </span>
      </div>
    </section>
  );
}
