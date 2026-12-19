"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { loadFxPrefs, playFx } from "@/lib/feedback/fx";
import { FREEZERS_PER_MONTH, STREAK_MIN_RATIO } from "@/lib/game/config";
import { habitActiveOn } from "@/lib/game/types";
import { closeIntro, loadContract, signContract, useIntroOpen, type Contract } from "@/lib/onboarding";
import type { Plan } from "@/lib/plan";
import { useStore } from "@/lib/store/game-store";
import { madridDay } from "@/lib/time/madrid";

const STEPS = ["Sistema", "Rutina", "Reglas", "Pantallas", "Contrato"] as const;

/** Introducción de la primera vez: rutina, reglas, pantallas y contrato con huella (simulada). */
export function Onboarding() {
  const mode = useIntroOpen();
  if (!mode) return null;
  return <IntroFlow key={mode} />;
}

function IntroFlow() {
  const plan = useStore((s) => s.plan);
  const habits = useStore((s) => s.habits);
  const profileName = useStore((s) => s.profile?.displayName);
  const [step, setStep] = useState(0);
  const [contract, setContract] = useState<Contract | null>(() => loadContract());
  const scroller = useRef<HTMLDivElement>(null);

  const name = profileName && profileName !== "Local" ? profileName : "Jugador";
  const today = madridDay();
  const dailies = habits.filter((h) => habitActiveOn(h, today)).map((h) => h.title);

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [step]);

  const last = step === STEPS.length - 1;
  const next = () => (last ? closeIntro() : setStep((s) => s + 1));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="intro-title"
      className="intro-overlay fixed inset-0 z-[70] flex justify-center bg-void/95 backdrop-blur-md"
    >
      <div className="flex h-dvh w-full max-w-lg flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-[calc(env(safe-area-inset-top)+20px)]">
        <ol className="flex gap-1.5" aria-label={`Paso ${step + 1} de ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <li key={s} className="flex-1">
              <span className={`block h-1 ${i <= step ? "bg-arc" : "bg-line"}`} />
              <span className={`mt-1 block text-[10px] uppercase tracking-wider ${i === step ? "text-arc" : "text-faint"}`}>
                {s}
              </span>
            </li>
          ))}
        </ol>

        <div ref={scroller} className="intro-step mt-5 flex-1 overflow-y-auto pb-4" key={step}>
          {step === 0 && <StepSystem name={name} plan={plan} />}
          {step === 1 && <StepRoutine plan={plan} dailies={dailies} />}
          {step === 2 && <StepRules />}
          {step === 3 && <StepScreens />}
          {step === 4 && <StepContract name={name} plan={plan} contract={contract} onSigned={setContract} />}
        </div>

        <div className="flex gap-2 pt-3">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="h-12 w-28 border border-line-bright text-sm text-dim"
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
    </div>
  );
}

function H({ tag, children }: { tag: string; children: React.ReactNode }) {
  return (
    <>
      <p className="sys-tag">[SISTEMA] {tag}</p>
      <h2 id="intro-title" className="mt-2 font-display text-2xl leading-tight">
        {children}
      </h2>
    </>
  );
}

const fmtDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });

function StepSystem({ name, plan }: { name: string; plan: Plan }) {
  return (
    <section>
      <H tag="NUEVO USUARIO DETECTADO">Bienvenido, {name}.</H>
      <p className="mt-4 text-dim">
        Has sido elegido para un programa de {plan.weeks.length} semanas: del {fmtDate(plan.startDate)} al{" "}
        {fmtDate(plan.endDate)}.
      </p>
      <div className="sys-panel mt-5 px-4 py-4">
        <p className="font-bold">El objetivo</p>
        <ul className="mt-2 flex flex-col gap-2 text-sm text-dim">
          <li className="flex gap-2">
            <Icon name="barbell" className="mt-0.5 size-4 shrink-0 text-arc" /> Ganar músculo y fuerza con progresión real.
          </li>
          <li className="flex gap-2">
            <Icon name="run" className="mt-0.5 size-4 shrink-0 text-arc" /> Correr 10 km con soltura.
          </li>
          <li className="flex gap-2">
            <Icon name="moon" className="mt-0.5 size-4 shrink-0 text-arc" /> Dormir, comer y moverte como alguien que
            entrena en serio.
          </li>
        </ul>
      </div>
      <p className="mt-5 text-sm text-dim">
        Cada cosa que hagas da experiencia. Con experiencia subes de nivel; con nivel y constancia, de rango: de{" "}
        <span className="font-bold text-ink">E</span>, el más bajo, a <span className="font-bold text-warn">S</span>.
      </p>
      <p className="mt-3 text-sm text-faint">Son 2 minutos. Al final firmarás tu contrato con el Sistema.</p>
    </section>
  );
}

const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const RUN_LABEL: Record<string, string> = { suave: "Rodaje suave", calidad: "Carrera de calidad", larga: "Tirada larga" };

function StepRoutine({ plan, dailies }: { plan: Plan; dailies: string[] }) {
  const week = useMemo(
    () =>
      WEEKDAYS.map((label, i) => {
        const wd = i + 1;
        const s = plan.schedule[String(wd)] ?? {};
        const gym = s.gym ? plan.sessions.find((x) => x.id === s.gym) : undefined;
        let run: string | null = null;
        if (s.run) {
          const counts = new Map<string, number>();
          for (const r of plan.runs) {
            const d = new Date(`${r.date}T12:00:00Z`).getUTCDay() || 7;
            if (d === wd && r.type !== "test") counts.set(r.type, (counts.get(r.type) ?? 0) + 1);
          }
          const top = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
          run = RUN_LABEL[top ?? ""] ?? "Carrera";
        }
        return { label, gym: gym ? `${gym.name} · ${gym.durationMin} min` : null, run, rest: !!s.rest };
      }),
    [plan],
  );
  return (
    <section>
      <H tag="TU RUTINA">Una semana tipo</H>
      <ul className="sys-panel mt-5 divide-y divide-line">
        {week.map((d) => (
          <li key={d.label} className="flex items-center gap-3 px-4 py-2.5">
            <span className="w-20 shrink-0 text-sm text-faint">{d.label}</span>
            <span className="flex min-w-0 flex-1 flex-col text-sm">
              {d.gym && (
                <span className="flex items-center gap-1.5">
                  <Icon name="barbell" className="size-4 text-arc" />
                  {d.gym}
                </span>
              )}
              {d.run && (
                <span className="flex items-center gap-1.5">
                  <Icon name="run" className="size-4 text-ether" />
                  {d.run}
                </span>
              )}
              {d.rest && <span className="text-dim">Descanso y recuperación</span>}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-faint">
        El plan va por bloques: las cargas y repeticiones cambian, y algunas semanas son de descarga (menos volumen para
        recuperar). La app te dice cada día qué toca.
      </p>
      <p className="mt-5 font-bold">Y todos los días</p>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {dailies.map((t) => (
          <li key={t} className="border border-line bg-panel px-2.5 py-1 text-sm text-dim">
            {t}
          </li>
        ))}
      </ul>
    </section>
  );
}

function StepRules() {
  const pct = Math.round(STREAK_MIN_RATIO * 100);
  const rules: Array<{ icon: IconName; title: string; body: string }> = [
    { icon: "check", title: "Misiones", body: "Marca cada misión al hacerla. Todas dan XP; si haces todas, el día es perfecto y ganas +50 %." },
    {
      icon: "flame",
      title: "Racha",
      body: `Un día cuenta si haces el entreno del día y al menos el ${pct} % de las misiones. La racha multiplica tu XP (hasta ×1,5 a los 30 días). Si un día no cuenta, pierdes XP y la racha vuelve a cero.`,
    },
    { icon: "moon", title: "El día cierra a las 4:00", body: "Lo que hagas de madrugada cuenta para el día anterior." },
    {
      icon: "snow",
      title: "Enfermo o lesionado",
      body: `Tienes ${FREEZERS_PER_MONTH} congeladores al mes: el día no cuenta pero la racha se salva. Entrenar lesionado no da puntos: da semanas perdidas.`,
    },
    { icon: "spark", title: "Rangos", body: "Al llegar al nivel de un rango se abre una prueba de 7 días. Si la superas, asciendes y desbloqueas una habilidad." },
    { icon: "barbell", title: "Sin trampas", body: "Series o kilómetros de más no dan XP extra. Lo que manda es la progresión del plan." },
  ];
  return (
    <section>
      <H tag="REGLAS">Cómo se juega</H>
      <ul className="mt-5 flex flex-col gap-2">
        {rules.map((r) => (
          <li key={r.title} className="sys-panel flex gap-3 px-4 py-3">
            <Icon name={r.icon} className="mt-0.5 size-5 shrink-0 text-arc" />
            <span>
              <span className="block font-bold">{r.title}</span>
              <span className="block text-sm text-dim">{r.body}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function StepScreens() {
  const screens: Array<{ icon: IconName; title: string; body: string }> = [
    {
      icon: "today",
      title: "Hoy",
      body: "Tus misiones del día. Toca una para marcarla; el entreno abre el registro serie a serie con temporizador de descanso. También verás la mazmorra de la semana y tu puesto.",
    },
    { icon: "calendar", title: "Semana", body: "El calendario: qué hiciste cada día y qué toca los próximos." },
    { icon: "trophy", title: "Ranking", body: "La temporada contra 29 cazadores y 5 clanes. Solo una temporada perfecta llega al nº 1." },
    { icon: "chart", title: "Progreso", body: "Gráficas de tus pesos y récords por ejercicio, y de tu ritmo corriendo." },
    { icon: "user", title: "Personaje", body: "Tu rango, tu poder, estadísticas, habilidades, títulos, temas e insignias." },
    { icon: "settings", title: "Ajustes", body: "Misiones fijas, sonido y vibración, recordatorio de la noche y tu cuenta. Desde aquí puedes volver a ver esta introducción." },
  ];
  return (
    <section>
      <H tag="INTERFAZ">Las pantallas</H>
      <p className="mt-3 text-sm text-dim">Están en la barra de abajo.</p>
      <ul className="mt-4 flex flex-col gap-2">
        {screens.map((s) => (
          <li key={s.title} className="flex gap-3 border border-line bg-panel/70 px-4 py-3">
            <Icon name={s.icon} className="mt-0.5 size-6 shrink-0 text-arc" />
            <span>
              <span className="block font-bold">{s.title}</span>
              <span className="block text-sm text-dim">{s.body}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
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
