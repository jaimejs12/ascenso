"use client";

import { useMemo } from "react";
import { Icon } from "@/components/ui/Icon";
import { computeStats } from "@/lib/game/character";
import { RANKS } from "@/lib/game/config";
import { RANKS as RANK_LIST, SKILLS } from "@/lib/game/config";
import { activeTheme, activeTitle, computeBadgeMetrics, computeTieredBadges, isThemeUnlocked, THEMES, TIERS, TITLES } from "@/lib/game/unlocks";
import { RankEmblem } from "@/components/rank/RankEmblem";
import { powerFor } from "@/lib/game/power";
import { usePower } from "@/lib/rank/use-power";

const fmtN = new Intl.NumberFormat("es-ES");
/** El emblema principal crece con el rango: en E es una placa pequeña. */
const HERO_SIZE: Record<string, number> = { E: 72, D: 84, C: 96, B: 104, A: 112, S: 118 };
const fmtX = (n: number) => (n >= 10 ? String(Math.round(n)) : n.toFixed(1).replace(".", ","));

/** Zona bloqueada en rango E (nunca algo necesario para registrar). */
function Sealed({ name, what }: { name: string; what: string }) {
  return (
    <section className="sealed mt-8 px-4 py-6" aria-label={`${name}: sellado hasta rango D`}>
      <div className="sealed-chain top-5 -rotate-6" aria-hidden="true" />
      <div className="sealed-chain bottom-6 rotate-3" aria-hidden="true" />
      <div className="relative text-center">
        <Icon name="lock" className="mx-auto size-6 text-faint" />
        <p className="mt-2 font-display text-[11px] tracking-[0.14em] text-bad">ACCESO DENEGADO · RANGO D</p>
        <p className="mt-1 font-display text-base text-dim">{name}</p>
        <p className="mt-1 text-sm text-faint">Supera la prueba de rango D para desbloquear {what}.</p>
      </div>
    </section>
  );
}
import { saveProfilePrefs, useStore } from "@/lib/store/game-store";
import { useGame } from "@/lib/store/use-game";
import { addDays } from "@/lib/time/madrid";
import { recordDays } from "@/lib/training/logic";
import { useLogs } from "@/lib/training/store";
import { StatRadar } from "./StatRadar";
import { Collection } from "@/components/panels/Panels";

export function CharacterScreen() {
  const game = useGame();
  const power = usePower(game);
  const profile = useStore((s) => s.profile);
  const sets = useLogs((s) => s.sets);
  const runs = useLogs((s) => s.runs);
  const records = useMemo(() => recordDays(sets), [sets]);

  const view = useMemo(() => {
    if (!game) return null;
    const monthAgo = addDays(game.today.day, -30);
    return {
      now: computeStats(game.days, records),
      before: computeStats(game.days, records, monthAgo),
      badges: computeTieredBadges(computeBadgeMetrics(game, sets, runs, records.length)),
    };
  }, [game, records, runs, sets]);

  if (!game || !view) return null;
  const rank = RANKS.find((r) => r.id === game.rank) ?? RANKS[0];
  const title = activeTitle(profile?.title, game.level);
  const theme = activeTheme(profile?.theme, game.level, game.rank);
  const tiersWon = view.badges.reduce((acc, b) => acc + b.tier, 0);
  const rankIdx = RANK_LIST.findIndex((r) => r.id === game.rank);
  const nextRankId = RANK_LIST[rankIdx + 1]?.id ?? null;
  const sealed = game.rank === "E";

  return (
    <main className="pb-6 pt-8">
      <p className="sys-tag">[SISTEMA] PERSONAJE</p>
      <div className="mt-4 flex flex-col items-center text-center">
        <RankEmblem rank={game.rank} size={HERO_SIZE[game.rank]} />
        <h1 className="mt-3 font-display text-2xl leading-tight">{title.name}</h1>
        <p className="mt-1 text-dim">
          Nivel {game.level} · Rango {rank.id} · {rank.title}
        </p>
      </div>

      {power && (
        <section className="sys-panel mt-6 px-4 py-4" aria-label="Poder">
          <p className="sys-label">Poder</p>
          <p className="num mt-1 font-display text-4xl leading-none text-arc">{fmtN.format(power.now)}</p>
          <p className="mt-2 text-sm text-dim">
            {power.factor >= 1.05 && power.daysAgo >= 7 ? (
              <>
                <span className="font-bold text-ok">×{fmtX(power.factor)}</span> más poderoso que hace {power.daysAgo} días.
              </>
            ) : (
              <>Hace {power.daysAgo} días: {fmtN.format(power.before)}.</>
            )}
          </p>
          {nextRankId && (
            <p className="mt-1 text-sm text-faint">
              En rango {nextRankId}, con las mismas estadísticas: {fmtN.format(powerFor(power.statSum, nextRankId))}.
            </p>
          )}
          <p className="mt-2 text-xs text-faint">Estadísticas × rango. Cada rango multiplica tu poder por 3.</p>
        </section>
      )}

      <Collection game={game} />

      <section className="mt-8" aria-labelledby="habilidades">
        <h2 id="habilidades" className="font-display text-base">
          Habilidades
        </h2>
        <p className="mt-1 text-sm text-dim">Se ganan superando la prueba de ascenso de cada rango.</p>
        <ul className="mt-3 flex flex-col gap-2">
          {SKILLS.map((sk) => {
            const owned = game.skills.includes(sk.id);
            const skIdx = RANK_LIST.findIndex((r) => r.id === sk.rank);
            const isNext = skIdx === rankIdx + 1;
            return (
              <li
                key={sk.id}
                className={`sys-panel flex items-start gap-3 px-4 py-3 ${owned ? "" : "opacity-80"}`}
              >
                <RankEmblem rank={sk.rank} size={40} locked={!owned} className="shrink-0" />
                <div className="min-w-0">
                  <p className={`font-bold ${owned ? "text-ink" : "text-dim"}`}>
                    {sk.name}
                    <span className="ml-2 font-display text-[10px] tracking-[0.12em] text-faint">
                      {owned ? "ACTIVA" : isNext ? `PRÓXIMA · RANGO ${sk.rank}` : `RANGO ${sk.rank}`}
                    </span>
                  </p>
                  <p className={`mt-0.5 text-sm ${owned ? "text-dim" : "text-faint"}`}>{sk.desc}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {sealed ? (
        <Sealed name="Estadísticas" what="el radar y el detalle de tus cinco estadísticas" />
      ) : (
        <>
      <section className="sys-panel mt-6 px-2 pb-4 pt-5" aria-labelledby="stats">
        <h2 id="stats" className="sr-only">
          Estadísticas
        </h2>
        <StatRadar now={view.now} before={view.before} />
        <p className="mt-1 flex items-center justify-center gap-4 text-xs text-dim">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-5 bg-arc" aria-hidden="true" /> Ahora
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-5 border-t-2 border-dashed border-dim" aria-hidden="true" /> Hace 30 días
          </span>
        </p>
      </section>

      <ul className="mt-4 flex flex-col gap-2">
        {view.now.map((s, i) => {
          const gained = s.points - view.before[i].points;
          return (
            <li key={s.key} className="sys-panel px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-display text-sm">{s.name}</span>
                <span className="num text-sm">
                  <span className="font-black text-ink">Nv. {s.level}</span>
                  {gained > 0 && <span className="text-ok"> · +{gained} este mes</span>}
                </span>
              </div>
              <div className="mt-2 h-1.5 bg-panel-2" aria-hidden="true">
                <div className="h-full bg-arc shadow-[0_0_8px_rgb(var(--glow-rgb))]" style={{ width: `${s.ratio * 100}%` }} />
              </div>
              <p className="mt-1.5 text-xs text-faint">Sube con: {s.feeds}</p>
            </li>
          );
        })}
      </ul>

        </>
      )}

      {sealed ? (
        <Sealed name="Títulos" what="elegir el título que te representa" />
      ) : (
        <>
      <section className="mt-8" aria-labelledby="titulos">
        <h2 id="titulos" className="font-display text-base">
          Títulos
        </h2>
        <p className="mt-1 text-sm text-dim">Se desbloquean al subir de nivel. Toca uno para llevarlo.</p>
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {TITLES.map((t) => {
            const unlocked = t.minLevel <= game.level;
            const active = t.id === title.id;
            return (
              <li key={t.id}>
                <button
                  type="button"
                  disabled={!unlocked}
                  aria-pressed={active}
                  onClick={() => void saveProfilePrefs({ title: t.id })}
                  className={`flex min-h-16 w-full flex-col items-start justify-center border px-3 py-2 text-left transition active:scale-[0.98] ${
                    active
                      ? "border-arc bg-arc/10 text-ink shadow-sys"
                      : unlocked
                        ? "border-line bg-panel text-ink"
                        : "border-line/60 bg-deep text-faint"
                  }`}
                >
                  <span className="font-bold leading-tight">{unlocked ? t.name : "???"}</span>
                  <span className="mt-0.5 text-xs text-faint">
                    {active ? "Llevando" : unlocked ? `Nivel ${t.minLevel}` : `Se desbloquea en el nivel ${t.minLevel}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

        </>
      )}

      {sealed ? (
        <Sealed name="Temas" what="los mundos: Brasa, Escarcha, Tormenta, Sombra y Monarca" />
      ) : (
        <>
      <section className="mt-8" aria-labelledby="temas">
        <h2 id="temas" className="font-display text-base">
          Temas
        </h2>
        <p className="mt-1 text-sm text-dim">Cada tema cambia el fondo, la barra de nivel, los marcos, los sonidos y la subida de nivel.</p>
        <ul className="mt-3 flex flex-col gap-2">
          {THEMES.map((t) => {
            const unlocked = isThemeUnlocked(t, game.level, game.rank);
            const active = t.id === theme.id;
            return (
              <li key={t.id}>
                <button
                  type="button"
                  disabled={!unlocked}
                  aria-pressed={active}
                  onClick={() => void saveProfilePrefs({ theme: t.id })}
                  className={`theme-chip flex w-full items-center gap-3 border px-3 py-3 text-left transition active:scale-[0.99] ${
                    active ? "border-arc bg-arc/10" : "border-line bg-panel"
                  }`}
                  data-theme-preview={t.id}
                >
                  <span
                    className="size-10 shrink-0 border border-white/20"
                    style={{
                      background: `radial-gradient(circle at 30% 30%, white, ${t.swatch} 45%, #04060b 120%)`,
                      opacity: unlocked ? 1 : 0.3,
                      boxShadow: unlocked ? `0 0 16px ${t.swatch}` : "none",
                      clipPath: "polygon(0 0, 75% 0, 100% 25%, 100% 100%, 0 100%)",
                    }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className={`block font-bold ${unlocked ? "text-ink" : "text-faint"}`}>{t.name}</span>
                    <span className={`block text-xs ${unlocked ? "text-dim" : "text-faint"}`}>{t.desc}</span>
                  </span>
                  <span className="shrink-0 font-display text-[10px] tracking-[0.12em] text-faint">
                    {active ? "ACTIVO" : unlocked ? "USAR" : t.minRank ? `RANGO ${t.minRank}` : `NV. ${t.minLevel}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

        </>
      )}

      <section className="mt-8" aria-labelledby="insignias">
        <div className="flex items-baseline justify-between">
          <h2 id="insignias" className="font-display text-base">
            Insignias
          </h2>
          <span className="num text-sm text-dim">
            {tiersWon} / {view.badges.length * 4} niveles
          </span>
        </div>
        <p className="mt-1 text-sm text-dim">Bronce, Plata, Oro y Maestro. Maestro exige seis meses impecables.</p>
        <ul className="mt-3 flex flex-col gap-2">
          {view.badges.map((b) => (
            <li key={b.id} className="sys-panel flex items-center gap-3 px-3 py-3">
              <span className="badge-medal shrink-0" data-tier={b.tier} aria-hidden="true">
                <Icon name="trophy" className="size-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-2">
                  <span className="font-bold">{b.name}</span>
                  <span className="badge-tier-label font-display text-[10px] tracking-[0.12em]" data-tier={b.tier}>
                    {b.tier === 0 ? "SIN NIVEL" : TIERS[b.tier - 1].toUpperCase()}
                  </span>
                </p>
                {b.next ? (
                  <>
                    <p className="mt-0.5 text-xs text-dim">
                      {TIERS[b.tier]}: {b.next.label}
                    </p>
                    {b.next.target > 1 && (
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1 flex-1 bg-panel-2" aria-hidden="true">
                          <div className="badge-bar h-full" data-tier={b.tier + 1} style={{ width: `${(b.next.current / b.next.target) * 100}%` }} />
                        </div>
                        <span className="num text-[11px] text-faint">{Math.round((b.next.current / b.next.target) * 100)} %</span>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="mt-0.5 text-xs text-warn">Maestro conseguido. Nada más que demostrar.</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
