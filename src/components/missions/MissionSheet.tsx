"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { MissionStatus } from "@/lib/game/engine";
import { habitValueMeetsTarget } from "@/lib/game/missions";
import type { CompletionValue } from "@/lib/game/types";
import { dayPlan, plannedSets, type Plan } from "@/lib/plan";
import type { DayKey } from "@/lib/time/madrid";
import { missionIcon } from "./MissionCard";

interface Props {
  status: MissionStatus;
  day: DayKey;
  plan: Plan;
  onClose: () => void;
  onSave: (done: boolean, value: CompletionValue | null) => void;
}

/** Hoja inferior con el detalle y el registro de una misión. */
export function MissionSheet({ status, day, plan, onClose, onSave }: Props) {
  const { mission, completion, done } = status;
  const ref = useRef<HTMLDialogElement>(null);
  const h = mission.habit;

  const [count, setCount] = useState(completion?.value?.count ?? 0);
  const [bedtime, setBedtime] = useState(completion?.value?.bedtime ?? h?.bedtime ?? "00:00");
  const [hours, setHours] = useState(completion?.value?.hoursSlept ?? 7.5);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const p = dayPlan(plan, day);
  const week = p.week;

  const saveValue = () => {
    if (!h) return;
    if (h.input === "count") {
      const value = { count };
      onSave(habitValueMeetsTarget(h, value), value);
    } else if (h.input === "sleep") {
      const value = { bedtime, hoursSlept: hours };
      onSave(true, value);
    }
  };

  const sleepOk = h?.input === "sleep" ? habitValueMeetsTarget(h, { bedtime }) : true;

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
      className="m-0 mt-auto max-h-[88dvh] w-full max-w-none bg-transparent p-0 text-ink backdrop:bg-void/70 backdrop:backdrop-blur-sm open:animate-rise"
    >
      <div className="sys-panel mx-auto max-w-lg rounded-b-none px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-4">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-bright" aria-hidden="true" />
        <p className="sys-tag">[SISTEMA] MISIÓN</p>
        <div className="mt-2 flex items-start gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-[3px] border border-line-bright bg-deep text-arc">
            <Icon name={missionIcon(mission)} className="size-7" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-lg leading-snug">{mission.title}</h2>
            <p className="text-dim">{mission.subtitle}</p>
          </div>
        </div>

        <div className="mt-5 max-h-[50dvh] overflow-y-auto">
          {mission.kind === "gym" && p.gym && week && (
            <>
              <p className="mb-2 text-sm text-dim">
                Semana {week.n} · {p.blockName}
                {week.gymNote ? ` · ${week.gymNote}` : ""}
              </p>
              <ol className="divide-y divide-line">
                {p.gym.exercises.map((ex) => {
                  const reps = ex.repsByBlock?.[String(week.block)] ?? ex.reps;
                  return (
                    <li key={ex.id} className="flex items-baseline justify-between gap-3 py-2.5">
                      <span className="min-w-0">
                        <span className="block font-medium">{ex.name}</span>
                        <span className="text-xs text-faint">
                          RIR {ex.rir.replace("RIR ", "")} · descanso{" "}
                          {ex.restSec[0] === 0 ? "superserie" : `${Math.round(ex.restSec[0] / 60 * 10) / 10}′`}
                        </span>
                      </span>
                      <span className="num shrink-0 text-ink">
                        {plannedSets(plan, week, ex.sets, ex.star)} × {reps[0]}–{reps[1]}
                        {ex.perSide ? " /pierna" : ""}
                      </span>
                    </li>
                  );
                })}
              </ol>
              <p className="mt-3 text-sm text-faint">El registro serie a serie llega en la Fase 2.</p>
            </>
          )}

          {mission.kind === "run" && p.run && (
            <p className="text-lg">{p.run.desc}</p>
          )}

          {mission.kind === "recovery" && (
            <p className="text-dim">
              Esta misión se completa sola. Descansar también es parte del plan: no hace falta entrenar
              para mantener la racha.
            </p>
          )}

          {h?.input === "count" && (
            <div className="flex flex-col items-center gap-4 py-2">
              <div className="flex items-center gap-5">
                <StepButton label="Restar" onClick={() => setCount((c) => Math.max(0, c - 1))}>−</StepButton>
                <output className="num w-28 text-center text-6xl font-semibold" aria-live="polite">
                  {count}
                </output>
                <StepButton label="Sumar" onClick={() => setCount((c) => c + 1)}>+</StepButton>
              </div>
              <p className="num text-dim">
                Objetivo: {h.target}
                {h.id === "agua" ? " vasos de 250 ml" : ""}
              </p>
              <div className="flex gap-2">
                {(h.id === "agua" ? [2] : [5, 10]).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCount((c) => c + n)}
                    className="num h-11 rounded-[3px] border border-line px-4 text-dim active:scale-95"
                  >
                    +{n}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCount(h.target ?? 1)}
                  className="h-11 rounded-[3px] border border-arc/50 px-4 text-arc active:scale-95"
                >
                  Objetivo
                </button>
              </div>
            </div>
          )}

          {h?.input === "sleep" && (
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-sm text-dim">Me acosté a las</span>
                <input
                  type="time"
                  value={bedtime}
                  onChange={(e) => setBedtime(e.target.value)}
                  className="num h-14 rounded-[3px] border border-line bg-deep px-3 text-xl outline-none focus:border-arc"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm text-dim">Horas dormidas</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={14}
                  step={0.25}
                  value={hours}
                  onChange={(e) => setHours(Number(e.target.value))}
                  className="num h-14 rounded-[3px] border border-line bg-deep px-3 text-xl outline-none focus:border-arc"
                />
              </label>
              <p className={`col-span-2 text-sm ${sleepOk ? "text-ok" : "text-warn"}`}>
                {sleepOk
                  ? `Dentro de tu hora (${h.bedtime} ± ${h.toleranceMin} min).`
                  : `Más tarde de tu hora (${h.bedtime} + ${h.toleranceMin} min): se guarda, pero no cuenta como cumplida.`}
              </p>
            </div>
          )}
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="h-14 flex-1 rounded-[3px] border border-line text-dim active:scale-[0.98]"
          >
            Cerrar
          </button>
          {!mission.auto &&
            (h && h.input !== "check" ? (
              <button
                type="button"
                onClick={() => {
                  saveValue();
                  ref.current?.close();
                }}
                className="h-14 flex-[2] rounded-[3px] bg-arc font-semibold text-void shadow-sys active:scale-[0.98]"
              >
                Guardar
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onSave(!done, null);
                  ref.current?.close();
                }}
                className={`h-14 flex-[2] rounded-[3px] font-semibold active:scale-[0.98] ${
                  done ? "border border-bad/50 text-bad" : "bg-arc text-void shadow-sys"
                }`}
              >
                {done ? "Desmarcar" : "Completar misión"}
              </button>
            ))}
        </div>
      </div>
    </dialog>
  );
}

function StepButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-16 place-items-center rounded-[3px] border border-line-bright bg-deep text-3xl text-arc active:scale-90"
    >
      {children}
    </button>
  );
}
