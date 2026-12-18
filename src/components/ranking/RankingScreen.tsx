"use client";

import { useMemo, useState } from "react";
import { RankEmblem } from "@/components/rank/RankEmblem";
import {
  SEASON,
  USER_CLAN,
  clanStandings,
  daysLeftInSeason,
  positionHistory,
  standings,
  type Entry,
} from "@/lib/game/rivals";
import { useDisplayRank } from "@/lib/rank/display";
import { useGame } from "@/lib/store/use-game";

const fmt = new Intl.NumberFormat("es-ES");

/** Clasificación de la temporada: cazadores y clanes. */
export function RankingScreen() {
  const game = useGame();
  const [tab, setTab] = useState<"cazadores" | "clanes">("cazadores");
  const shownRank = useDisplayRank(game?.rank ?? "E");

  const view = useMemo(() => {
    if (!game) return null;
    const today = game.today.day;
    const entries = standings(game.days, today);
    const me = entries.find((e) => e.isUser)!;
    return {
      entries,
      me,
      above: entries[me.position - 2] ?? null,
      below: entries[me.position] ?? null,
      clans: clanStandings(entries),
      history: positionHistory(game.days, today),
      daysLeft: daysLeftInSeason(today),
    };
  }, [game]);

  if (!game || !view) return null;
  const { me, above, below } = view;

  return (
    <main className="pb-6 pt-8">
      <p className="sys-tag">[SISTEMA] CLASIFICACIÓN</p>
      <h1 className="mt-1 font-display text-2xl">{SEASON.name}</h1>
      <p className="mt-1 text-sm text-dim">
        {view.daysLeft > 0 ? `Quedan ${view.daysLeft} días · termina el 24 de junio` : "Temporada terminada"}
      </p>

      <section className="sys-panel mt-5 px-4 py-4" aria-label="Tu puesto">
        <div className="flex items-center gap-4">
          <div>
            <p className="sys-label">Puesto</p>
            <p className="num font-display text-5xl leading-none text-arc">#{me.position}</p>
          </div>
          <div className="min-w-0 flex-1 text-sm">
            <p className="num">
              <span className="text-dim">XP de temporada </span>
              <span className="font-bold">{fmt.format(me.xp)}</span>
            </p>
            {above ? (
              <p className="mt-1 text-warn">
                Te faltan <span className="num font-bold">{fmt.format(above.xp - me.xp + 1)} XP</span> para pasar a{" "}
                {above.name}
              </p>
            ) : (
              <p className="mt-1 font-bold text-warn">Eres el nº 1. Que nadie te alcance.</p>
            )}
            {below && (
              <p className="mt-0.5 text-faint">
                {below.name} está a <span className="num">{fmt.format(me.xp - below.xp)} XP</span> por detrás
              </p>
            )}
          </div>
        </div>
        {view.history.length > 1 && (
          <ol className="mt-4 flex gap-1.5" aria-label="Tu puesto al final de cada mes">
            {view.history.map((h) => (
              <li key={h.label} className="flex-1 border border-line bg-panel-2 py-1.5 text-center">
                <p className="text-[10px] uppercase text-faint">{h.label}</p>
                <p className={`num font-display text-sm ${h.label === "hoy" ? "text-arc" : "text-ink"}`}>#{h.position}</p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="mt-6 grid grid-cols-2 gap-1 border border-line p-1" role="tablist">
        {(["cazadores", "clanes"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`h-10 font-display text-[11px] tracking-[0.12em] ${tab === t ? "bg-arc text-void" : "text-dim"}`}
          >
            {t === "cazadores" ? "CAZADORES" : "CLANES"}
          </button>
        ))}
      </div>

      {tab === "cazadores" ? (
        <ol className="mt-3 flex flex-col gap-1">
          {view.entries.map((e) => (
            <Row key={e.id} e={e} userRank={shownRank} />
          ))}
        </ol>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          {view.clans.map((c) => {
            const mine = c.clan.id === USER_CLAN.id;
            return (
              <section key={c.clan.id} className={`sys-panel px-4 py-3 ${mine ? "border-arc/60" : ""}`}>
                <div className="flex items-baseline gap-3">
                  <span className="num font-display text-xl text-arc">#{c.position}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">
                      {c.clan.name}
                      {mine && <span className="ml-2 font-display text-[10px] tracking-[0.12em] text-arc">TU CLAN</span>}
                    </p>
                    <p className="text-xs italic text-faint">«{c.clan.motto}»</p>
                  </div>
                  <span className="num text-sm text-dim">{fmt.format(c.avgXp)} XP de media</span>
                </div>
                {mine && (
                  <ul className="mt-3 flex flex-col gap-1 border-t border-line pt-2 text-sm">
                    {[...c.members]
                      .sort((a, b) => b.xp - a.xp)
                      .map((m) => (
                        <li key={m.id} className={`flex justify-between ${m.isUser ? "font-bold text-arc" : "text-dim"}`}>
                          <span>
                            #{m.position} {m.name}
                          </span>
                          <span className="num">{fmt.format(m.xp)}</span>
                        </li>
                      ))}
                  </ul>
                )}
              </section>
            );
          })}
          <p className="mt-1 text-xs text-faint">
            Los clanes se ordenan por la media de XP de sus 6 miembros: tu constancia sube o baja a todo tu clan.
          </p>
        </div>
      )}
      <p className="mt-6 text-xs text-faint">
        Los cazadores son ficticios y avanzan a ritmo fijo. Solo una temporada perfecta llega al nº 1.
      </p>
    </main>
  );
}

function Row({ e, userRank }: { e: Entry; userRank: Entry["rank"] }) {
  const podium = e.position <= 3;
  return (
    <li
      className={`flex items-center gap-3 px-3 py-2 ${
        e.isUser ? "sys-panel border-arc/70" : podium ? "border border-warn/25 bg-panel" : "border border-line/60 bg-panel/60"
      }`}
      aria-current={e.isUser ? "true" : undefined}
    >
      <span className={`num w-8 font-display text-sm ${podium ? "text-warn" : "text-faint"}`}>{e.position}</span>
      {e.isUser ? (
        <RankEmblem rank={userRank} size={22} className="shrink-0" />
      ) : (
        <span className="grid size-[22px] shrink-0 place-items-center border border-line-bright font-display text-[10px] text-dim">
          {e.rank}
        </span>
      )}
      <span className={`min-w-0 flex-1 truncate ${e.isUser ? "font-bold text-arc" : ""}`}>{e.name}</span>
      <span className="num text-xs text-faint">nv {e.level}</span>
      <span className="num w-16 text-right text-sm">{fmt.format(e.xp)}</span>
    </li>
  );
}
