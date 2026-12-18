"use client";

import { useState } from "react";

export interface ChartPoint {
  label: string;
  value: number;
}

/**
 * Gráfica de una sola serie, en SVG propio (sin librerías).
 * `invert`: para ritmos, donde menos es mejor y debe verse "subiendo".
 */
export function LineChart({
  points,
  format,
  invert = false,
  color = "var(--color-arc)",
  ariaLabel,
}: {
  points: ChartPoint[];
  format: (v: number) => string;
  invert?: boolean;
  color?: string;
  ariaLabel: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  if (points.length === 0) return null;

  const W = 340;
  const H = 150;
  const pad = { l: 8, r: 8, t: 16, b: 22 };
  const values = points.map((p) => p.value);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  min -= span * 0.12;
  max += span * 0.12;
  const x = (i: number) => pad.l + (points.length === 1 ? (W - pad.l - pad.r) / 2 : (i / (points.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => {
    const t = (v - min) / (max - min);
    return pad.t + (invert ? t : 1 - t) * (H - pad.t - pad.b);
  };
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const area = `${path} L${x(points.length - 1).toFixed(1)},${H - pad.b} L${x(0).toFixed(1)},${H - pad.b} Z`;
  const shown = active ?? points.length - 1;
  const gid = `g-${ariaLabel.replace(/\W/g, "")}`;

  return (
    <figure className="m-0">
      <figcaption className="num flex items-baseline justify-between text-sm">
        <span className="text-dim">{points[shown].label}</span>
        <span className="font-display text-lg" style={{ color }}>
          {format(points[shown].value)}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-1 w-full touch-none"
        role="img"
        aria-label={ariaLabel}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          let best = 0;
          for (let i = 1; i < points.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
          setActive(best);
        }}
        onPointerLeave={() => setActive(null)}
      >
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.28" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="var(--color-line)" />
        {points.length > 1 && <path d={area} fill={`url(#${gid})`} />}
        <path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle
            key={`${p.label}-${i}`}
            cx={x(i)}
            cy={y(p.value)}
            r={i === shown ? 5 : 3}
            fill={i === shown ? color : "var(--color-void)"}
            stroke={color}
            strokeWidth="2"
          />
        ))}
        <text x={pad.l} y={H - 6} fill="var(--color-faint)" fontSize="11">
          {points[0].label}
        </text>
        {points.length > 1 && (
          <text x={W - pad.r} y={H - 6} fill="var(--color-faint)" fontSize="11" textAnchor="end">
            {points[points.length - 1].label}
          </text>
        )}
      </svg>
    </figure>
  );
}
