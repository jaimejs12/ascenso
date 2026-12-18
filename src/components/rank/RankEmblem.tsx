import { useId, type ReactNode } from "react";
import type { RankId } from "@/lib/game/config";

/**
 * Emblema de rango en SVG, por materiales: cuanto más alto el rango, más caro
 * y más recargado.
 *   E  placa de hierro oxidada, agrietada, con un remache perdido.
 *   D  escudo de hierro forjado con remaches.
 *   C  disco de acero con runas que giran.
 *   B  escudo de plata con alas y gemas.
 *   A  obsidiana y oro: llamas, alas grandes, corona, órbita y aura.
 *   S  todo lo de A en oro blanco, con rayos y doble par de alas.
 * `locked` lo pinta en silueta (el rango que estás intentando conquistar).
 * `size` es el tamaño del escudo: las alas de B/A/S lo hacen más ancho.
 */

const VIEW: Record<RankId, [number, number, number, number]> = {
  E: [4, 4, 92, 92],
  D: [4, 2, 92, 96],
  C: [2, 2, 96, 96],
  B: [-24, -8, 148, 108],
  A: [-38, -44, 176, 152],
  S: [-44, -50, 188, 166],
};

const SHIELD = "M50 8 L84 21 L84 55 Q84 79 50 94 Q16 79 16 55 L16 21 Z";
const SHIELD_IN = "M50 16 L77 26.5 L77 54 Q77 73 50 85.5 Q23 73 23 54 L23 26.5 Z";
const PLATE = "22,14 62,12 68,16 78,13 88,27 86,72 75,88 31,87 13,73 14,47 10,40 14,28";

/** Plumas en abanico desde el borde del escudo hacia fuera. */
function wing(side: 1 | -1, feathers: number, reach: number, fill: string, stroke: string, key: string) {
  const out: ReactNode[] = [];
  for (let i = 0; i < feathers; i++) {
    const t = i / Math.max(1, feathers - 1);
    const rootY = 30 + t * 30;
    const rootX = side === 1 ? 80 : 20;
    const tipX = rootX + side * (reach - t * reach * 0.35);
    const tipY = rootY - 26 + t * 30;
    const d = `M${rootX} ${rootY} Q${rootX + side * reach * 0.45} ${rootY - 16 + t * 6} ${tipX} ${tipY} Q${
      rootX + side * reach * 0.55
    } ${rootY + 2} ${rootX} ${rootY + 9} Z`;
    out.push(<path key={`${key}${i}`} d={d} fill={fill} stroke={stroke} strokeWidth="0.8" strokeLinejoin="round" />);
  }
  return out;
}

export function RankEmblem({
  rank,
  size = 96,
  locked = false,
  className = "",
}: {
  rank: RankId;
  size?: number;
  locked?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const id = (n: string) => `${n}-${uid}`;
  const url = (n: string) => `url(#${id(n)})`;
  const [vx, vy, vw, vh] = VIEW[rank];
  const w = (size * vw) / 92;
  const h = (size * vh) / 92;

  const L = locked;
  const sil = "var(--color-panel-2)";
  const silLine = "var(--color-line-bright)";
  const arc = "var(--color-arc)";

  const letter = (fill: string, glow: number, fontSize = 30) => (
    <text
      x="50"
      y="53"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={fontSize}
      fill={L ? "var(--color-faint)" : fill}
      style={{
        fontFamily: "var(--font-display)",
        filter: L || glow === 0 ? "none" : `drop-shadow(0 0 ${glow}px ${rank === "S" ? "#fff6d0" : arc})`,
      }}
    >
      {L ? "?" : rank}
    </text>
  );

  let body: ReactNode;

  if (rank === "E") {
    body = (
      <>
        <defs>
          <radialGradient id={id("rust")} cx="45%" cy="40%" r="70%">
            <stop offset="0" stopColor="#6e5040" />
            <stop offset="0.6" stopColor="#4a3428" />
            <stop offset="1" stopColor="#2c1f18" />
          </radialGradient>
          <filter id={id("grime")} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" />
            <feColorMatrix values="0 0 0 0 0.16  0 0 0 0 0.1  0 0 0 0 0.06  0 0 0 0.75 0" />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
        </defs>
        <polygon points={PLATE} fill={L ? sil : url("rust")} stroke={L ? silLine : "#211611"} strokeWidth="2" />
        {!L && (
          <>
            <polygon points={PLATE} fill="#000" filter={url("grime")} />
            <path d="M28 18 L36 32 L31 42 L40 55" stroke="#140d09" strokeWidth="1.4" fill="none" />
            <path d="M80 58 L70 64 L73 76" stroke="#140d09" strokeWidth="1.2" fill="none" />
            <path d="M62 14 L60 22" stroke="#140d09" strokeWidth="1" fill="none" />
            {[
              [22, 22],
              [78, 22],
              [24, 78],
            ].map(([x, y]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" fill="#3b2a20" stroke="#1a120d" strokeWidth="0.8" />
            ))}
            {/* remache perdido: solo queda el agujero */}
            <circle cx="76" cy="78" r="1.8" fill="#0d0806" />
          </>
        )}
        <g transform="rotate(-4 50 50)">
          {!L && (
            <text
              x="51"
              y="54.5"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="30"
              fill="#140d09"
              style={{ fontFamily: "var(--font-display)" }}
            >
              E
            </text>
          )}
          {letter("#8d7a68", 0)}
        </g>
      </>
    );
  } else if (rank === "D") {
    body = (
      <>
        <defs>
          <linearGradient id={id("iron")} x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0" stopColor="#9aa1ab" />
            <stop offset="0.45" stopColor="#4a5059" />
            <stop offset="1" stopColor="#1f2329" />
          </linearGradient>
        </defs>
        <path d={SHIELD} fill={L ? sil : url("iron")} stroke={L ? silLine : "#b7bec8"} strokeWidth="2.5" />
        <path d={SHIELD_IN} fill={L ? "none" : "#15191e"} stroke={L ? silLine : "#626a75"} strokeWidth="1.5" />
        {!L &&
          [
            [24, 26],
            [76, 26],
            [24, 60],
            [76, 60],
          ].map(([x, y]) => (
            <g key={`${x}-${y}`}>
              <circle cx={x} cy={y} r="2.6" fill="#7c848f" stroke="#2a2f36" strokeWidth="0.8" />
              <circle cx={x - 0.8} cy={y - 0.8} r="0.9" fill="#e3e7ec" />
            </g>
          ))}
        {!L && <path d="M50 20 l3 5 -3 5 -3 -5 Z" fill={arc} opacity="0.7" />}
        {letter("#e6e9ee", 2)}
      </>
    );
  } else if (rank === "C") {
    body = (
      <>
        <defs>
          <radialGradient id={id("steel")} cx="40%" cy="35%" r="75%">
            <stop offset="0" stopColor="#eef3f9" />
            <stop offset="0.45" stopColor="#8994a3" />
            <stop offset="1" stopColor="#2a323d" />
          </radialGradient>
        </defs>
        {!L && <circle cx="50" cy="50" r="47" fill={arc} opacity="0.14" />}
        <circle cx="50" cy="50" r="42" fill={L ? sil : url("steel")} stroke={L ? silLine : arc} strokeWidth="2.5" />
        <circle cx="50" cy="50" r="31" fill={L ? "none" : "#0b1220"} stroke={L ? silLine : arc} strokeWidth="1.2" />
        <g className={L ? "" : "emblem-spin"}>
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <g key={deg} transform={`rotate(${deg} 50 50)`}>
              <path d="M50 10 l3 4.5 -3 4.5 -3 -4.5 Z" fill={L ? silLine : arc} />
              <path d="M46 19.5 h8" stroke={L ? silLine : arc} strokeWidth="1" />
            </g>
          ))}
        </g>
        {letter("#ffffff", 4, 28)}
      </>
    );
  } else if (rank === "B") {
    body = (
      <>
        <defs>
          <linearGradient id={id("silver")} x1="0" y1="0" x2="0.3" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.5" stopColor="#aeb7c6" />
            <stop offset="1" stopColor="#5d6778" />
          </linearGradient>
          <linearGradient id={id("feather")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f4f7fb" />
            <stop offset="1" stopColor="#8f99aa" />
          </linearGradient>
        </defs>
        {wing(-1, 4, 40, L ? sil : url("feather"), L ? silLine : "#5e6878", "wl")}
        {wing(1, 4, 40, L ? sil : url("feather"), L ? silLine : "#5e6878", "wr")}
        <path d={SHIELD} fill={L ? sil : url("silver")} stroke={L ? silLine : "#ffffff"} strokeWidth="2" />
        <path d={SHIELD_IN} fill={L ? "none" : "#0b1220"} stroke={L ? silLine : arc} strokeWidth="1.6" />
        <path d="M50 -1 l5 7 -5 7 -5 -7 Z" fill={L ? sil : arc} stroke={L ? silLine : "#fff"} strokeWidth="0.8" />
        {[20, 80].map((x) => (
          <path key={x} d={`M${x} 36 l3 4 -3 4 -3 -4 Z`} fill={L ? sil : arc} stroke={L ? silLine : "#fff"} strokeWidth="0.6" />
        ))}
        {!L &&
          [
            [-14, 20],
            [112, 24],
            [-6, 70],
            [106, 74],
            [50, 98],
          ].map(([x, y], i) => (
            <circle key={i} className="emblem-twinkle" style={{ animationDelay: `${i * 0.4}s` }} cx={x} cy={y} r="1.6" fill={arc} />
          ))}
        {letter("#ffffff", 6, 28)}
      </>
    );
  } else {
    const S = rank === "S";
    const goldHi = S ? "#ffffff" : "#fff1b0";
    const goldMid = S ? "#ffe9a3" : "#e0a722";
    const goldLo = S ? "#b8901f" : "#6e4a06";
    const glowC = S ? "#ffffff" : arc;
    const flames: ReadonlyArray<readonly [number, number, number, number]> = [
      [50, -40, 1.9, 0],
      [31, -22, 1.3, 0.25],
      [69, -22, 1.3, 0.5],
      [12, -2, 1, 0.15],
      [88, -2, 1, 0.35],
    ];
    body = (
      <>
        <defs>
          <linearGradient id={id("gold")} x1="0" y1="0" x2="0.3" y2="1">
            <stop offset="0" stopColor={goldHi} />
            <stop offset="0.5" stopColor={goldMid} />
            <stop offset="1" stopColor={goldLo} />
          </linearGradient>
          <radialGradient id={id("obsidian")} cx="40%" cy="30%" r="80%">
            <stop offset="0" stopColor={S ? "#3a2a10" : "#2a1840"} />
            <stop offset="0.6" stopColor={S ? "#140c02" : "#0e0716"} />
            <stop offset="1" stopColor="#030205" />
          </radialGradient>
          <linearGradient id={id("flame")} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" style={{ stopColor: S ? "#ffcf4a" : "var(--color-arc)" }} />
            <stop offset="0.6" stopColor={S ? "#fff3c4" : "#ffb020"} />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {!L && <circle className="emblem-aura" cx="50" cy="50" r="58" fill={S ? "#ffcf4a" : arc} opacity="0.25" />}
        {S && !L && (
          <g className="emblem-spin" opacity="0.55">
            {Array.from({ length: 16 }, (_, i) => (
              <polygon key={i} points="49,50 51,50 50,-36" fill="#fff6d0" transform={`rotate(${i * 22.5} 50 50)`} />
            ))}
          </g>
        )}
        {!L &&
          flames.map(([x, y, sc, delay], i) => (
            <path
              key={i}
              className="emblem-flame"
              style={{ animationDelay: `${delay}s`, transformOrigin: `${x}px ${y + 26 * sc}px` }}
              d={`M${x} ${y} C${x + 9 * sc} ${y + 12 * sc} ${x + 9 * sc} ${y + 22 * sc} ${x} ${y + 26 * sc} C${x - 9 * sc} ${
                y + 22 * sc
              } ${x - 9 * sc} ${y + 12 * sc} ${x} ${y} Z`}
              fill={url("flame")}
            />
          ))}
        {S && wing(-1, 4, 34, L ? sil : url("gold"), L ? silLine : goldLo, "sl")}
        {S && wing(1, 4, 34, L ? sil : url("gold"), L ? silLine : goldLo, "sr")}
        {wing(-1, 6, S ? 52 : 48, L ? sil : url("gold"), L ? silLine : goldLo, "al")}
        {wing(1, 6, S ? 52 : 48, L ? sil : url("gold"), L ? silLine : goldLo, "ar")}
        <path d={SHIELD} fill={L ? sil : url("obsidian")} stroke={L ? silLine : url("gold")} strokeWidth="4" />
        <path d={SHIELD_IN} fill="none" stroke={L ? silLine : goldMid} strokeWidth="0.9" opacity="0.8" />
        <path
          d="M34 10 L38 -4 L44 6 L50 -10 L56 6 L62 -4 L66 10 Z"
          fill={L ? sil : url("gold")}
          stroke={L ? silLine : goldLo}
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
        {!L && (
          <>
            <circle cx="50" cy="-5" r="2" fill={glowC} />
            <circle cx="38" cy="1" r="1.4" fill={glowC} />
            <circle cx="62" cy="1" r="1.4" fill={glowC} />
            <g className="emblem-spin-rev">
              <circle cx="50" cy="50" r="47" fill="none" stroke={goldMid} strokeWidth="1" strokeDasharray="2 5" opacity="0.8" />
            </g>
            <g className="emblem-orbit">
              {[0, 120, 240].map((deg) => (
                <circle
                  key={deg}
                  cx={50 + Math.cos((deg * Math.PI) / 180) * 60}
                  cy={50 + Math.sin((deg * Math.PI) / 180) * 60}
                  r="2.4"
                  fill={glowC}
                  style={{ filter: `drop-shadow(0 0 3px ${glowC})` }}
                />
              ))}
            </g>
          </>
        )}
        <g className={S && !L ? "emblem-glitch" : ""}>{letter(S ? "#fffdf2" : "#fff3c4", S ? 10 : 7, 30)}</g>
      </>
    );
  }

  return (
    <svg
      viewBox={`${vx} ${vy} ${vw} ${vh}`}
      width={w}
      height={h}
      className={`emblem ${L ? "emblem-locked" : ""} ${className}`}
      role="img"
      aria-label={L ? `Emblema del rango ${rank} (por conquistar)` : `Emblema del rango ${rank}`}
      style={{ overflow: "visible" }}
    >
      {body}
    </svg>
  );
}
