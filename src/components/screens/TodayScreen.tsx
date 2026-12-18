"use client";

import { useEffect, useMemo, useState } from "react";
import { StatusHeader } from "@/components/hud/StatusHeader";
import { MissionCard } from "@/components/missions/MissionCard";
import { MissionSheet } from "@/components/missions/MissionSheet";
import { Icon } from "@/components/ui/Icon";
import { STREAK_MIN_RATIO } from "@/lib/game/config";
import { missionStreak } from "@/lib/game/streaks";
import { dayPlan } from "@/lib/plan";
import { activateFreezer, cancelFreezer, ensureCheckin, recordMission } from "@/lib/store/actions";
import { useStore } from "@/lib/store/game-store";
import { useGame } from "@/lib/store/use-game";
import { addDays, diffDays, asDayKey, formatDayEs } from "@/lib/time/madrid";

export function TodayScreen() {
  const game = useGame();
  const plan = useStore((s) => s.plan);
  const startDay = useStore((s) => s.profile?.startDay);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [confirmSick, setConfirmSick] = useState(false);

  const today = game?.today.day;
  useEffect(() => {
    if (today) void ensureCheckin(today);
  }, [today]);

  const ordered = useMemo(() => {
    if (!game) return [];
    return [...game.today.missions].sort((a, b) => Number(a.done) - Number(b.done));
  }, [game]);

  if (!game || !today) return null;

  const t = game.today;
  const p = dayPlan(plan, today);
  const dayNumber = startDay ? diffDays(asDayKey(startDay), today) + 1 : 1;
  const yesterday = game.days.find((d) => d.day === addDays(today, -1));
  const canRescueYesterday = yesterday && !yesterday.qualifies && !yesterday.frozen && game.freezersLeft > 0;
  const open = openKey ? t.missions.find((m) => m.mission.key === openKey) : null;

  return (
    <>
      <StatusHeader game={game} />

      <section className="mt-4" aria-labelledby="dia">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 id="dia" className="num font-display text-4xl leading-none">
              Día {dayNumber}
            </h1>
            <p className="mt-2 text-dim">
              <span>{formatDayEs(today)}</span>
              {p.week ? ` · semana ${p.week.n} de 27 · ${p.blockName}` : " · pretemporada: el plan empieza el lunes 21"}
            </p>
          </div>
          <DayRing done={t.requiredDone} total={t.requiredTotal} />
        </div>

        {t.frozen ? (
          <div className="sys-panel mt-4 flex items-center gap-3 p-4">
            <Icon name="moon" className="size-6 shrink-0 text-arc" />
            <p className="flex-1 text-sm">Día de baja: tu racha está a salvo. Descansa y recupérate.</p>
            <button type="button" className="text-sm text-dim underline" onClick={() => void cancelFreezer(today)}>
              Deshacer
            </button>
          </div>
        ) : t.perfect ? (
          <p className="mt-4 rounded-[3px] border border-ether/50 bg-ether-soft/20 px-4 py-3 text-sm text-ether">
            Día perfecto. +{t.boostXp} XP de bonus por completarlo todo.
          </p>
        ) : (
          <p className="mt-4 text-sm text-dim">
            {t.qualifies
              ? "Racha asegurada hoy. Completa todo para el bonus de día perfecto (+50 %)."
              : t.missions.some((m) => m.mission.main)
                ? `Para mantener la racha: el entreno del día y ${Math.ceil(t.requiredTotal * STREAK_MIN_RATIO)} de ${t.requiredTotal} misiones.`
                : `Para mantener la racha: completa ${Math.ceil(t.requiredTotal * STREAK_MIN_RATIO)} de ${t.requiredTotal} misiones.`}
          </p>
        )}

        {canRescueYesterday && (
          <div className="sys-panel mt-4 p-4">
            <p className="sys-tag">[SISTEMA] Aviso</p>
            <p className="mt-1 text-sm">
              Ayer no se cumplió y perdiste {yesterday.penaltyXp} XP. Si estuviste enfermo o lesionado, márcalo como
              día de baja: recuperas la racha y no hay penalización.
            </p>
            <button
              type="button"
              onClick={() => void activateFreezer(yesterday.day)}
              className="mt-3 h-11 rounded-[3px] border border-arc/60 px-4 text-sm text-arc active:scale-95"
            >
              Marcar ayer como día de baja (te quedan {game.freezersLeft})
            </button>
          </div>
        )}
      </section>

      <ul className="mt-5 flex flex-col gap-3" aria-label="Misiones de hoy">
        {ordered.map((s) => (
          <MissionCard
            key={s.mission.key}
            status={s}
            streak={missionStreak(game.days, s.mission.key)}
            multiplier={t.multiplier}
            disabled={t.frozen}
            onOpen={() => setOpenKey(s.mission.key)}
            onToggle={() => {
              const h = s.mission.habit;
              if (h && h.input !== "check" && !s.done) {
                setOpenKey(s.mission.key);
                return;
              }
              void recordMission(today, s.mission, !s.done, s.done ? null : (s.completion?.value ?? null));
            }}
          />
        ))}
      </ul>

      {!t.frozen && (
        <div className="mt-8 text-center">
          {confirmSick ? (
            <div className="sys-panel p-4 text-left">
              <p className="text-sm">
                ¿Enfermo o con una lesión? Un día de baja protege la racha sin entrenar. Te quedan{" "}
                {game.freezersLeft} este mes.
              </p>
              <div className="mt-3 flex gap-2">
                <button type="button" className="h-11 flex-1 rounded-[3px] border border-line text-dim" onClick={() => setConfirmSick(false)}>
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={game.freezersLeft === 0}
                  className="h-11 flex-1 rounded-[3px] bg-arc font-semibold text-void disabled:opacity-40"
                  onClick={() => {
                    setConfirmSick(false);
                    void activateFreezer(today);
                  }}
                >
                  Marcar día de baja
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="text-sm text-faint underline" onClick={() => setConfirmSick(true)}>
              Hoy estoy enfermo o lesionado
            </button>
          )}
        </div>
      )}

      {open && (
        <MissionSheet
          status={open}
          day={today}
          plan={plan}
          onClose={() => setOpenKey(null)}
          onSave={(done, value) => void recordMission(today, open.mission, done, value)}
        />
      )}
    </>
  );
}

function DayRing({ done, total }: { done: number; total: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const ratio = total === 0 ? 1 : done / total;
  return (
    <div className="relative size-16 shrink-0" role="img" aria-label={`${done} de ${total} misiones obligatorias`}>
      <svg viewBox="0 0 64 64" className="size-16 -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--color-line)" strokeWidth="6" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke={ratio >= 1 ? "var(--color-ether)" : "var(--color-arc)"}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - ratio)}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <span className="num absolute inset-0 grid place-items-center text-sm font-semibold">
        {done}/{total}
      </span>
    </div>
  );
}
