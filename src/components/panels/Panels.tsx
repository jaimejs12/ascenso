"use client";

import { useEffect, useRef, useState } from "react";
import { currentPanel, panelImg, RARITY, type PanelState } from "@/lib/game/panels";
import { useAvatar, usePanels } from "@/lib/game/use-panels";
import type { GameState } from "@/lib/game/engine";
import { setAvatar } from "@/lib/store/actions";
import { playFx } from "@/lib/feedback/fx";
import { useGame } from "@/lib/store/use-game";
import { formatDayEs, type DayKey } from "@/lib/time/madrid";

const fmt = new Intl.NumberFormat("es-ES");

const rarityVars = (p: PanelState) => ({ ["--panel-h" as string]: RARITY[p.def.rarity].hue });

/** Estrellas + rareza, como en las cartas de gacha. */
export function RarityBadge({ p, className = "" }: { p: PanelState; className?: string }) {
  const r = RARITY[p.def.rarity];
  return (
    <span className={`panel-rarity ${className}`} data-rarity={p.def.rarity}>
      <span className="panel-rarity-label">{r.label}</span>
      <span aria-hidden="true">{"★".repeat(Math.min(5, r.stars))}</span>
    </span>
  );
}

/** Carta con marco de rareza. Oculta («?») si su banner aún no ha salido. */
export function PanelFrame({
  p,
  className = "",
  badge = true,
  children,
}: {
  p: PanelState;
  className?: string;
  badge?: boolean;
  children?: React.ReactNode;
}) {
  const hidden = p.status === "upcoming";
  return (
    <div
      className={`panel-frame relative ${p.shiny ? "panel-shiny" : ""} ${p.def.rarity === "LR" && !hidden ? "panel-lr" : ""} ${className}`}
      style={rarityVars(p)}
      data-status={p.status}
      data-rarity={p.def.rarity}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={panelImg(p.def)} alt="" loading="lazy" decoding="async" className="panel-img block h-full w-full object-cover" draggable={false} />
      {hidden && <span className="panel-unknown" aria-hidden="true">?</span>}
      {badge && !hidden && <RarityBadge p={p} className="absolute bottom-1 left-1" />}
      {children}
    </div>
  );
}

/** Foto de perfil a partir de un panel (recorte de la cara). */
export function PanelAvatar({ p, size, className = "" }: { p: PanelState; size: number; className?: string }) {
  return (
    <span
      className={`panel-avatar relative block overflow-hidden ${p.shiny ? "panel-shiny" : ""} ${p.def.rarity === "LR" ? "panel-lr" : ""} ${className}`}
      style={{ width: size, height: size, ...rarityVars(p) }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={panelImg(p.def, true)} alt={p.def.name} className="block h-full w-full object-cover" draggable={false} />
    </span>
  );
}

/** Banner limitado de estas 2 semanas, en Hoy. */
export function BannerCard({ game }: { game: GameState }) {
  const panels = usePanels(game);
  const today = game.today.day;
  const p = currentPanel(panels, today);
  const [open, setOpen] = useState<PanelState | null>(null);
  if (!p) return null;
  const left = p.cost - p.charge;
  const pct = p.charge / p.cost;
  const onPace = p.pacePerDay >= p.needPerDay;
  const r = RARITY[p.def.rarity];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(p)}
        className={`sys-panel banner-card mt-4 flex w-full gap-3 p-3 text-left active:scale-[0.99] ${p.status === "won" ? "border-ok/50" : ""}`}
        style={rarityVars(p)}
        aria-label={`Banner: ${p.status === "upcoming" ? "panel desconocido" : p.def.name}`}
      >
        <PanelFrame p={p} badge={false} className="h-[108px] w-[72px] shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="font-display text-[10px] tracking-[0.12em] text-faint">
              {p.status === "upcoming" ? "PRÓXIMO BANNER" : p.status === "won" ? "PANEL INVOCADO" : `BANNER LIMITADO · ${p.index + 1}/14`}
            </span>
            {p.status === "active" && (
              <span className="num shrink-0 text-xs text-warn">
                {p.daysLeft} {p.daysLeft === 1 ? "día" : "días"}
              </span>
            )}
          </span>
          {p.status === "upcoming" ? (
            <>
              <span className="mt-0.5 block font-bold">???</span>
              <span className="block text-sm text-dim">
                Sale el {formatDayEs(p.start)}. Tendrás {p.def.days} días para invocarlo con tu XP.
              </span>
            </>
          ) : (
            <>
              <span className="mt-0.5 flex items-center gap-1.5">
                <span className="banner-rarity font-display text-[11px]">{r.label}</span>
                <span className="truncate font-bold leading-tight">{p.def.name}</span>
              </span>
              <span className="block text-xs text-faint">{p.def.epithet}</span>
              <span className="mt-2 flex items-center gap-2">
                <span className="banner-bar h-2 flex-1 bg-panel-2" aria-hidden="true">
                  <span className="block h-full" style={{ width: `${pct * 100}%` }} />
                </span>
                <span className="num text-xs text-dim">
                  {fmt.format(p.charge)}/{fmt.format(p.cost)}
                </span>
              </span>
              <span className={`mt-1 block text-xs ${p.status === "won" || onPace ? "text-ok" : "text-warn"}`}>
                {p.status === "won"
                  ? `Ya es tuyo${p.shiny ? " · variante brillante" : ""}. Toca para verlo.`
                  : p.pacePerDay === 0
                    ? `Te faltan ${fmt.format(left)} XP: ~${fmt.format(p.needPerDay)} al día.`
                    : onPace
                      ? `Vas a ${fmt.format(p.pacePerDay)} XP/día: a este ritmo es tuyo.`
                      : `Vas a ${fmt.format(p.pacePerDay)}/día y necesitas ${fmt.format(p.needPerDay)}/día.`}
              </span>
            </>
          )}
        </span>
      </button>
      {open && <PanelSheet p={open} game={game} onClose={() => setOpen(null)} />}
    </>
  );
}

/** Ficha de un panel: grande, con su historia y, si es tuyo, usarlo como foto. */
export function PanelSheet({ p, game, onClose }: { p: PanelState; game: GameState; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const avatar = useAvatar(game);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const mine = avatar?.def.id === p.def.id;
  const hidden = p.status === "upcoming";
  const left = p.cost - p.charge;

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
      aria-label={hidden ? "Panel desconocido" : p.def.name}
      className="m-0 mt-auto max-h-[94dvh] w-full max-w-none bg-transparent p-0 text-ink backdrop:bg-void/80 backdrop:backdrop-blur-sm open:animate-rise"
    >
      <div className="sys-panel mx-auto max-w-lg rounded-b-none px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-4">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-bright" aria-hidden="true" />
        <PanelFrame p={p} className="mx-auto aspect-[2/3] w-[min(62vw,240px)]" />
        <div className="mt-4 text-center">
          <p className="sys-tag">[SISTEMA] PANEL {p.index + 1}/14</p>
          <h2 className="mt-2 font-display text-xl leading-tight">{hidden ? "???" : p.def.name}</h2>
          {!hidden && <p className="text-sm text-faint">{p.def.epithet}</p>}
          {!hidden && <p className="mt-2 text-sm italic text-dim">«{p.def.lore}»</p>}
          <p className="mt-2 text-xs text-faint">
            Banner del {formatDayEs(p.start)} al {formatDayEs(p.end)} · coste {fmt.format(p.cost)} XP
          </p>
        </div>

        <p className={`mt-3 text-center text-sm ${p.status === "won" ? "text-ok" : p.status === "expired" ? "text-bad" : "text-dim"}`}>
          {p.status === "won" &&
            `Invocado el ${formatDayEs(p.wonOn as DayKey)}.${p.shiny ? " Variante brillante: con 3 días o más de margen." : ""}`}
          {p.status === "expired" && `El banner caducó a ${fmt.format(left)} XP. Este panel ya no vuelve.`}
          {p.status === "active" &&
            `Te faltan ${fmt.format(left)} XP y quedan ${p.daysLeft} ${p.daysLeft === 1 ? "día" : "días"}. Cada XP que ganas carga la invocación; los días fallados la descargan.${
              p.daysLeft > SHINY_HINT ? " Con 3 días de margen sale en variante brillante." : ""
            }`}
          {p.status === "upcoming" && `Se desvela el ${formatDayEs(p.start)}.`}
        </p>

        <div className="mt-4 flex gap-2">
          <button type="button" onClick={() => ref.current?.close()} className="h-12 w-28 border border-line-bright text-sm text-dim">
            Cerrar
          </button>
          {p.status === "won" && (
            <button
              type="button"
              onClick={async () => {
                await setAvatar(game.today.day, mine ? null : p.def.id);
                ref.current?.close();
              }}
              className={`h-12 flex-1 whitespace-nowrap font-display text-[11px] tracking-[0.06em] ${mine ? "border border-line-bright text-dim" : "bg-arc text-void"}`}
            >
              {mine ? "QUITAR DE LA FOTO" : "USAR DE FOTO DE PERFIL"}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
const SHINY_HINT = 3;

/** Colección: todos los paneles de la temporada. */
export function Collection({ game }: { game: GameState }) {
  const panels = usePanels(game);
  const avatar = useAvatar(game);
  const [open, setOpen] = useState<PanelState | null>(null);
  const won = panels.filter((p) => p.status === "won");
  const shiny = won.filter((p) => p.shiny).length;
  return (
    <section className="mt-8" aria-labelledby="coleccion">
      <div className="flex items-baseline justify-between">
        <h2 id="coleccion" className="font-display text-base">
          Colección
        </h2>
        <span className="num text-sm text-dim">
          {won.length}/{panels.length} paneles{shiny ? ` · ${shiny} brillantes` : ""}
        </span>
      </div>
      <p className="mt-1 text-sm text-dim">Cada 2 semanas, un banner limitado. Cárgalo con tu XP antes de que caduque.</p>
      <ul className="mt-3 grid grid-cols-4 gap-2">
        {panels.map((p) => (
          <li key={p.def.id}>
            <button
              type="button"
              onClick={() => setOpen(p)}
              className="block w-full text-left"
              aria-label={p.status === "upcoming" ? `Panel ${p.index + 1}: desconocido` : p.def.name}
            >
              <PanelFrame p={p} className="aspect-[2/3] w-full">
                {p.status === "expired" && <span className="panel-stamp">CADUCADO</span>}
                {p.status === "active" && <span className="panel-stamp panel-stamp-live">EN BANNER</span>}
                {avatar?.def.id === p.def.id && <span className="panel-stamp panel-stamp-mine">FOTO</span>}
              </PanelFrame>
              <span className={`mt-1 block truncate text-[11px] ${p.status === "won" ? "text-ink" : "text-faint"}`}>
                {p.status === "upcoming" ? "???" : p.def.name}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {open && <PanelSheet p={open} game={game} onClose={() => setOpen(null)} />}
    </section>
  );
}

const SEEN_KEY = "ascenso:panels-seen";

/** Invocación al completar un banner (una vez por panel). */
export function PanelWatcher({ game }: { game: GameState }) {
  const panels = usePanels(game);
  const [show, setShow] = useState<PanelState | null>(null);
  const wonIds = panels.filter((p) => p.status === "won").map((p) => p.def.id).join(",");

  useEffect(() => {
    const won = wonIds ? wonIds.split(",") : [];
    const raw = localStorage.getItem(SEEN_KEY);
    if (raw === null) {
      localStorage.setItem(SEEN_KEY, JSON.stringify(won));
      return;
    }
    const seen = new Set<string>(JSON.parse(raw) as string[]);
    const fresh = won.find((id) => !seen.has(id));
    if (!fresh) return;
    const p = panels.find((x) => x.def.id === fresh) ?? null;
    queueMicrotask(() => setShow(p));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wonIds]);

  if (!show) return null;
  const close = () => {
    const raw = localStorage.getItem(SEEN_KEY);
    const seen = new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
    seen.add(show.def.id);
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
    setShow(null);
  };
  return <PanelReveal p={show} game={game} onClose={close} />;
}

function PanelReveal({ p, game, onClose }: { p: PanelState; game: GameState; onClose: () => void }) {
  const r = RARITY[p.def.rarity];
  useEffect(() => {
    playFx("record");
    navigator.vibrate?.([30, 60, 120]);
  }, []);
  return (
    <div
      className="panel-reveal fixed inset-0 z-[70] flex flex-col items-center justify-center overflow-hidden bg-void/95 px-6"
      style={rarityVars(p)}
      data-rarity={p.def.rarity}
      role="dialog"
      aria-modal="true"
      aria-label={`Nuevo panel: ${p.def.name}`}
    >
      <div className="panel-reveal-rays" aria-hidden="true" />
      <div className="panel-reveal-flash" aria-hidden="true" />
      <p className="sys-tag panel-reveal-in relative">[SISTEMA] INVOCACIÓN COMPLETADA</p>
      <p className="panel-reveal-stars relative mt-3" aria-label={`Rareza ${r.label}`}>
        {Array.from({ length: Math.min(5, r.stars) }, (_, i) => (
          <span key={i} style={{ animationDelay: `${0.25 + i * 0.12}s` }}>
            ★
          </span>
        ))}
      </p>
      <PanelFrame p={p} className="panel-reveal-card relative mt-3 aspect-[2/3] w-[min(64vw,250px)]" />
      <h2 className="panel-reveal-in relative mt-4 font-display text-2xl">{p.def.name}</h2>
      <p className="panel-reveal-in relative text-sm text-dim">
        <span className="banner-rarity font-display">{r.label}</span> · {p.def.epithet}
      </p>
      {p.shiny && <p className="panel-reveal-in relative mt-2 font-display text-[11px] tracking-[0.16em] text-ether">VARIANTE BRILLANTE</p>}
      <div className="panel-reveal-in relative mt-6 flex w-full max-w-sm gap-2">
        <button type="button" onClick={onClose} className="h-12 w-28 border border-line-bright text-sm text-dim">
          Cerrar
        </button>
        <button
          type="button"
          onClick={async () => {
            await setAvatar(game.today.day, p.def.id);
            onClose();
          }}
          className="h-12 flex-1 bg-arc font-display text-[11px] tracking-[0.06em] text-void"
        >
          USAR DE FOTO DE PERFIL
        </button>
      </div>
    </div>
  );
}

/** Para el AppShell: vigila las invocaciones en cualquier pantalla. */
export function PanelWatcherHost() {
  const game = useGame();
  return game ? <PanelWatcher game={game} /> : null;
}
