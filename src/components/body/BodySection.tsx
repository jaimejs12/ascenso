"use client";

import { useMemo, useState } from "react";
import {
  BODY_FIELDS,
  FINAL_MONTH,
  bodyAdvice,
  bodyEntries,
  latest,
  monthlySeries,
  targetFor,
  type BodyEntry,
  type BodyField,
} from "@/lib/body/body";
import { useStore } from "@/lib/store/game-store";
import { useGame } from "@/lib/store/use-game";
import { formatDayEs, type DayKey } from "@/lib/time/madrid";
import { BodySheet } from "./BodySheet";

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fmt = (n: number) => n.toLocaleString("es-ES", { maximumFractionDigits: 1 });
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${fmt(Math.abs(n))}`;
/** Las que tienen objetivo en el plan, en el orden en que importan. */
const MAIN: BodyField[] = ["weight", "waist", "arm", "chest", "thigh", "muscle", "fat"];
/** Menos es mejor (o "no debe subir"). */
const LOWER_BETTER: BodyField[] = ["waist", "fat"];

/** Revisión corporal mensual: resumen, consejo del plan, gráfica mes a mes e historial. */
export function BodySection() {
  const game = useGame();
  const completions = useStore((s) => s.completions);
  const entries = useMemo(() => bodyEntries(completions), [completions]);
  const [field, setField] = useState<BodyField>("weight");
  const [sheet, setSheet] = useState<DayKey | null>(null);
  if (!game) return null;
  const today = game.today.day;
  const advice = bodyAdvice(entries);
  const start = entries.find((e) => e.day >= "2026-12-01") ?? entries[0];

  return (
    <section className="mt-8" aria-labelledby="cuerpo">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="cuerpo" className="font-display text-base">
          Cuerpo
        </h2>
        <button type="button" onClick={() => setSheet(today)} className="text-sm text-arc">
          + Nueva revisión
        </button>
      </div>
      <p className="mt-1 text-sm text-dim">Una revisión al mes: peso, báscula de bioimpedancia y perímetros.</p>

      {advice.map((a) => (
        <div
          key={a.title}
          className={`mt-3 border px-4 py-3 text-sm ${
            a.tone === "ok" ? "border-ok/40 bg-ok/5" : a.tone === "bad" ? "border-bad/50 bg-bad/5" : "border-warn/40 bg-warn/5"
          }`}
        >
          <p className={`font-bold ${a.tone === "ok" ? "text-ok" : a.tone === "bad" ? "text-bad" : "text-warn"}`}>{a.title}</p>
          <p className="mt-0.5 text-dim">{a.body}</p>
        </div>
      ))}

      <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Medida de la gráfica">
        {MAIN.map((f) => {
          const meta = BODY_FIELDS.find((x) => x.key === f)!;
          const now = latest(entries, f);
          const from = start?.values[f];
          const goal = targetFor(FINAL_MONTH, f);
          const delta = now && from !== undefined ? now.value - from : null;
          // Verde si va dentro (o por delante) del objetivo del plan para ese mes.
          const mt = now ? targetFor(now.day.slice(0, 7), f) : null;
          const good = !now || !mt ? null : LOWER_BETTER.includes(f) ? now.value <= Math.max(...mt) : now.value >= Math.min(...mt);
          return (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={field === f}
              onClick={() => setField(f)}
              className={`sys-panel px-3 py-2.5 text-left ${field === f ? "border-arc/70 shadow-sys-strong" : ""}`}
            >
              <span className="block text-xs text-faint">{meta.label}</span>
              <span className="num block font-display text-xl leading-tight">
                {now ? fmt(now.value) : "—"}
                <span className="ml-1 text-xs text-faint">{meta.unit}</span>
              </span>
              <span className="num block text-xs">
                {delta !== null && (
                  <span className={good === null ? "text-dim" : good ? "text-ok" : "text-warn"}>{signed(delta!)} desde dic · </span>
                )}
                {goal && (
                  <span className="text-faint">
                    jun {fmt(Math.min(...goal))}
                    {goal[0] !== goal[1] ? `–${fmt(Math.max(...goal))}` : ""}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="sys-panel mt-2 p-4">
        <BodyChart entries={entries} field={field} />
      </div>

      <History entries={entries} onEdit={(d) => setSheet(d)} />

      {sheet && <BodySheet day={sheet} today={today} onClose={() => setSheet(null)} />}
    </section>
  );
}

const nextMonth = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
};

/** Gráfica mes a mes con la banda objetivo del plan (realista ↔ exigente). */
function BodyChart({ entries, field }: { entries: readonly BodyEntry[]; field: BodyField }) {
  const meta = BODY_FIELDS.find((x) => x.key === field)!;
  const series = monthlySeries(entries, field);
  const first = series[0]?.month ?? "2026-12";
  const months: string[] = [];
  for (let m = first < "2026-12" ? first : "2026-12"; m <= FINAL_MONTH; m = nextMonth(m)) months.push(m);

  const band = months.map((m) => targetFor(m, field));
  const vals = [...series.map((p) => p.value), ...band.flatMap((b) => (b ? [...b] : []))];
  if (vals.length === 0) return <p className="text-sm text-faint">Aún no hay datos de {meta.label.toLowerCase()}.</p>;
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  const padV = Math.max(0.5, (max - min) * 0.12);
  min -= padV;
  max += padV;

  const W = 340;
  const H = 170;
  const pad = { l: 30, r: 8, t: 10, b: 22 };
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, months.length - 1);
  const y = (v: number) => pad.t + ((max - v) * (H - pad.t - pad.b)) / (max - min);
  const idx = (m: string) => months.indexOf(m);

  const bandIdx = band.map((b, i) => (b ? i : -1)).filter((i) => i >= 0);
  const top = bandIdx.map((i) => `${x(i)},${y(Math.max(...band[i]!))}`);
  const bottom = bandIdx
    .slice()
    .reverse()
    .map((i) => `${x(i)},${y(Math.min(...band[i]!))}`);
  const pts = series.filter((p) => idx(p.month) >= 0);
  const ticks = [min + padV, (min + max) / 2, max - padV];

  return (
    <figure>
      <figcaption className="flex items-baseline justify-between text-sm">
        <span className="font-bold">{meta.label}</span>
        <span className="text-xs text-faint">
          <span className="mr-1 inline-block h-2 w-3 bg-arc/20 align-middle" /> objetivo del plan
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={`${meta.label} por mes`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth="0.6" />
            <text x={pad.l - 4} y={y(t) + 3} textAnchor="end" className="fill-faint text-[9px]">
              {fmt(Math.round(t * 2) / 2)}
            </text>
          </g>
        ))}
        {top.length > 1 && <polygon points={[...top, ...bottom].join(" ")} fill="rgb(var(--glow-rgb) / 0.16)" />}
        {pts.length > 1 && (
          <polyline
            points={pts.map((p) => `${x(idx(p.month))},${y(p.value)}`).join(" ")}
            fill="none"
            stroke="var(--color-arc)"
            strokeWidth="2"
          />
        )}
        {pts.map((p) => (
          <g key={p.month}>
            <circle cx={x(idx(p.month))} cy={y(p.value)} r="3.5" fill="var(--color-arc)" />
            <text x={x(idx(p.month))} y={y(p.value) - 7} textAnchor="middle" className="fill-ink text-[9px]">
              {fmt(p.value)}
            </text>
          </g>
        ))}
        {months.map((m, i) => (
          <text key={m} x={x(i)} y={H - 6} textAnchor="middle" className="fill-faint text-[9px]">
            {MONTHS[Number(m.slice(5)) - 1]}
          </text>
        ))}
      </svg>
    </figure>
  );
}

function History({ entries, onEdit }: { entries: readonly BodyEntry[]; onEdit: (d: DayKey) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between py-2 text-left text-sm text-dim"
      >
        <span>Historial de revisiones · {entries.length}</span>
        <span aria-hidden="true" className={`text-faint transition-transform ${open ? "rotate-90" : ""}`}>
          ›
        </span>
      </button>
      {open && (
        <ul className="flex flex-col gap-1.5">
          {[...entries].reverse().map((e) => (
            <li key={e.day}>
              <button
                type="button"
                disabled={e.imported}
                onClick={() => onEdit(e.day)}
                className="w-full border border-line bg-panel/60 px-3 py-2 text-left text-sm disabled:cursor-default"
              >
                <span className="flex justify-between">
                  <span>{formatDayEs(e.day)}</span>
                  <span className="text-xs text-faint">{e.imported ? "del Excel" : "editar"}</span>
                </span>
                <span className="num block text-xs text-dim">
                  {BODY_FIELDS.filter((f) => e.values[f.key] !== undefined)
                    .map((f) => `${f.label.split(" (")[0]} ${fmt(e.values[f.key]!)}`)
                    .join(" · ")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
