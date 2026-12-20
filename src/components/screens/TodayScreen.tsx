"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { StatusHeader } from "@/components/hud/StatusHeader";
import { useDisplayRank } from "@/lib/rank/display";
import { VOICE } from "@/lib/rank/voice";
import { AscensionPanel, HuntCard } from "@/components/rank/AscensionPanel";
import { EventCard, RankingCard } from "@/components/ranking/TodayCards";
import { BannerCard } from "@/components/panels/Panels";
import { MissionCard } from "@/components/missions/MissionCard";
import { MissionSheet } from "@/components/missions/MissionSheet";
import { MoveSheet } from "@/components/missions/MoveSheet";
import { BodySheet } from "@/components/body/BodySheet";
import { bodyEntries, reviewDue } from "@/lib/body/body";
import { Icon } from "@/components/ui/Icon";
import { STREAK_MIN_RATIO } from "@/lib/game/config";
import { missionStreak } from "@/lib/game/streaks";
import { dayPlan } from "@/lib/plan";
import { activateFreezer, cancelFreezer, ensureCheckin, recordMission } from "@/lib/store/actions";
import { useStore } from "@/lib/store/game-store";
import { useGame } from "@/lib/store/use-game";
import { addDays, diffDays, asDayKey, formatDayEs, isoWeekday, type DayKey } from "@/lib/time/madrid";

export function TodayScreen() {
  const game = useGame();
  const plan = useStore((s) => s.plan);
  const startDay = useStore((s) => s.profile?.startDay);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [confirmSick, setConfirmSick] = useState(false);
  const [moveFrom, setMoveFrom] = useState<DayKey | null>(null);
  const [bodyOpen, setBodyOpen] = useState(false);
  const completions = useStore((s) => s.completions);
  const review = useMemo(() => (game ? reviewDue(game.today.day, bodyEntries(completions)) : null), [game, completions]);
  const shownRank = useDisplayRank(game?.rank ?? "E");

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
      <p className="mt-1 text-[13px] leading-snug text-dim">
        <span className="font-display text-[10px] tracking-[0.14em] text-arc">[SISTEMA] </span>
        {VOICE[shownRank].greeting}
      </p>
      <AscensionPanel game={game} />
      <HuntCard game={game} />
      <BannerCard game={game} />
      <EventCard game={game} />
      <RankingCard game={game} />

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

        {!t.frozen &&
          isoWeekday(today) < 7 &&
          t.missions.some((m) => (m.mission.kind === "gym" || m.mission.kind === "run") && !m.done) && (
            <button
              type="button"
              onClick={() => setMoveFrom(today)}
              className="mt-3 flex w-full items-center gap-2 border border-line px-3 py-2.5 text-left text-sm text-dim active:scale-[0.99]"
            >
              <Icon name="calendar" className="size-4 shrink-0 text-arc" />
              <span className="flex-1">¿Hoy no puedes entrenar? Muévelo a otro día de esta semana.</span>
              <span aria-hidden="true">›</span>
            </button>
          )}
        {moveFrom && <MoveSheet from={moveFrom} today={today} onClose={() => setMoveFrom(null)} />}

        {review && (
          <button
            type="button"
            onClick={() => setBodyOpen(true)}
            className="sys-panel mt-4 flex w-full items-center gap-3 p-4 text-left active:scale-[0.99]"
          >
            <Icon name="chart" className="size-6 shrink-0 text-arc" />
            <span className="flex-1">
              <span className="sys-tag block">[SISTEMA] REVISIÓN DEL MES</span>
              <span className="mt-1 block font-bold">Peso y medidas</span>
              <span className="block text-sm text-dim">
                Toca hoy{review !== today ? ` (desde el ${formatDayEs(review)})` : ""}. Por la mañana, en ayunas. 5 minutos.
              </span>
            </span>
            <span aria-hidden="true">›</span>
          </button>
        )}
        {bodyOpen && <BodySheet day={today} today={today} onClose={() => setBodyOpen(false)} />}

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
            multiplier={t.multiplier * t.huntFactor}
            rank={shownRank}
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

      <NextWorkout today={today} />
      <NextRun today={today} onOpenToday={() => setOpenKey("run")} />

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

/** Busca el primer día (desde hoy, 2 semanas vista) que cumple la condición. */
function nextDay(today: DayKey, test: (d: DayKey) => boolean): DayKey | null {
  for (let i = 0; i < 14; i++) {
    const d = addDays(today, i);
    if (test(d)) return d;
  }
  return null;
}

/** Tarjeta con ilustración de fondo (mismo estilo que las misiones). */
function ArtCard({
  art,
  label,
  title,
  detail,
  action,
  accent,
}: {
  art: { src: string; position: string };
  label: string;
  title: string;
  detail: string;
  action: string | null;
  accent: string;
}) {
  return (
    <span
      className="sys-panel sys-accent relative flex min-h-[136px] items-end gap-3 overflow-hidden pb-4 pl-5 pr-4 pt-10"
      style={{ ["--accent" as string]: accent }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- fondo decorativo, ya optimizado y cacheado offline */}
      <img
        src={art.src}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        draggable={false}
        className="pointer-events-none absolute inset-0 size-full scale-[1.02] object-cover opacity-90"
        style={{ objectPosition: art.position }}
      />
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-void via-void/75 to-void/5" />
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-r from-void/70 via-transparent to-transparent" />
      <span className="relative min-w-0 flex-1 [text-shadow:0_1px_8px_rgb(0_0_0/0.9)]">
        <span className="sys-label block text-[11px]" style={{ color: accent }}>
          {label}
        </span>
        <span className="mt-1 block text-2xl font-black leading-tight">{title}</span>
        <span className="mt-1 block text-sm text-ink/80">{detail}</span>
      </span>
      {action && (
      <span
        className="relative shrink-0 border bg-void/60 px-3 py-2 font-display text-[11px] tracking-[0.12em] backdrop-blur-sm"
        style={{ color: accent, borderColor: accent }}
      >
        {action}
      </span>
      )}
    </span>
  );
}

/** Acceso directo al entreno de hoy o al próximo (para prepararlo o revisarlo). */
function NextWorkout({ today }: { today: DayKey }) {
  const plan = useStore((s) => s.plan);
  const gymDone = useStore((s) => s.completions.some((c) => c.day === today && c.key === "gym" && c.done));
  const day = nextDay(today, (d) => dayPlan(plan, d).gym !== null);
  if (!day) return null;
  const session = dayPlan(plan, day).gym;
  const isToday = day === today;
  return (
    <Link href={`/entreno?d=${day}`} className="mt-6 block active:scale-[0.99]">
      <ArtCard
        art={{ src: "/missions/gimnasio.webp", position: "50% 22%" }}
        label={isToday ? "Entreno de hoy" : "Próximo entreno"}
        title={session?.name ?? "Gimnasio"}
        detail={isToday ? `${session?.exercises.length ?? 0} ejercicios · ~${session?.durationMin ?? 60} min` : formatDayEs(day)}
        action={isToday ? (gymDone ? "VER" : "EMPEZAR") : "VER SESIÓN"}
        accent="var(--color-arc)"
      />
    </Link>
  );
}

const RUN_TYPE: Record<string, string> = { suave: "Rodaje suave", calidad: "Calidad", larga: "Tirada larga", test: "Test" };

/** La carrera de hoy o la próxima. Hoy abre la misión para registrarla. */
function NextRun({ today, onOpenToday }: { today: DayKey; onOpenToday: () => void }) {
  const plan = useStore((s) => s.plan);
  const runDone = useStore((s) => s.completions.some((c) => c.day === today && c.key === "run" && c.done));
  const day = nextDay(today, (d) => dayPlan(plan, d).run !== null);
  if (!day) return null;
  const run = dayPlan(plan, day).run;
  if (!run) return null;
  const isToday = day === today;
  const card = (
    <ArtCard
      art={{ src: "/missions/running.webp", position: "50% 28%" }}
      label={isToday ? "Carrera de hoy" : "Próxima carrera"}
      title={RUN_TYPE[run.type] ?? "Carrera"}
      detail={isToday ? run.desc : `${formatDayEs(day)} · ${run.desc}`}
      action={isToday ? (runDone ? "VER" : "REGISTRAR") : null}
      accent="var(--color-ok)"
    />
  );
  return isToday ? (
    <button type="button" onClick={onOpenToday} className="mt-3 block w-full text-left active:scale-[0.99]">
      {card}
    </button>
  ) : (
    <div className="mt-3">{card}</div>
  );
}
