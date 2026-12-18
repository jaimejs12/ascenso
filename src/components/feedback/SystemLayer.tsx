"use client";

import { useEffect, useRef, useState } from "react";
import { RankEmblem } from "@/components/rank/RankEmblem";
import { RANKS, SKILLS, type RankId } from "@/lib/game/config";
import { dismissAscension, dismissLevelUp, useNotices } from "@/lib/feedback/notices";
import { endVision, holdRank, useDisplayState } from "@/lib/rank/display";
import { playFx } from "@/lib/feedback/fx";

const TONES = {
  arc: "border-arc/60 text-arc",
  ether: "border-ether/60 text-ether",
  ok: "border-ok/60 text-ok",
  bad: "border-bad/60 text-bad",
} as const;

/** Avisos "[SISTEMA]" arriba y pantalla de subida de nivel. */
export function SystemLayer() {
  const { notices, levelUp, ascension } = useNotices();
  const { vision } = useDisplayState();

  return (
    <>
      <div
        className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+80px)] z-50 mx-auto flex max-w-lg flex-col gap-2 px-4"
        aria-live="polite"
      >
        {notices.map((n) => (
          <div
            key={n.id}
            className={`animate-rise rounded-[3px] border bg-deep/95 px-4 py-3 shadow-sys-strong backdrop-blur ${TONES[n.tone]}`}
          >
            <p className="font-display text-[10px] tracking-[0.14em]">[SISTEMA] {n.title.toUpperCase()}</p>
            {n.body && <p className="num mt-1 text-[15px] text-ink">{n.body}</p>}
          </div>
        ))}
      </div>
      {vision && <VisionBar rank={vision.rank} />}
      {levelUp && <LevelUpOverlay level={levelUp.level} rank={levelUp.rank} line={levelUp.line} />}
      {ascension && (
        <AscensionOverlay key={ascension.rank} rank={ascension.rank as RankId} from={ascension.from as RankId} />
      )}
    </>
  );
}

/** Aviso fijo arriba mientras dura la visión del siguiente rango. */
function VisionBar({ rank }: { rank: RankId }) {
  return (
    <div className="vision-bar fixed inset-x-0 top-0 z-[55] mx-auto max-w-lg px-4 pb-2 pt-[calc(env(safe-area-inset-top)+8px)] backdrop-blur-md">
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 text-sm">
          <span className="font-display text-[10px] tracking-[0.14em] text-arc">[VISIÓN] </span>
          Así serías en rango {rank}. Conquístalo.
        </p>
        <button type="button" onClick={endVision} className="font-display text-[10px] tracking-[0.12em] text-dim">
          SALIR
        </button>
      </div>
      <div className="vision-timer mt-1.5 h-0.5 bg-arc" aria-hidden="true" />
    </div>
  );
}

function LevelUpOverlay({ level, rank, line }: { level: number; rank: string | null; line?: string }) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus();
    const t = setTimeout(dismissLevelUp, 6000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="levelup-title"
      className="fixed inset-0 z-[60] grid place-items-center bg-void/85 px-6 backdrop-blur-md"
      onClick={dismissLevelUp}
    >
      <div className="levelup-burst pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="levelup-panel sys-panel relative w-full max-w-sm animate-rise px-6 py-8 text-center shadow-sys-strong">
        <p className="sys-tag">[SISTEMA]</p>
        <h2 id="levelup-title" className="mt-3 text-lg text-dim">
          Has subido de nivel
        </h2>
        <p className="num levelup-number mt-3 bg-gradient-to-b from-white to-ether bg-clip-text font-display text-7xl text-transparent">
          {level}
        </p>
        {rank && (
          <p className="mt-3 text-xl font-semibold text-ether">
            Nuevo rango: {rank}
          </p>
        )}
        <p className="mt-4 text-sm text-dim">{line ?? "Todas tus estadísticas han sido actualizadas."}</p>
        <button
          ref={btn}
          type="button"
          onClick={dismissLevelUp}
          className="mt-6 h-12 w-full rounded-[3px] bg-ether font-semibold text-void active:scale-[0.98]"
        >
          Continuar
        </button>
      </div>
    </div>
  );
}

type Phase = "crack" | "reveal" | "transform" | "done";

/**
 * Ceremonia de ascenso en cuatro tiempos:
 * 1. el emblema viejo tiembla y se agrieta; 2. estalla y aparece el nuevo;
 * 3. una onda recorre la pantalla y la interfaz se transforma al nuevo rango
 * (se ve por detrás); 4. la habilidad ganada y el botón.
 */
function AscensionOverlay({ rank, from }: { rank: RankId; from: RankId }) {
  const btn = useRef<HTMLButtonElement>(null);
  const info = RANKS.find((r) => r.id === rank) ?? RANKS[0];
  const skill = SKILLS.find((s) => s.rank === rank);
  const [phase, setPhase] = useState<Phase>("crack");

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const at = reduce ? [0, 0, 0] : [1400, 3000, 4400];
    const timers = [
      setTimeout(() => {
        setPhase("reveal");
        playFx("record");
      }, at[0]),
      setTimeout(() => {
        setPhase("transform");
        holdRank(null);
        playFx("levelup");
      }, at[1]),
      setTimeout(() => setPhase("done"), at[2]),
    ];
    return () => {
      timers.forEach(clearTimeout);
      holdRank(null);
    };
  }, []);

  useEffect(() => {
    if (phase === "done") btn.current?.focus();
  }, [phase]);

  return (
    <>
      {phase === "transform" && <div className="rank-wave" aria-hidden="true" />}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ascension-title"
        data-phase={phase}
        className="ascension-overlay fixed inset-0 z-[70] grid place-items-center overflow-hidden bg-void/95 px-6 backdrop-blur-md"
      >
        {phase !== "crack" && <div className="ascension-rays pointer-events-none absolute inset-0" aria-hidden="true" />}
        {phase === "reveal" && <div className="ascension-flash pointer-events-none absolute inset-0 bg-white" aria-hidden="true" />}
        <div className="relative w-full max-w-sm text-center">
          <p className="sys-tag">
            {phase === "crack" ? "[SISTEMA] PRUEBA SUPERADA" : phase === "reveal" ? "[SISTEMA] NUEVO RANGO" : "[SISTEMA] EL SISTEMA TE RECONOCE"}
          </p>
          <div className="mx-auto mt-6 grid h-[200px] w-fit place-items-center">
            {phase === "crack" ? (
              <div className="ascension-old relative">
                <RankEmblem rank={from} size={140} />
                <svg viewBox="0 0 100 100" className="ascension-old-cracks absolute inset-0 m-auto size-[140px]" aria-hidden="true">
                  <path d="M50 10 L45 35 L55 48 L42 70 L50 92 M45 35 L28 30 M55 48 L76 44 M42 70 L24 78" stroke="#fff" strokeWidth="1.6" fill="none" />
                </svg>
              </div>
            ) : (
              <div className="ascension-emblem">
                <RankEmblem rank={rank} size={150} />
              </div>
            )}
          </div>
          {phase !== "crack" && (
            <>
              <h2 id="ascension-title" className="mt-4 animate-rise font-display text-3xl tracking-[0.08em]">
                RANGO {rank}
              </h2>
              <p className="mt-1 text-lg text-ether">{info.title}</p>
            </>
          )}
          {(phase === "transform" || phase === "done") && (
            <p className="mt-3 animate-rise text-sm text-dim">Tu interfaz ha sido mejorada. Mira detrás.</p>
          )}
          {phase === "done" && (
            <div className="animate-rise">
              {skill && (
                <div className="sys-panel mt-5 px-5 py-4 text-left">
                  <p className="sys-label text-ether">Nueva habilidad</p>
                  <p className="mt-1 text-xl font-black">{skill.name}</p>
                  <p className="mt-1 text-sm text-dim">{skill.desc}</p>
                </div>
              )}
              <button
                ref={btn}
                type="button"
                onClick={dismissAscension}
                className="mt-5 h-14 w-full bg-arc font-display text-sm tracking-[0.14em] text-void shadow-sys-strong active:scale-[0.98]"
              >
                ACEPTAR EL PODER
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
