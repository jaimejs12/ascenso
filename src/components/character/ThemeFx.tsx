"use client";

import { useEffect, useState } from "react";

/** Partículas pseudoaleatorias pero estables (mismo dibujo en cada carga). */
const PARTICLES = Array.from({ length: 26 }, (_, i) => {
  const r = (n: number) => (((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1) + 1) % 1;
  return {
    left: `${Math.round(r(1) * 100)}%`,
    d: `${(8 + r(2) * 10).toFixed(1)}s`,
    delay: `${(-r(3) * 18).toFixed(1)}s`,
    dx: `${Math.round((r(4) - 0.5) * 80)}px`,
  };
});

/** Cuántas partículas da cada rango: en E el fondo está muerto; en S, a rebosar. */
const BY_RANK: Record<string, number> = { E: 0, D: 4, C: 8, B: 12, A: 20, S: 26 };

/** Fondo animado del tema activo, con intensidad según el rango. Nada con "reducir movimiento". */
export function ThemeFx() {
  const [{ theme, rank }, setState] = useState<{ theme: string | null; rank: string | null }>({ theme: null, rank: null });
  useEffect(() => {
    const html = document.documentElement;
    const read = () => setState({ theme: html.dataset.theme ?? null, rank: html.dataset.rank ?? null });
    read();
    const mo = new MutationObserver(read);
    mo.observe(html, { attributes: true, attributeFilter: ["data-theme", "data-rank"] });
    return () => mo.disconnect();
  }, []);
  if (!theme || !rank) return null;
  let count = BY_RANK[rank] ?? 0;
  // Arco no tiene fondo propio hasta rango B (chispas del sistema).
  if (theme === "arco" && count < 12) return null;
  if (theme === "sombra") count = Math.ceil(count / 2);
  if (count === 0) return null;
  return (
    <div className="theme-fx" data-fx={theme} aria-hidden="true">
      {PARTICLES.slice(0, count).map((p, i) => (
        <i key={i} style={{ left: p.left, ["--d" as string]: p.d, ["--delay" as string]: p.delay, ["--dx" as string]: p.dx }} />
      ))}
    </div>
  );
}
