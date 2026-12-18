"use client";

import { useEffect, useRef } from "react";
import { dismissLevelUp, useNotices } from "@/lib/feedback/notices";

const TONES = {
  arc: "border-arc/60 text-arc",
  ether: "border-ether/60 text-ether",
  ok: "border-ok/60 text-ok",
  bad: "border-bad/60 text-bad",
} as const;

/** Avisos "[SISTEMA]" arriba y pantalla de subida de nivel. */
export function SystemLayer() {
  const { notices, levelUp } = useNotices();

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
      {levelUp && <LevelUpOverlay level={levelUp.level} rank={levelUp.rank} />}
    </>
  );
}

function LevelUpOverlay({ level, rank }: { level: number; rank: string | null }) {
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
      <div className="sys-panel relative w-full max-w-sm animate-rise px-6 py-8 text-center shadow-sys-strong">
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
        <p className="mt-4 text-sm text-dim">Todas tus estadísticas han sido actualizadas.</p>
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
