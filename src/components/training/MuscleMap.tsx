"use client";

import { useMemo, useState } from "react";
import { muscleColor, muscleVolume, WEEKLY_TARGET, type MuscleId, type MuscleVolume } from "@/lib/training/muscles";
import { useLogs } from "@/lib/training/store";
import type { DayKey } from "@/lib/time/madrid";

const fmt = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

/**
 * Silueta propia (no es un modelo anatómico real). Cada músculo se dibuja en el
 * lado izquierdo y se refleja; los centrales (abdomen, trapecio, lumbar) van una vez.
 */
type Part = { m: MuscleId; d: string; mirror?: boolean };

const SILHOUETTE =
  "M100 50 L92 50 L91 60 Q80 64 70 66 Q56 68 52 84 L50 104 Q46 124 48 140 L46 186 Q44 196 50 204 Q58 206 60 196 L62 186 Q66 160 66 142 L68 118 L72 106 Q76 130 78 152 Q76 164 76 176 Q72 210 74 246 Q74 256 78 262 Q74 292 78 330 L80 372 Q74 386 82 390 L96 390 Q98 380 94 370 L94 330 Q98 296 96 262 Q98 252 98 240 L100 190 Z";

const FOREARM = "M56 146 Q50 160 50 176 Q50 184 52 188 L60 188 Q64 172 66 156 Q66 148 63 144 Z";

const FRONT: Part[] = [
  { m: "espalda-alta", d: "M91 58 Q84 64 72 67 L88 68 Q92 64 91 58 Z", mirror: true },
  { m: "hombro-lateral", d: "M70 67 Q56 69 53 84 Q52 94 55 100 Q58 88 64 80 Q66 72 70 67 Z", mirror: true },
  { m: "hombro-anterior", d: "M72 67 Q64 74 63 84 Q62 94 64 102 Q70 96 74 86 Q78 76 80 70 Z", mirror: true },
  { m: "pecho", d: "M99 70 L80 70 Q72 78 71 90 Q72 100 80 104 Q92 106 99 101 Z", mirror: true },
  { m: "biceps", d: "M63 104 Q56 114 56 128 Q57 138 62 142 Q68 136 69 124 Q70 112 66 104 Z", mirror: true },
  { m: "antebrazo", d: FOREARM, mirror: true },
  { m: "abdomen", d: "M86 108 Q100 112 114 108 L113 150 Q100 160 87 150 Z" },
  { m: "abdomen", d: "M80 106 Q76 124 78 144 Q82 154 87 152 L86 110 Z", mirror: true },
  { m: "cuadriceps", d: "M98 170 Q86 166 79 176 Q74 204 76 236 Q80 252 90 254 Q97 246 98 228 Q100 200 98 170 Z", mirror: true },
];

const BACK: Part[] = [
  { m: "dorsal", d: "M88 80 Q76 88 74 106 Q76 126 84 140 Q92 146 99 146 L99 120 Z", mirror: true },
  { m: "espalda-alta", d: "M100 52 Q92 56 78 66 Q86 72 90 80 L100 116 L110 80 Q114 72 122 66 Q108 56 100 52 Z" },
  { m: "hombro-posterior", d: "M70 67 Q56 69 53 84 Q52 94 56 100 Q62 86 72 78 Q76 72 78 68 Z", mirror: true },
  { m: "triceps", d: "M62 102 Q55 114 56 128 Q57 138 62 142 Q68 134 69 122 Q70 110 68 102 Z", mirror: true },
  { m: "antebrazo", d: FOREARM, mirror: true },
  { m: "lumbar", d: "M89 142 L111 142 Q113 156 112 166 L88 166 Q87 156 89 142 Z" },
  { m: "gluteo", d: "M99 166 Q84 162 77 174 Q74 190 82 200 Q92 206 99 198 Z", mirror: true },
  { m: "isquios", d: "M97 204 Q84 202 78 212 Q76 232 80 250 Q88 256 95 250 Q98 228 97 204 Z", mirror: true },
  { m: "gemelos", d: "M80 264 Q74 280 77 300 Q82 310 88 306 Q94 296 94 280 Q94 268 90 262 Z", mirror: true },
];

const MIRROR = "matrix(-1 0 0 1 200 0)";

/** Músculos trabajados en la semana: cuerpo que se ilumina y listado con recuentos. */
export function MuscleMap({ from, to }: { from: DayKey; to: DayKey }) {
  const sets = useLogs((s) => s.sets);
  const ready = useLogs((s) => s.ready);
  const volume = useMemo(() => muscleVolume(sets, from, to), [sets, from, to]);
  const [selected, setSelected] = useState<MuscleId | null>(null);
  const [open, setOpen] = useState(false);

  const byId = new Map(volume.map((v) => [v.id, v]));
  const worked = volume.filter((v) => v.sets > 0).sort((a, b) => b.sets - a.sets);
  const idle = volume.filter((v) => v.sets === 0);
  const sel = selected ? byId.get(selected)! : null;

  const toggle = (m: MuscleId) => setSelected((s) => (s === m ? null : m));

  return (
    <section className="sys-panel mt-5 px-4 py-4" aria-labelledby="musculos">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="musculos" className="font-display text-base">
          Músculos trabajados
        </h2>
        <span className="text-xs text-faint">series efectivas</span>
      </div>

      <div className="mt-3 flex items-end justify-center gap-5">
        {(
          [
            ["front", FRONT, "FRENTE"],
            ["back", BACK, "ESPALDA"],
          ] as const
        ).map(([face, parts, label]) => (
          <figure key={face} className="flex w-[84px] flex-col items-center">
            <Body parts={parts} byId={byId} selected={selected} onPick={toggle} face={face} />
            <figcaption className="mt-1 font-display text-[9px] tracking-[0.14em] text-faint">{label}</figcaption>
          </figure>
        ))}
        <Legend />
      </div>

      <p className="mt-2 min-h-10 text-sm" aria-live="polite">
        {sel ? (
          <>
            <span className="font-bold">{sel.name}</span>{" "}
            <span className="num text-dim">· {fmt.format(sel.sets)} series</span>
            {sel.from.length > 0 && (
              <span className="block text-xs text-faint">
                {sel.from.map((f) => `${f.exercise} ${fmt.format(f.sets)}`).join(" · ")}
              </span>
            )}
          </>
        ) : !ready ? (
          <span className="text-faint">Cargando entrenos…</span>
        ) : worked.length === 0 ? (
          <span className="text-faint">Aún no hay series esta semana. Cada serie que marques ilumina sus músculos.</span>
        ) : (
          <span className="text-faint">Toca un músculo para ver de qué ejercicios salen sus series.</span>
        )}
      </p>

      <button
        type="button"
        aria-expanded={open}
        aria-controls="musculos-puntuacion"
        onClick={() => setOpen((o) => !o)}
        className="mt-2 flex w-full items-center justify-between border-t border-line pt-3 text-left text-sm text-dim"
      >
        <span>
          Puntuación por músculo
          {worked.length > 0 && <span className="text-faint"> · {worked.length} trabajados</span>}
        </span>
        <span aria-hidden="true" className={`text-faint transition-transform ${open ? "rotate-90" : ""}`}>
          ›
        </span>
      </button>

      {open && (
        <div id="musculos-puntuacion">
          {worked.length > 0 && (
            <ol className="mt-3 flex flex-col gap-1.5">
              {worked.map((v) => (
                <Row key={v.id} v={v} active={selected === v.id} onPick={() => toggle(v.id)} />
              ))}
            </ol>
          )}
          {idle.length > 0 && worked.length > 0 && (
            <p className="mt-3 text-xs text-faint">Sin trabajar: {idle.map((v) => v.name.toLowerCase()).join(", ")}.</p>
          )}
          <p className="mt-3 text-xs text-faint">
            Cada serie suma 1 al músculo principal y 0,5 a los que ayudan (press banca: 1 pecho, 0,5 tríceps y 0,5
            hombro anterior). Para crecer se recomiendan {WEEKLY_TARGET.min}–{WEEKLY_TARGET.max} series por músculo a la
            semana.
          </p>
        </div>
      )}
    </section>
  );
}

function Body({
  parts,
  byId,
  selected,
  onPick,
  face,
}: {
  parts: Part[];
  byId: Map<MuscleId, MuscleVolume>;
  selected: MuscleId | null;
  onPick: (m: MuscleId) => void;
  face: "front" | "back";
}) {
  const gid = `mm-${face}`;
  const draw = (p: Part, i: number, layer: "fill" | "sheen") => {
    const v = byId.get(p.m)!;
    const color = muscleColor(v.sets);
    const isSel = selected === p.m;
    const el = (transform?: string, k = "") =>
      layer === "fill" ? (
        <path
          key={`${i}${k}`}
          d={p.d}
          transform={transform}
          fill={color ?? "var(--color-panel)"}
          stroke={isSel ? "var(--color-ink)" : color ? "rgb(255 120 120 / 0.55)" : "var(--color-line-bright)"}
          strokeWidth={isSel ? 1.6 : 0.8}
          className="muscle-part"
          data-on={color ? "true" : undefined}
          onClick={() => onPick(p.m)}
        >
          <title>{`${v.name}: ${fmt.format(v.sets)} series`}</title>
        </path>
      ) : (
        <path key={`${i}${k}s`} d={p.d} transform={transform} fill={`url(#${gid}-sheen)`} pointerEvents="none" />
      );
    return p.mirror ? [el(undefined, "l"), el(MIRROR, "r")] : [el()];
  };
  return (
    <svg
      viewBox="0 0 200 400"
      className="muscle-body"
      role="img"
      aria-label={face === "front" ? "Cuerpo de frente" : "Cuerpo de espalda"}
    >
      <defs>
        <linearGradient id={`${gid}-skin`} x1="0" x2="1">
          <stop offset="0" stopColor="var(--color-panel-2)" />
          <stop offset="0.5" stopColor="var(--color-line)" />
          <stop offset="1" stopColor="var(--color-panel-2)" />
        </linearGradient>
        <radialGradient id={`${gid}-sheen`} cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity="0.32" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0.04" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <g fill={`url(#${gid}-skin)`} stroke="var(--color-line-bright)" strokeWidth="0.8">
        <ellipse cx="100" cy="30" rx="16" ry="20" />
        <path d={SILHOUETTE} />
        <path d={SILHOUETTE} transform={MIRROR} />
      </g>
      {parts.flatMap((p, i) => draw(p, i, "fill"))}
      {parts.flatMap((p, i) => draw(p, i, "sheen"))}
    </svg>
  );
}

function Row({ v, active, onPick }: { v: MuscleVolume; active: boolean; onPick: () => void }) {
  const scale = 24;
  const pct = Math.min(1, v.sets / scale) * 100;
  const color = muscleColor(v.sets) ?? "transparent";
  const state = v.sets >= WEEKLY_TARGET.min ? (v.sets > WEEKLY_TARGET.max ? "por encima" : "en rango") : "";
  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        aria-pressed={active}
        className={`grid w-full grid-cols-[7.5rem_minmax(0,1fr)_2.5rem] items-center gap-2 text-left text-sm ${
          active ? "text-ink" : "text-dim"
        }`}
      >
        <span className="truncate">{v.name}</span>
        <span className="relative h-2.5 bg-panel-2" aria-hidden="true">
          <span className="absolute inset-y-0 left-0" style={{ width: `${pct}%`, background: color }} />
          <span className="absolute inset-y-[-3px] w-px bg-line-bright" style={{ left: `${(WEEKLY_TARGET.min / scale) * 100}%` }} />
          <span className="absolute inset-y-[-3px] w-px bg-line-bright" style={{ left: `${(WEEKLY_TARGET.max / scale) * 100}%` }} />
        </span>
        <span className="num text-right">
          {fmt.format(v.sets)}
          <span className="sr-only"> series{state ? `, ${state}` : ""}</span>
        </span>
      </button>
    </li>
  );
}

function Legend() {
  const stops = [2, 6, 10, 15, 20];
  return (
    <div className="mt-2 flex flex-col items-center gap-0.5" aria-hidden="true">
      {stops
        .slice()
        .reverse()
        .map((s) => (
          <div key={s} className="flex items-center gap-1.5">
            <span className="block size-3" style={{ background: muscleColor(s)! }} />
            <span className="num w-5 text-[10px] text-faint">{s === 20 ? "20+" : s}</span>
          </div>
        ))}
    </div>
  );
}
