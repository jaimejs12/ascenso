"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { dayPlan } from "@/lib/plan";
import {
  MAX_MOVES_PER_WEEK,
  canMove,
  mondayOf,
  movesFrom,
  movesInWeek,
  weekWarnings,
  withMoves,
  type MoveKind,
} from "@/lib/plan/moves";
import { moveWorkout } from "@/lib/store/actions";
import { getBasePlan, useStore } from "@/lib/store/game-store";
import { addDays, formatDayEs, type DayKey } from "@/lib/time/madrid";

const RUN_NAME: Record<string, string> = {
  suave: "Rodaje suave",
  calidad: "Carrera de calidad",
  larga: "Tirada larga",
  test: "Test",
};

/** Hoja para mover el entreno (o la carrera) de un día a otro de la misma semana. */
export function MoveSheet({ from, today, onClose }: { from: DayKey; today: DayKey; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const plan = useStore((s) => s.plan);
  const completions = useStore((s) => s.completions);
  const src = dayPlan(plan, from);
  const [kind, setKind] = useState<MoveKind>(src.gym ? "gym" : "run");
  const [to, setTo] = useState<DayKey | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const moves = useMemo(() => movesFrom(completions), [completions]);
  const done = (day: DayKey, k: MoveKind) => completions.some((c) => c.day === day && c.key === k && c.done);
  const left = MAX_MOVES_PER_WEEK - movesInWeek(moves, from).length;

  const label = (day: DayKey, k: MoveKind) => {
    const p = dayPlan(plan, day);
    if (k === "gym") return p.gym?.name ?? null;
    return p.run ? (RUN_NAME[p.run.type] ?? "Carrera") : null;
  };

  const monday = mondayOf(from);
  const targets = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter((d) => d !== from && d >= today);

  const preview = useMemo(() => {
    if (!to) return null;
    const next = [...moves, { kind, from, to, at: "9999" }];
    return weekWarnings(withMoves(getBasePlan(), next), from);
  }, [to, moves, kind, from]);

  const what = label(from, kind);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
      aria-labelledby="move-title"
      className="m-0 mt-auto max-h-[90dvh] w-full max-w-none bg-transparent p-0 text-ink backdrop:bg-void/70 backdrop:backdrop-blur-sm open:animate-rise"
    >
      <div className="sys-panel mx-auto max-w-lg rounded-b-none px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-4">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-bright" aria-hidden="true" />
        <p className="sys-tag">[SISTEMA] MOVER ENTRENO</p>
        <h2 id="move-title" className="mt-2 font-display text-lg leading-snug">
          {what ?? "Nada que mover"} · {formatDayEs(from)}
        </h2>
        <p className="mt-1 text-sm text-dim">
          Dentro de la misma semana. Si el otro día también tiene {kind === "gym" ? "entreno" : "carrera"}, se
          intercambian. Contará para la racha el día en que lo hagas.
        </p>

        {src.gym && src.run && (
          <div className="mt-4 grid grid-cols-2 gap-1 border border-line p-1" role="radiogroup" aria-label="Qué mover">
            {(["gym", "run"] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k}
                onClick={() => {
                  setKind(k);
                  setTo(null);
                }}
                className={`flex h-10 items-center justify-center gap-1.5 text-sm ${kind === k ? "bg-arc text-void" : "text-dim"}`}
              >
                <Icon name={k === "gym" ? "barbell" : "run"} className="size-4" />
                {label(from, k)}
              </button>
            ))}
          </div>
        )}

        <ul className="mt-4 flex max-h-[38dvh] flex-col gap-1.5 overflow-y-auto" role="radiogroup" aria-label="A qué día">
          {targets.length === 0 && <li className="text-sm text-faint">No quedan días esta semana.</li>}
          {targets.map((d) => {
            const check = canMove(plan, moves, kind, from, d, today, done);
            const there = label(d, kind);
            const p = dayPlan(plan, d);
            const other = kind === "gym" ? label(d, "run") : label(d, "gym");
            return (
              <li key={d}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={to === d}
                  disabled={!check.ok}
                  onClick={() => setTo(d)}
                  className={`flex w-full items-center justify-between gap-3 border px-3 py-2.5 text-left ${
                    to === d ? "border-arc bg-arc/10" : "border-line bg-panel/60"
                  } disabled:opacity-45`}
                >
                  <span className="min-w-0">
                    <span className="block font-medium">{formatDayEs(d)}</span>
                    <span className="block text-xs text-faint">
                      {!check.ok
                        ? check.reason
                        : there
                          ? `${there} → pasa al ${formatDayEs(from).toLowerCase()}`
                          : other
                            ? `Ahora: ${other}`
                            : p.rest
                              ? "Ahora: descanso"
                              : "Libre"}
                    </span>
                  </span>
                  {there && check.ok && (
                    <span className="shrink-0 font-display text-[10px] tracking-[0.12em] text-ether">INTERCAMBIO</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        {preview && preview.length > 0 && (
          <ul className="mt-3 flex flex-col gap-1 text-sm text-warn" aria-live="polite">
            {preview.map((w) => (
              <li key={w}>⚠ {w}</li>
            ))}
          </ul>
        )}

        <p className="mt-3 text-xs text-faint">
          {left > 0
            ? `Te quedan ${left} ${left === 1 ? "cambio" : "cambios"} esta semana.`
            : "Ya no quedan cambios esta semana."}
        </p>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="h-12 w-28 border border-line-bright text-sm text-dim"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!to || busy}
            onClick={async () => {
              if (!to) return;
              setBusy(true);
              await moveWorkout(kind, from, to);
              ref.current?.close();
            }}
            className="h-12 flex-1 bg-arc font-display text-[12px] tracking-[0.14em] text-void disabled:bg-panel-2 disabled:text-faint"
          >
            {preview && preview.length > 0 ? "MOVER IGUALMENTE" : "MOVER"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
