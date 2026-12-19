"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useStore } from "@/lib/store/game-store";
import { formatDayEs, type DayKey } from "@/lib/time/madrid";
import { e1rm, exerciseHistory, fmtKg, formatDuration, formatPace, runsWithPace } from "@/lib/training/logic";
import { useLogs } from "@/lib/training/store";
import { BodySection } from "@/components/body/BodySection";
import { LineChart } from "./LineChart";

const short = (d: DayKey) => formatDayEs(d).replace(/^\S+\s/, "");
const kg1 = (v: number) => fmtKg(Math.round(v * 2) / 2);

export function ProgressScreen() {
  const plan = useStore((s) => s.plan);
  const sets = useLogs((s) => s.sets);
  const runs = useLogs((s) => s.runs);
  const ready = useLogs((s) => s.ready);

  // Ejercicios del plan con algún registro, en el orden del plan.
  const exercises = plan.sessions
    .flatMap((s) => s.exercises.map((e) => ({ ...e, session: s.name })))
    .map((e) => ({ ex: e, history: exerciseHistory(sets, e.id) }))
    .filter((x) => x.history.length > 0);

  const [picked, setPicked] = useState<string | null>(null);
  const current = exercises.find((x) => x.ex.id === picked) ?? exercises[0] ?? null;
  const paced = runsWithPace(runs);

  return (
    <main className="pb-6 pt-8">
      <p className="sys-tag">[SISTEMA] PROGRESO</p>
      <h1 className="mt-2 font-display text-2xl">Tu evolución</h1>

      {!ready ? (
        <p className="sys-tag mt-8 animate-pulse">[SISTEMA] Cargando…</p>
      ) : (
        <>
          <BodySection />

          <section className="mt-8" aria-labelledby="fuerza">
            <h2 id="fuerza" className="font-display text-base">
              Fuerza
            </h2>
            {current ? (
              <div className="sys-panel mt-3 p-4">
                <label className="flex flex-col gap-1.5">
                  <span className="sys-label">Ejercicio</span>
                  <select
                    value={current.ex.id}
                    onChange={(e) => setPicked(e.target.value)}
                    className="h-12 border border-line bg-deep px-3 text-base text-ink outline-none focus:border-arc"
                  >
                    {exercises.map(({ ex }) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.session} · {ex.name}
                      </option>
                    ))}
                  </select>
                </label>
                <ExerciseChart history={current.history} name={current.ex.name} />
              </div>
            ) : (
              <Empty text="Cuando registres series en el gimnasio, aquí verás cómo sube tu fuerza en cada ejercicio." />
            )}
          </section>

          {exercises.length > 0 && (
            <section className="mt-8" aria-labelledby="records">
              <h2 id="records" className="font-display text-base">
                Récords
              </h2>
              <ul className="sys-panel mt-3 divide-y divide-line px-4">
                {exercises.map(({ ex }) => {
                  const best = sets
                    .filter((s) => s.exerciseId === ex.id && !s.deleted && (s.reps ?? 0) > 0)
                    .reduce<{ w: number; r: number; est: number } | null>((acc, s) => {
                      const est = e1rm(s.weightKg, s.reps) ?? 0;
                      const w = s.weightKg ?? 0;
                      if (!acc || w > acc.w || (w === acc.w && (s.reps ?? 0) > acc.r)) return { w, r: s.reps ?? 0, est };
                      return acc;
                    }, null);
                  if (!best) return null;
                  return (
                    <li key={ex.id} className="flex items-baseline justify-between gap-3 py-3">
                      <span className="min-w-0 font-bold">{ex.name}</span>
                      <span className="num shrink-0 text-right">
                        <span className="text-ink">{best.w > 0 ? `${kg1(best.w)} × ${best.r}` : `${best.r} reps`}</span>
                        {best.est > 0 && <span className="block text-xs text-faint">1RM est. {kg1(best.est)}</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className="mt-8" aria-labelledby="running">
            <h2 id="running" className="font-display text-base">
              Running
            </h2>
            {paced.length > 0 ? (
              <div className="sys-panel mt-3 p-4">
                <p className="sys-label">Ritmo medio (más arriba = más rápido)</p>
                <LineChart
                  ariaLabel="Ritmo por carrera"
                  points={paced.map((r) => ({ label: short(r.day), value: r.pace }))}
                  format={formatPace}
                  invert
                  color="var(--color-ok)"
                />
                <ul className="mt-3 divide-y divide-line">
                  {[...paced]
                    .reverse()
                    .slice(0, 8)
                    .map((r) => (
                      <li key={r.id} className="num flex items-baseline justify-between gap-3 py-2.5 text-sm">
                        <span className="text-dim">
                          {short(r.day)} · {r.type}
                        </span>
                        <span>
                          {String(r.distanceKm).replace(".", ",")} km · {formatDuration(r.durationS ?? 0)} ·{" "}
                          <span className="text-ok">{formatPace(r.pace)}</span>
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
            ) : (
              <Empty text="Anota distancia y tiempo al completar una carrera y aquí verás cómo mejora tu ritmo." />
            )}
          </section>
        </>
      )}
    </main>
  );
}

function ExerciseChart({ history, name }: { history: ReturnType<typeof exerciseHistory>; name: string }) {
  const withEst = history.filter((h) => h.bestE1rm !== null);
  const useEst = withEst.length > 0;
  const points = (useEst ? withEst : history).map((h) => ({
    label: short(h.day),
    value: useEst ? (h.bestE1rm as number) : h.topWeight,
  }));
  const first = points[0]?.value ?? 0;
  const lastV = points[points.length - 1]?.value ?? 0;
  const delta = lastV - first;
  return (
    <div className="mt-4">
      <div className="flex items-baseline justify-between">
        <p className="sys-label">{useEst ? "1RM estimado" : "Peso máximo"}</p>
        {points.length > 1 && (
          <p className={`num text-sm ${delta >= 0 ? "text-ok" : "text-warn"}`}>
            {delta >= 0 ? "+" : "−"}
            {kg1(Math.abs(delta))} desde el inicio
          </p>
        )}
      </div>
      <LineChart ariaLabel={`Evolución de ${name}`} points={points} format={kg1} />
      {points.length === 1 && <p className="text-sm text-faint">Con la próxima sesión verás la línea de progreso.</p>}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="sys-panel mt-3 flex items-start gap-3 p-4 text-dim">
      <Icon name="chart" className="mt-0.5 size-6 shrink-0 text-arc" />
      <p>{text}</p>
    </div>
  );
}
