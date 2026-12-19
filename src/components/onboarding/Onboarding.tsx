"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { RankEmblem } from "@/components/rank/RankEmblem";
import { loadFxPrefs, playFx } from "@/lib/feedback/fx";
import { FREEZERS_PER_MONTH, RANKS, STREAK_MIN_RATIO, type RankId } from "@/lib/game/config";
import { closeIntro, loadContract, signContract, useIntroOpen, type Contract } from "@/lib/onboarding";
import type { Plan } from "@/lib/plan";
import { useStore } from "@/lib/store/game-store";

/**
 * Introducción de la primera vez, contada con capturas reales de la app
 * (public/intro, generadas con scripts/intro-shots.mjs), y contrato con huella simbólica.
 */
const STEPS = ["Tú", "Rangos", "Ascenso", "Hoy", "Entreno", "Temporada", "Progreso", "Contrato"] as const;

export function Onboarding() {
  const mode = useIntroOpen();
  if (!mode) return null;
  return <IntroFlow key={mode} />;
}

function IntroFlow() {
  const plan = useStore((s) => s.plan);
  const profileName = useStore((s) => s.profile?.displayName);
  const [step, setStep] = useState(0);
  const [contract, setContract] = useState<Contract | null>(() => loadContract());
  const [zoom, setZoom] = useState<Shot | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const name = profileName && profileName !== "Local" ? profileName : "Jugador";

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [step]);

  const last = step === STEPS.length - 1;
  const next = () => (last ? closeIntro() : setStep((s) => s + 1));
  const open = (shot: Shot) => setZoom(shot);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="intro-title"
      className="intro-overlay fixed inset-0 z-[70] flex justify-center bg-void/95 backdrop-blur-md"
    >
      <div className="flex h-dvh w-full max-w-lg flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-[calc(env(safe-area-inset-top)+16px)]">
        <div className="flex items-center gap-3">
          <ol className="flex flex-1 gap-1" aria-label={`Paso ${step + 1} de ${STEPS.length}: ${STEPS[step]}`}>
            {STEPS.map((s, i) => (
              <li key={s} className={`h-1 flex-1 ${i <= step ? "bg-arc" : "bg-line"}`} />
            ))}
          </ol>
          {!last && (
            <button type="button" onClick={() => setStep(STEPS.length - 1)} className="text-xs text-faint">
              Saltar
            </button>
          )}
        </div>

        <div
          ref={scroller}
          key={step}
          className={`intro-step mt-4 flex min-h-0 flex-1 flex-col ${last ? "overflow-y-auto" : "overflow-hidden"}`}
        >
          {step === 0 && <StepYou name={name} plan={plan} open={open} />}
          {step === 1 && <StepRanks open={open} />}
          {step === 2 && <StepAscend open={open} />}
          {step === 3 && <StepToday open={open} />}
          {step === 4 && <StepWorkout open={open} />}
          {step === 5 && <StepSeason open={open} />}
          {step === 6 && <StepProgress open={open} />}
          {step === 7 && <StepContract name={name} plan={plan} contract={contract} onSigned={setContract} />}
        </div>

        <div className="flex gap-2 pt-3">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="h-12 w-24 border border-line-bright text-sm text-dim"
            >
              Atrás
            </button>
          )}
          <button
            type="button"
            onClick={next}
            disabled={last && !contract}
            className="h-12 flex-1 bg-arc font-display text-[12px] tracking-[0.14em] text-void disabled:bg-panel-2 disabled:text-faint"
          >
            {last ? (contract ? "ENTRAR EN EL SISTEMA" : "FIRMA PARA CONTINUAR") : "SIGUIENTE"}
          </button>
        </div>
      </div>
      {zoom && <Lightbox shot={zoom} onClose={() => setZoom(null)} />}
    </div>
  );
}

interface Shot {
  src: string;
  alt: string;
}
type Open = (s: Shot) => void;

const shot = (name: string, alt: string): Shot => ({ src: `/intro/${name}.webp`, alt });

function H({ tag, children }: { tag: string; children: React.ReactNode }) {
  return (
    <>
      <p className="sys-tag">[SISTEMA] {tag}</p>
      <h2 id="intro-title" className="mt-1.5 font-display text-[22px] leading-tight">
        {children}
      </h2>
    </>
  );
}

function Lead({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-sm leading-relaxed text-dim">{children}</p>;
}

/** Captura dentro de un marco de móvil; se ajusta a la altura disponible. Toca para ampliar. */
function Phone({ s, open, priority, half }: { s: Shot; open: Open; priority?: boolean; half?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => open(s)}
      aria-label={`Ampliar captura: ${s.alt}`}
      className={`phone-frame relative block aspect-[390/844] overflow-hidden rounded-[20px] border border-line-bright bg-void ${
        // Dos a la vez: manda el ancho y, si no cabe en alto, se recorta por abajo (nunca por los lados).
        half ? "max-h-full w-[calc(50%-6px)] self-start" : "h-full max-w-full"
      }`}
    >
      <Image
        src={s.src}
        alt={s.alt}
        width={780}
        height={1688}
        priority={priority}
        unoptimized
        draggable={false}
        className="size-full object-cover object-top"
      />
    </button>
  );
}

function Stage({ children }: { children: React.ReactNode }) {
  return <div className="mt-4 flex min-h-0 flex-1 justify-center gap-3">{children}</div>;
}

function Lightbox({ shot: s, onClose }: { shot: Shot; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Cerrar captura"
      className="fixed inset-0 z-[80] grid place-items-center bg-void/95 p-3"
    >
      <Image
        src={s.src}
        alt={s.alt}
        width={780}
        height={1688}
        unoptimized
        className="h-auto max-h-[94dvh] w-auto rounded-[20px] border border-line-bright"
      />
    </button>
  );
}

const fmtDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "long" });

function StepYou({ name, plan, open }: { name: string; plan: Plan; open: Open }) {
  return (
    <>
      <H tag="NUEVO USUARIO DETECTADO">Bienvenido, {name}. Esto eres hoy.</H>
      <Lead>
        <span className="font-bold text-ink">Rango E</span>, el más bajo: todo gris, sin brillo y con zonas selladas. Tienes del{" "}
        {fmtDate(plan.startDate)} al {fmtDate(plan.endDate)} para cambiarlo.
      </Lead>
      <Stage>
        <Phone s={shot("hoy-e", "Pantalla Hoy en rango E")} open={open} priority />
      </Stage>
    </>
  );
}

const RANK_COPY: Record<RankId, string> = {
  E: "Placa oxidada, sin color y un pitido seco. Estadísticas, títulos y temas sellados.",
  D: "Se va el óxido, vuelven el color y la melodía. Habilidad: Segundo aliento.",
  C: "Escudo con brillo y partículas por la pantalla. Habilidad: Día de caza (XP ×2 un día a la semana).",
  B: "Escudo con alas y más luz en toda la app. Habilidad: Escudo (los días fallados restan la mitad).",
  A: "Oro, alas y llamas; cada sonido con un grave debajo. Habilidad: Dominio (día perfecto +75 %).",
  S: "Nadie lo ha visto todavía. Se desvela cuando llegues.",
};

function StepRanks({ open }: { open: Open }) {
  const [rank, setRank] = useState<RankId>("B");
  const info = RANKS.find((r) => r.id === rank)!;
  const lc = rank.toLowerCase();
  return (
    <>
      <H tag="RANGOS">Y esto es lo que te espera</H>
      <div className="mt-3 grid grid-cols-6 gap-1" role="tablist" aria-label="Rango">
        {RANKS.map((r) => (
          <button
            key={r.id}
            type="button"
            role="tab"
            aria-selected={rank === r.id}
            onClick={() => setRank(r.id)}
            className={`h-10 font-display text-sm ${
              rank === r.id ? "bg-arc text-void" : "border border-line text-dim"
            } ${r.id === "S" && rank !== "S" ? "text-warn" : ""}`}
          >
            {r.id}
          </button>
        ))}
      </div>
      <p className="mt-2.5 text-sm leading-relaxed text-dim" aria-live="polite">
        <span className="font-bold text-ink">
          {info.title} · nivel {info.minLevel}.
        </span>{" "}
        {RANK_COPY[rank]}
      </p>
      <Stage>
        {rank === "S" ? (
          <div className="grid w-full place-items-center border border-dashed border-line-bright">
            <div className="flex flex-col items-center gap-3">
              <RankEmblem rank="S" size={120} locked />
              <span className="font-display text-3xl tracking-[0.3em] text-faint">???</span>
            </div>
          </div>
        ) : (
          <>
            <Phone s={shot(`hoy-${lc}`, `Pantalla Hoy en rango ${rank}`)} open={open} half />
            <Phone s={shot(`personaje-${lc}`, `Personaje en rango ${rank}`)} open={open} half />
          </>
        )}
      </Stage>
    </>
  );
}

function StepAscend({ open }: { open: Open }) {
  return (
    <>
      <H tag="ASCENSO">Cómo se sube de rango</H>
      <Lead>
        Cada 10 niveles se abre una <span className="font-bold text-ink">prueba de 7 días</span> con requisitos del plan:
        días perfectos, récords, tiradas. Si la superas, asciendes y ganas la habilidad del rango. Si fallas, la repites.
      </Lead>
      <Stage>
        <Phone s={shot("prueba", "Prueba de ascenso en curso")} open={open} />
      </Stage>
    </>
  );
}

function StepToday({ open }: { open: Open }) {
  const pct = Math.round(STREAK_MIN_RATIO * 100);
  return (
    <>
      <H tag="HOY">Tus misiones del día</H>
      <ul className="mt-2 flex flex-col gap-1 text-sm leading-snug text-dim">
        <li>
          <span className="text-ink">Racha:</span> entreno y el {pct} % de las misiones. Multiplica tu XP hasta ×1,5.
        </li>
        <li>
          <span className="text-ink">Día perfecto:</span> todas, +50 % de XP. Fallar un día resta XP.
        </li>
        <li>
          <span className="text-ink">El día cierra a las 4:00.</span> ¿Enfermo o lesionado? {FREEZERS_PER_MONTH} congeladores al
          mes.
        </li>
      </ul>
      <Stage>
        <Phone s={shot("hoy-c", "Pantalla Hoy")} open={open} />
      </Stage>
    </>
  );
}

function StepWorkout({ open }: { open: Open }) {
  return (
    <>
      <H tag="ENTRENO">Serie a serie</H>
      <Lead>
        Con el peso de la última vez y cuándo subir, temporizador de descanso y aviso de récord. Las series de más no dan
        XP: manda el plan.
      </Lead>
      <Stage>
        <Phone s={shot("entreno", "Registro de un entreno")} open={open} />
      </Stage>
    </>
  );
}

function StepSeason({ open }: { open: Open }) {
  return (
    <>
      <H tag="TEMPORADA">No estás solo</H>
      <Lead>
        29 cazadores y 5 clanes compiten contigo hasta el 24 de junio, y cada semana hay una mazmorra con +150 XP. El nº 1
        solo se alcanza con una temporada perfecta.
      </Lead>
      <Stage>
        <Phone s={shot("ranking", "Clasificación de la temporada")} open={open} />
      </Stage>
    </>
  );
}

function StepProgress({ open }: { open: Open }) {
  return (
    <>
      <H tag="SEGUIMIENTO">Tu semana y tu evolución</H>
      <Lead>
        <span className="text-ink">Semana:</span> qué toca cada día y qué hiciste. <span className="text-ink">Progreso:</span>{" "}
        tus pesos, récords y ritmo corriendo. Toca una captura para verla en grande.
      </Lead>
      <Stage>
        <Phone s={shot("semana", "Calendario de la semana")} open={open} half />
        <Phone s={shot("progreso", "Gráficas de progreso")} open={open} half />
      </Stage>
    </>
  );
}

const HOLD_MS = 1800;

function StepContract({
  name,
  plan,
  contract,
  onSigned,
}: {
  name: string;
  plan: Plan;
  contract: Contract | null;
  onSigned: (c: Contract) => void;
}) {
  const clauses = [
    `Cumpliré el plan de ${plan.weeks.length} semanas: entrenos, carreras y misiones diarias.`,
    "Marcaré solo lo que haya hecho de verdad. El Sistema no puede comprobarlo; yo sí.",
    "Si estoy enfermo o lesionado, pararé y usaré un congelador. No entrenaré con dolor.",
    "No haré series ni kilómetros de más para ganar XP: manda la progresión.",
    "Dormiré y comeré como dice el plan, porque ahí también se crece.",
    "Si fallo un día, volveré al siguiente.",
  ];
  return (
    <section>
      <H tag="CONTRATO">Contrato del Jugador</H>
      <div className="contract-paper sys-panel mt-5 px-4 py-4">
        <p className="text-sm text-dim">
          Yo, <span className="font-bold text-ink">{name}</span>, acepto las condiciones del Sistema desde el{" "}
          {fmtDate(plan.startDate)} hasta el {fmtDate(plan.endDate)}:
        </p>
        <ol className="mt-3 flex list-decimal flex-col gap-1.5 pl-5 text-sm marker:text-arc">
          {clauses.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-faint">
          A cambio, el Sistema registrará cada avance y no olvidará ninguno.
        </p>
      </div>
      <FingerprintPad contract={contract} onSigned={() => onSigned(signContract(name))} />
    </section>
  );
}

function FingerprintPad({ contract, onSigned }: { contract: Contract | null; onSigned: () => void }) {
  const [progress, setProgress] = useState(contract ? 1 : 0);
  const [holding, setHolding] = useState(false);
  const raf = useRef<number | null>(null);
  const startAt = useRef(0);
  const lastBuzz = useRef(0);
  const signed = contract !== null;

  const stop = () => {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = null;
    setHolding(false);
    if (!signed) setProgress(0);
  };

  const start = () => {
    if (signed || raf.current) return;
    const haptics = loadFxPrefs().haptics && "vibrate" in navigator;
    startAt.current = performance.now();
    lastBuzz.current = 0;
    setHolding(true);
    const tick = (now: number) => {
      const p = Math.min(1, (now - startAt.current) / HOLD_MS);
      setProgress(p);
      if (haptics && now - lastBuzz.current > 260) {
        navigator.vibrate(8);
        lastBuzz.current = now;
      }
      if (p >= 1) {
        raf.current = null;
        setHolding(false);
        playFx("record");
        onSigned();
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => {
    if (raf.current) cancelAnimationFrame(raf.current);
  }, []);

  const when = contract
    ? new Date(contract.signedAt).toLocaleString("es-ES", {
        timeZone: "Europe/Madrid",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <div className="mt-6 flex flex-col items-center">
      <button
        type="button"
        aria-label={signed ? "Contrato firmado" : "Mantén pulsado para firmar con tu huella"}
        aria-disabled={signed}
        data-state={signed ? "signed" : holding ? "scanning" : "idle"}
        className="fp-pad relative grid size-36 touch-none select-none place-items-center rounded-full border border-line-bright bg-panel"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          start();
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onLostPointerCapture={stop}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) {
            e.preventDefault();
            start();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " " || e.key === "Enter") stop();
        }}
      >
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r="47" fill="none" stroke="var(--color-line)" strokeWidth="2" />
          <circle
            cx="50"
            cy="50"
            r="47"
            fill="none"
            stroke={signed ? "var(--color-ok)" : "var(--color-arc)"}
            strokeWidth="2.5"
            pathLength={1}
            strokeDasharray={`${progress} 1`}
          />
        </svg>
        <Fingerprint progress={progress} signed={signed} scanning={holding} />
      </button>
      <p className="mt-3 h-10 text-center text-sm" aria-live="polite">
        {signed ? (
          <>
            <span className="font-display text-[12px] tracking-[0.14em] text-ok">CONTRATO FIRMADO</span>
            <span className="block text-xs text-faint">
              {contract!.id} · {when}
            </span>
          </>
        ) : holding ? (
          <span className="text-arc">Escaneando… {Math.round(progress * 100)} %</span>
        ) : (
          <span className="text-dim">Mantén el dedo sobre la huella para firmar</span>
        )}
      </p>
      <p className="text-[11px] text-faint">Firma simbólica: la app no lee ni guarda tu huella.</p>
    </div>
  );
}

/** Crestas de huella dibujadas a mano: arcos concéntricos con huecos irregulares. */
const RIDGES: Array<[number, number, number]> = [
  // [radio, ángulo inicial, ángulo final] en grados (0 = derecha, sentido horario).
  [4, 200, 520],
  [8, 160, 470],
  [12, 190, 500],
  [16, 150, 395],
  [16, 420, 480],
  [20, 175, 455],
  [24, 165, 330],
  [24, 350, 440],
  [28, 185, 425],
  [32, 200, 340],
];

function arc(r: number, a0: number, a1: number) {
  const cx = 32;
  const cy = 35;
  const ry = r * 1.1;
  const pt = (a: number) => {
    const t = (a * Math.PI) / 180;
    return `${(cx + r * Math.cos(t)).toFixed(2)} ${(cy + ry * Math.sin(t)).toFixed(2)}`;
  };
  return `M ${pt(a0)} A ${r} ${ry} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${pt(a1)}`;
}

function Fingerprint({ progress, signed, scanning }: { progress: number; signed: boolean; scanning: boolean }) {
  const clipY = 70 - 70 * progress;
  return (
    <svg viewBox="0 0 64 70" className="relative size-24 overflow-visible" aria-hidden="true">
      <defs>
        <clipPath id="fp-fill">
          <rect x="-4" y={clipY} width="72" height="80" />
        </clipPath>
      </defs>
      <g fill="none" strokeLinecap="round" strokeWidth="2.2">
        <g stroke="var(--color-line-bright)">
          {RIDGES.map(([r, a, b]) => (
            <path key={`${r}-${a}`} d={arc(r, a, b)} />
          ))}
        </g>
        <g
          stroke={signed ? "var(--color-ok)" : "var(--color-arc)"}
          clipPath="url(#fp-fill)"
          className={signed ? "fp-glow" : undefined}
        >
          {RIDGES.map(([r, a, b]) => (
            <path key={`${r}-${a}`} d={arc(r, a, b)} />
          ))}
        </g>
      </g>
      {scanning && <line x1="0" x2="64" y1={clipY} y2={clipY} className="fp-scan" />}
    </svg>
  );
}
