"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { MuscleMap } from "@/components/training/MuscleMap";
import { MoveSheet } from "@/components/missions/MoveSheet";
import type { Completion } from "@/lib/game/types";
import { MAX_MOVES_PER_WEEK, movesFrom, movesInWeek } from "@/lib/plan/moves";
import { undoMove } from "@/lib/store/actions";
import { missionIcon } from "@/components/missions/MissionCard";
import { buildMissions } from "@/lib/game/missions";
import { dayPlan } from "@/lib/plan";
import { useStore } from "@/lib/store/game-store";
import { useGame } from "@/lib/store/use-game";
import { addDays, formatDayEs, isoWeekday, type DayKey } from "@/lib/time/madrid";

/** Semana actual (o siguientes) con lo que toca cada día y cómo fue. */
export function WeekScreen({ initialOffset = 0 }: { initialOffset?: number }) {
  const game = useGame();
  const plan = useStore((s) => s.plan);
  const habits = useStore((s) => s.habits);
  const completions = useStore((s) => s.completions);
  const [offset, setOffset] = useState(initialOffset);
  const [moveFrom, setMoveFrom] = useState<DayKey | null>(null);
  if (!game) return null;

  const today = game.today.day;
  const monday = addDays(today, 1 - isoWeekday(today) + offset * 7);
  const days: DayKey[] = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const week = dayPlan(plan, monday).week;

  return (
    <div className="pt-[calc(env(safe-area-inset-top)+16px)]">
      <div className="flex items-center justify-between">
        <div>
          <p className="sys-tag">[SISTEMA] CALENDARIO</p>
          <h1 className="mt-2 font-display text-2xl">
            {week ? `Semana ${week.n}` : "Fuera del plan"}
          </h1>
          {week && (
            <p className="text-sm text-dim">
              {plan.blocks.find((b) => b.id === week.block)?.name}
              {week.deload ? " · descarga" : week.blockWeek ? ` · semana ${week.blockWeek} del bloque` : ""}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <NavBtn label="Semana anterior" onClick={() => setOffset((o) => o - 1)}>‹</NavBtn>
          <NavBtn label="Semana siguiente" onClick={() => setOffset((o) => o + 1)}>›</NavBtn>
        </div>
      </div>
      {week?.gymNote && <p className="mt-3 text-sm text-dim">{week.gymNote}</p>}

      <MuscleMap from={monday} to={addDays(monday, 6)} />

      <WeekMoves monday={monday} today={today} completions={completions} />

      <ol className="mt-5 flex flex-col gap-3">
        {days.map((d) => {
          const summary = game.days.find((x) => x.day === d);
          const missions = summary?.missions.map((m) => m.mission) ?? buildMissions(plan, habits, d);
          const main = missions.filter((m) => m.kind !== "habit");
          const isToday = d === today;
          const past = d < today;
          let state: { text: string; cls: string } | null = null;
          if (summary && past) {
            state = summary.frozen
              ? { text: "Congelado", cls: "text-arc" }
              : summary.perfect
                ? { text: "Perfecto", cls: "text-ether" }
                : summary.qualifies
                  ? { text: "Cumplido", cls: "text-ok" }
                  : { text: `Fallado · −${summary.penaltyXp} XP`, cls: "text-bad" };
          }
          return (
            <li
              key={d}
              className={`sys-panel p-4 ${isToday ? "shadow-sys-strong" : ""} ${past && !isToday ? "opacity-80" : ""}`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-semibold">
                  {formatDayEs(d)}
                  {isToday && <span className="ml-2 text-xs text-arc">HOY</span>}
                </p>
                {plan.moved?.[d] && <span className="text-[10px] tracking-[0.12em] text-ether">MOVIDO</span>}
                {state && <span className={`text-xs ${state.cls}`}>{state.text}</span>}
                {summary && isToday && (
                  <span className="num text-xs text-dim">
                    {summary.requiredDone}/{summary.requiredTotal}
                  </span>
                )}
              </div>
              <ul className="mt-2 flex flex-col gap-1.5">
                {main.length === 0 && <li className="text-sm text-dim">Solo misiones fijas</li>}
                {main.map((m) => (
                  <li key={m.key} className="flex items-center gap-2 text-sm">
                    <Icon name={missionIcon(m)} className="size-4 shrink-0 text-arc" />
                    <span className="whitespace-nowrap">{m.title}</span>
                    <span className="truncate text-faint">· {m.subtitle}</span>
                  </li>
                ))}
              </ul>
              {d >= today &&
                isoWeekday(d) < 7 &&
                !summary?.frozen &&
                main.some((m) => (m.kind === "gym" || m.kind === "run") && !completions.some((c) => c.day === d && c.key === m.key && c.done)) && (
                  <button
                    type="button"
                    onClick={() => setMoveFrom(d)}
                    className="mt-2 text-xs text-arc underline underline-offset-2"
                  >
                    Mover a otro día
                  </button>
                )}
            </li>
          );
        })}
      </ol>
      {moveFrom && <MoveSheet from={moveFrom} today={today} onClose={() => setMoveFrom(null)} />}
    </div>
  );
}

function NavBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-[3px] border border-line text-2xl text-dim active:scale-90"
    >
      {children}
    </button>
  );
}

/** Cambios de día de la semana mostrada, con deshacer del último. */
function WeekMoves({ monday, today, completions }: { monday: DayKey; today: DayKey; completions: Completion[] }) {
  const moves = movesInWeek(movesFrom(completions), monday);
  if (moves.length === 0) return null;
  const last = moves[moves.length - 1];
  const doneOn = (d: DayKey) => completions.some((c) => c.day === d && c.key === last.kind && c.done);
  const canUndo = last.from >= today && last.to >= today && !doneOn(last.from) && !doneOn(last.to);
  return (
    <div className="mt-4 border border-ether/40 bg-ether-soft/10 px-4 py-3 text-sm">
      <p className="text-ether">
        Cambios esta semana: {moves.length}/{MAX_MOVES_PER_WEEK}
      </p>
      <ul className="mt-1 text-dim">
        {moves.map((m) => (
          <li key={`${m.kind}${m.from}${m.to}`}>
            {m.kind === "gym" ? "Gimnasio" : "Carrera"}: {formatDayEs(m.from)} ⇄ {formatDayEs(m.to)}
          </li>
        ))}
      </ul>
      {canUndo && (
        <button type="button" onClick={() => void undoMove(last)} className="mt-2 text-xs text-arc underline underline-offset-2">
          Deshacer el último cambio
        </button>
      )}
    </div>
  );
}
