"use client";

import { skillForRank, rankInfo, trialRequirements } from "@/lib/game/ascension";
import { TRIAL_DAYS, TRIALS } from "@/lib/game/config";
import type { GameState } from "@/lib/game/engine";
import { activateHunt, startTrial } from "@/lib/store/actions";
import { formatDayEs } from "@/lib/time/madrid";
import { Icon } from "@/components/ui/Icon";
import { startVision } from "@/lib/rank/display";
import { RankEmblem } from "./RankEmblem";

/** Prueba de ascenso en Hoy: disponible, en curso o fallada. */
export function AscensionPanel({ game }: { game: GameState }) {
  const next = game.nextRank;
  if (!next || !next.eligible) return null;
  const trial = game.trial && game.trial.target === next.id ? game.trial : null;
  const active = trial?.status === "active";
  const failed = trial?.status === "failed";
  const info = rankInfo(next.id);
  const skill = skillForRank(next.id);
  const reqs = trialRequirements(next.id, trial);
  const today = game.today.day;
  const rule = TRIALS[next.id];
  const todayState = active ? trial.days.find((d) => d.day === today)?.state : undefined;

  return (
    <section
      aria-labelledby="ascenso"
      className="ascension-panel sys-panel relative mt-6 overflow-hidden px-4 pb-4 pt-4"
    >
      <div className="flex items-start gap-4">
        <RankEmblem rank={next.id} size={76} locked className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="sys-tag">[SISTEMA] {active ? "PRUEBA EN CURSO" : "PRUEBA DE ASCENSO"}</p>
          <h2 id="ascenso" className="mt-1 font-display text-xl leading-tight">
            Rango {next.id} · {info.title}
          </h2>
          {skill && (
            <p className="mt-1 text-sm text-dim">
              Recompensa: <span className="font-bold text-ether">{skill.name}</span>. {skill.desc}
            </p>
          )}
        </div>
      </div>

      {active && (
        <ol className="mt-4 grid grid-cols-7 gap-1.5" aria-label={`Día ${trial.days.length} de ${TRIAL_DAYS}`}>
          {Array.from({ length: TRIAL_DAYS }, (_, i) => {
            const d = trial.days[i];
            const st = d?.state ?? "upcoming";
            return (
              <li
                key={i}
                className={`trial-pip h-2.5 ${
                  st === "ok" ? "bg-ok shadow-[0_0_8px_var(--color-ok)]" : st === "pending" ? "trial-pip-now bg-arc/40" : "bg-panel-2"
                }`}
                title={d ? formatDayEs(d.day) : undefined}
              />
            );
          })}
        </ol>
      )}

      <ul className="mt-4 flex flex-col gap-1.5">
        {reqs.map((r) => (
          <li key={r.label} className="flex items-center gap-2 text-sm">
            <span
              className={`grid size-5 shrink-0 place-items-center border ${r.done ? "border-ok bg-ok text-void" : "border-line-bright"}`}
              aria-hidden="true"
            >
              {r.done && <Icon name="check" className="size-3.5" strokeWidth={3} />}
            </span>
            <span className={r.done ? "text-ink" : "text-dim"}>{r.label}</span>
            {r.progress && active && <span className="num ml-auto text-xs text-faint">{r.progress}</span>}
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => startVision(next.id)}
        className="mt-4 flex h-11 w-full items-center justify-center gap-2 border border-arc/50 font-display text-[11px] tracking-[0.12em] text-arc active:scale-[0.99]"
      >
        <Icon name="spark" className="size-4" />
        VER EL PODER DEL RANGO {next.id} · 5 S
      </button>

      {active ? (
        <p className={`mt-4 text-sm ${todayState === "ok" ? "text-ok" : "text-warn"}`}>
          {todayState === "ok"
            ? "Hoy ya cuenta. Mañana, otro igual."
            : `Hoy aún no cuenta: necesitas un día ${rule.daily === "perfect" ? "perfecto" : "cumplido"}. Si fallas un día, la prueba se rompe. Los días de baja no cuentan ni la rompen.`}
        </p>
      ) : (
        <>
          {failed && trial.endedOn && (
            <p className="mt-4 text-sm text-bad">
              La última prueba se rompió el {formatDayEs(trial.endedOn).toLowerCase()}. Puedes volver a intentarlo.
            </p>
          )}
          <button
            type="button"
            onClick={() => void startTrial(today)}
            className="ascension-cta mt-4 h-14 w-full bg-arc font-display text-sm tracking-[0.14em] text-void shadow-sys-strong active:scale-[0.98]"
          >
            {failed ? "REINTENTAR LA PRUEBA" : "ACEPTAR LA PRUEBA"}
          </button>
          <p className="mt-2 text-center text-xs text-faint">Empieza hoy y dura {TRIAL_DAYS} días. Hoy ya cuenta.</p>
        </>
      )}
    </section>
  );
}

/** Habilidad "Día de caza" (rango C+): XP base ×2 un día a la semana. */
export function HuntCard({ game }: { game: GameState }) {
  if (!game.skills.includes("caza")) return null;
  const today = game.today;
  if (today.hunt) {
    return (
      <p className="hunt-active sys-panel mt-4 flex items-center gap-3 px-4 py-3 text-sm">
        <Icon name="flame" className="size-5 shrink-0 text-warn" />
        <span>
          <span className="font-display text-[11px] tracking-[0.12em] text-warn">DÍA DE CAZA ACTIVO</span>
          <span className="block text-dim">Tu XP base de hoy vale el doble.</span>
        </span>
      </p>
    );
  }
  if (game.huntUsedOn) {
    return (
      <p className="mt-4 text-center text-xs text-faint">
        Día de caza usado esta semana ({formatDayEs(game.huntUsedOn).toLowerCase()}). Vuelve el lunes.
      </p>
    );
  }
  if (today.frozen) return null;
  return (
    <button
      type="button"
      onClick={() => void activateHunt(today.day)}
      className="sys-panel mt-4 flex w-full items-center gap-3 px-4 py-3 text-left active:scale-[0.99]"
    >
      <Icon name="flame" className="size-6 shrink-0 text-warn" />
      <span className="min-w-0 flex-1">
        <span className="block font-bold">Activar Día de caza</span>
        <span className="block text-sm text-dim">XP base ×2 hoy. Solo una vez por semana.</span>
      </span>
      <span className="font-display text-[11px] tracking-[0.12em] text-warn">ACTIVAR</span>
    </button>
  );
}
