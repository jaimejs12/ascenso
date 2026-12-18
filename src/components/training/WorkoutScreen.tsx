"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { playFx } from "@/lib/feedback/fx";
import { LOCAL_MODE } from "@/lib/local-mode";
import { pushNotice } from "@/lib/feedback/notices";
import { dayPlan, type Plan, type PlanExercise, type PlanSession, type PlanWeek } from "@/lib/plan";
import { recordMission } from "@/lib/store/actions";
import { useStore } from "@/lib/store/game-store";
import { useMadridToday } from "@/lib/store/use-game";
import { asDayKey, formatDayEs, type DayKey } from "@/lib/time/madrid";
import {
  detectRecords,
  exerciseTarget,
  fmtKg,
  lastSession,
  loadIncrement,
  prefillSets,
  suggestLoad,
  type SetDraft,
  type Suggestion,
} from "@/lib/training/logic";
import { startRest, stopRest } from "@/lib/training/rest-timer";
import { deleteSet, getLogs, newId, saveSet, useLogs } from "@/lib/training/store";
import type { SetLog } from "@/lib/training/types";

function parseDay(raw: string | null): DayKey | null {
  try {
    return raw ? asDayKey(raw) : null;
  } catch {
    return null;
  }
}

export function WorkoutScreen() {
  const today = useMadridToday();
  const day = parseDay(useSearchParams().get("d")) ?? today;
  const plan = useStore((s) => s.plan);
  const gymDone = useStore((s) => s.completions.some((c) => c.day === day && c.key === "gym" && c.done));
  const logsReady = useLogs((s) => s.ready);
  const sets = useLogs((s) => s.sets);
  const router = useRouter();
  const p = dayPlan(plan, day);

  if (!p.gym || !p.week) {
    return (
      <main className="pt-8">
        <p className="sys-tag">[SISTEMA] ENTRENO</p>
        <h1 className="mt-2 font-display text-2xl">Sin gimnasio</h1>
        <p className="mt-2 text-dim">El {formatDayEs(day).toLowerCase()} no hay sesión de gimnasio en el plan.</p>
        <Link href="/" className="mt-6 inline-block text-arc underline">
          Volver a Hoy
        </Link>
      </main>
    );
  }

  // En local (pruebas) se puede registrar cualquier día; en producción, los futuros son solo vista previa.
  const preview = day > today && !LOCAL_MODE;
  const session = p.gym;
  const week = p.week;
  const todaySets = sets.filter((s) => s.day === day && s.sessionId === session.id && !s.deleted);
  const totalPlanned = session.exercises.reduce((acc, ex) => acc + exerciseTarget(plan, week, ex).sets, 0);
  const doneCount = todaySets.filter((s) => (s.reps ?? 0) > 0).length;

  const finish = async () => {
    stopRest();
    if (!gymDone) await recordMission(day, { key: "gym", title: session.name }, true);
    router.push("/");
  };

  return (
    <main className="pb-6 pt-6">
      <header>
        <p className="sys-tag">[SISTEMA] ENTRENO · {formatDayEs(day)}</p>
        <h1 className="mt-2 font-display text-3xl leading-none">{session.name}</h1>
        <p className="mt-2 text-dim">
          Semana {week.n} · {p.blockName}
          {week.gymNote ? ` · ${week.gymNote}` : ""}
        </p>
        <div className="mt-4 flex items-center gap-3">
          <div className="h-2 flex-1 bg-panel-2" aria-hidden="true">
            <div
              className="h-full bg-arc shadow-[0_0_10px_var(--color-arc)] transition-[width] duration-500"
              style={{ width: `${Math.min(100, (doneCount / Math.max(1, totalPlanned)) * 100)}%` }}
            />
          </div>
          <span className="num text-sm text-dim">
            {doneCount} / {totalPlanned} series
          </span>
        </div>
      </header>

      {preview && (
        <p className="sys-panel mt-5 px-4 py-3 text-sm text-dim">
          Vista previa: podrás registrar las series el {formatDayEs(day).toLowerCase()}. Así sabes qué toca y con
          qué peso empezar.
        </p>
      )}

      {!logsReady ? (
        <p className="sys-tag mt-10 animate-pulse">[SISTEMA] Cargando registros…</p>
      ) : (
        <ol className="mt-6 flex flex-col gap-4">
          {session.exercises.map((ex, i) => (
            <ExerciseBlock
              key={ex.id}
              plan={plan}
              week={week}
              session={session}
              exercise={ex}
              next={session.exercises[i + 1] ?? null}
              day={day}
              logs={sets}
              readOnly={preview}
            />
          ))}
        </ol>
      )}

      <p className="mt-6 text-sm text-dim">
        ¿Dolor (no agujetas) o molestia rara? Para: no se entrena lesionado. Vuelve a Hoy y marca el día como día de
        baja; la racha no se rompe.
      </p>

      {!preview && (
      <button
        type="button"
        onClick={() => void finish()}
        className="mt-6 h-14 w-full bg-arc font-display text-sm tracking-[0.12em] text-void shadow-sys active:scale-[0.98]"
      >
        {gymDone ? "VOLVER A HOY" : doneCount >= totalPlanned ? "TERMINAR ENTRENO" : "TERMINAR AQUÍ"}
      </button>
      )}
    </main>
  );
}

const KIND_TONE: Record<Suggestion["kind"], string> = {
  first: "text-dim",
  up: "text-ok",
  same: "text-arc",
  down: "text-warn",
  deload: "text-ether",
};

function ExerciseBlock({
  plan,
  week,
  session,
  exercise: ex,
  next,
  day,
  logs,
  readOnly,
}: {
  readOnly: boolean;
  plan: Plan;
  week: PlanWeek;
  session: PlanSession;
  exercise: PlanExercise;
  next: PlanExercise | null;
  day: DayKey;
  logs: SetLog[];
}) {
  const target = exerciseTarget(plan, week, ex);
  const last = useMemo(() => lastSession(logs, ex.id, day), [logs, ex.id, day]);
  const suggestion = suggestLoad(target, last, loadIncrement(plan, session, ex));
  const prefill = prefillSets(target, last, suggestion);
  const logged = new Map(
    logs.filter((s) => s.day === day && s.exerciseId === ex.id && !s.deleted).map((s) => [s.setIndex, s]),
  );
  const rows = Math.max(target.sets, ...logged.keys());
  const complete = [...logged.values()].filter((s) => (s.reps ?? 0) > 0).length >= target.sets;

  return (
    <li className={`sys-panel sys-accent px-4 pb-3 pt-4 ${complete ? "[--accent:var(--color-ok)]" : "[--accent:var(--color-arc)]"}`}>
      <div className="flex items-start justify-between gap-3 pl-1">
        <div className="min-w-0">
          <h2 className="text-lg font-black leading-tight">
            {ex.star && <span className="text-ether">★ </span>}
            {ex.name}
          </h2>
          <p className="num mt-0.5 text-sm text-dim">
            {target.sets} × {target.reps[0]}–{target.reps[1]}
            {ex.perSide ? " por lado" : ""} · {target.rir} ·{" "}
            {target.restSec === 0 ? "superserie" : `descanso ${Math.round((target.restSec / 60) * 10) / 10}′`}
          </p>
        </div>
        {complete && <Icon name="check" className="size-6 shrink-0 text-ok" />}
      </div>

      <p className={`mt-2 pl-1 text-sm ${KIND_TONE[suggestion.kind]}`}>{suggestion.text}</p>
      {last.length > 0 && (
        <p className="num mt-1 pl-1 text-xs text-faint">
          Última vez ({formatDayEs(last[0].day)}):{" "}
          {last.map((s) => `${s.weightKg ? fmtKg(s.weightKg).replace(" kg", "") : "PC"}×${s.reps}`).join(" · ")}
        </p>
      )}

      <div className="mt-3 grid grid-cols-[2rem_1fr_1fr_3rem] items-center gap-x-2 gap-y-2 text-center">
        <span className="sys-label">Serie</span>
        <span className="sys-label">Kg</span>
        <span className="sys-label">Reps</span>
        <span />
        {Array.from({ length: rows }, (_, i) => (
          <SetRow
            // Clave con el prellenado: si cambias el peso de la serie anterior, esta se actualiza.
            key={`${ex.id}-${i + 1}-${logged.get(i + 1)?.id ?? `new-${draftFor(i, prefill, logged).weightKg ?? ""}`}`}
            index={i + 1}
            logged={logged.get(i + 1) ?? null}
            draft={draftFor(i, prefill, logged)}
            onSave={async (weightKg, reps, prev) => {
              const saved = await saveSet({
                id: prev?.id ?? newId(),
                day,
                sessionId: session.id,
                exerciseId: ex.id,
                exerciseName: ex.name,
                setIndex: i + 1,
                weightKg,
                reps,
                rir: null,
                deleted: false,
              });
              if (prev) return; // edición: sin descanso ni avisos
              const records = detectRecords(getLogs().sets, saved);
              if (records.length > 0) {
                playFx("record");
                pushNotice(
                  { tone: "ether", title: "Nuevo récord", body: `${ex.name} · ${records.map((r) => r.text).join(" · ")}` },
                  4200,
                );
              } else {
                playFx("complete");
              }
              const lastOfExercise = i + 1 >= target.sets;
              if (target.restSec > 0) {
                const label = lastOfExercise ? (next ? `Ahora: ${next.name}` : "Último ejercicio hecho") : `${ex.name} · serie ${i + 2}`;
                if (!(lastOfExercise && !next)) startRest(target.restSec, label);
              }
            }}
            onUndo={(id) => void deleteSet(id)}
            readOnly={readOnly}
          />
        ))}
      </div>
    </li>
  );
}

/** Prellenado de la serie i: si ya hiciste la anterior hoy, sigue con su peso. */
function draftFor(i: number, prefill: SetDraft[], logged: Map<number, SetLog>): SetDraft {
  const base = prefill[i] ?? prefill[prefill.length - 1] ?? { weightKg: null, reps: null };
  const prev = logged.get(i);
  if (prev && prev.weightKg !== base.weightKg) return { weightKg: prev.weightKg, reps: prev.reps };
  return base;
}

function toNum(text: string): number | null {
  const v = Number(text.replace(",", ".").trim());
  return text.trim() !== "" && Number.isFinite(v) && v >= 0 ? v : null;
}
const show = (v: number | null) => (v === null ? "" : String(v).replace(".", ","));

function SetRow({
  index,
  logged,
  draft,
  onSave,
  onUndo,
  readOnly,
}: {
  readOnly: boolean;
  index: number;
  logged: SetLog | null;
  draft: { weightKg: number | null; reps: number | null };
  onSave: (weightKg: number | null, reps: number, prev: SetLog | null) => Promise<void>;
  onUndo: (id: string) => void;
}) {
  const [w, setW] = useState(show(logged ? logged.weightKg : draft.weightKg));
  const [r, setR] = useState(show(logged ? logged.reps : draft.reps));
  const done = logged !== null;
  const reps = toNum(r);
  const valid = reps !== null && reps > 0 && Number.isInteger(reps);

  const commitEdit = () => {
    if (!logged || !valid) return;
    const weight = toNum(w);
    if (weight !== logged.weightKg || reps !== logged.reps) void onSave(weight, reps, logged);
  };

  const input = `num h-12 w-full border bg-deep text-center text-lg outline-none focus:border-arc ${
    done ? "border-ok/40 text-ok" : "border-line text-ink"
  }`;

  return (
    <>
      <span className={`num font-display text-sm ${done ? "text-ok" : "text-faint"}`}>{index}</span>
      <input
        aria-label={`Kilos serie ${index}`}
        inputMode="decimal"
        placeholder="—"
        value={w}
        readOnly={readOnly}
        onChange={(e) => setW(e.target.value)}
        onBlur={commitEdit}
        className={input}
      />
      <input
        aria-label={`Repeticiones serie ${index}`}
        inputMode="numeric"
        placeholder="—"
        value={r}
        readOnly={readOnly}
        onChange={(e) => setR(e.target.value.replace(/\D/g, ""))}
        onBlur={commitEdit}
        className={input}
      />
      <button
        type="button"
        disabled={readOnly || (!done && !valid)}
        aria-pressed={done}
        aria-label={done ? `Deshacer serie ${index}` : `Registrar serie ${index}`}
        onClick={() => (done ? onUndo(logged.id) : valid && void onSave(toNum(w), reps, null))}
        className={`grid size-12 place-items-center border-2 transition active:scale-90 disabled:opacity-40 ${
          done ? "border-ok bg-ok text-void" : "border-line-bright bg-deep text-arc/60"
        }`}
      >
        <Icon name="check" className="size-6" strokeWidth={2.4} />
      </button>
    </>
  );
}
