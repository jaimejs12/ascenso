"use client";

import type { StatView } from "@/lib/game/character";

/**
 * Radar de 5 estadísticas (SVG propio). Escala común: el máximo es la mayor
 * de las estadísticas o 10, para que al principio no parezca vacío ni lleno.
 * En hueco, cómo estabas hace 30 días.
 */
export function StatRadar({ now, before }: { now: StatView[]; before: StatView[] }) {
  const size = 300;
  const c = size / 2;
  const r = 104;
  const max = Math.max(10, ...now.map((s) => s.level));
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / now.length;
  const pt = (i: number, value: number) => {
    const k = (value / max) * r;
    return [c + Math.cos(angle(i)) * k, c + Math.sin(angle(i)) * k] as const;
  };
  const poly = (list: StatView[]) => list.map((s, i) => pt(i, s.level).join(",")).join(" ");

  return (
    <svg
      viewBox={`-48 0 ${size + 96} ${size}`}
      className="mx-auto block w-full max-w-[380px]"
      role="img"
      aria-label={`Estadísticas: ${now.map((s) => `${s.name} nivel ${s.level}`).join(", ")}`}
    >
      <defs>
        <radialGradient id="radar-fill" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="var(--color-arc)" stopOpacity="0.15" />
          <stop offset="1" stopColor="var(--color-arc)" stopOpacity="0.45" />
        </radialGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon
          key={f}
          points={now.map((_, i) => pt(i, max * f).join(",")).join(" ")}
          fill="none"
          stroke="var(--color-line)"
          strokeWidth={f === 1 ? 1.5 : 1}
        />
      ))}
      {now.map((_, i) => {
        const [x, y] = pt(i, max);
        return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="var(--color-line)" />;
      })}
      <polygon points={poly(before)} fill="none" stroke="var(--color-dim)" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.7" />
      <polygon
        points={poly(now)}
        fill="url(#radar-fill)"
        stroke="var(--color-arc)"
        strokeWidth="2.5"
        strokeLinejoin="round"
        style={{ filter: "drop-shadow(0 0 8px rgb(var(--glow-rgb) / calc(0.6 * var(--glow-k))))" }}
      />
      {now.map((s, i) => {
        const [x, y] = pt(i, s.level);
        return <circle key={s.key} cx={x} cy={y} r="4" fill="var(--color-arc)" />;
      })}
      {now.map((s, i) => {
        const [x, y] = pt(i, max * 1.24);
        return (
          <g key={`l-${s.key}`}>
            <text x={x} y={y - 4} textAnchor="middle" fill="var(--color-dim)" fontSize="10" fontFamily="var(--font-display)" letterSpacing="0.08em">
              {s.name.toUpperCase()}
            </text>
            <text x={x} y={y + 12} textAnchor="middle" fill="var(--color-ink)" fontSize="15" fontWeight="900">
              {s.level}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
