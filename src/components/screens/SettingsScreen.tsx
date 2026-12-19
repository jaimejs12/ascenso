"use client";

import { useState } from "react";
import { loadFxPrefs, playFx, saveFxPrefs, type FxPrefs } from "@/lib/feedback/fx";
import { pushNotice } from "@/lib/feedback/notices";
import { STAT_KEYS, type StatKey } from "@/lib/game/config";
import type { Habit, HabitInput } from "@/lib/game/types";
import { DemoLab } from "@/components/dev/DemoLab";
import { NotificationsSection } from "@/components/settings/NotificationsSection";
import { openIntro } from "@/lib/onboarding";
import { saveHabits, signOut, useStore } from "@/lib/store/game-store";
import { addDays, madridDay } from "@/lib/time/madrid";

const STAT_LABEL: Record<StatKey, string> = {
  fuerza: "Fuerza",
  disciplina: "Disciplina",
  sabiduria: "Sabiduría",
  concentracion: "Concentración",
  confianza: "Confianza",
};

const XP_MIN = 5;
const XP_MAX = 60;

export function SettingsScreen() {
  const stored = useStore((s) => s.habits);
  const lastSyncAt = useStore((s) => s.lastSyncAt);
  const [habits, setHabits] = useState<Habit[]>(stored);
  const [fx, setFx] = useState<FxPrefs>(() => loadFxPrefs());
  const [saving, setSaving] = useState(false);
  const today = madridDay();
  const dirty = JSON.stringify(habits) !== JSON.stringify(stored);

  const update = (id: string, patch: Partial<Habit>) =>
    setHabits((hs) => hs.map((h) => (h.id === id ? { ...h, ...patch } : h)));

  const isActive = (h: Habit) => h.activeUntil === null;

  const toggleActive = (h: Habit) =>
    isActive(h)
      ? // Desactivar desde hoy: los días pasados se conservan tal cual.
        update(h.id, { activeUntil: addDays(today, -1) })
      : // Reactivar desde hoy: no penaliza los días en que estuvo apagada.
        update(h.id, { activeUntil: null, activeFrom: today });

  const addHabit = (input: HabitInput) => {
    const id = `m-${Date.now().toString(36)}`;
    setHabits((hs) => [
      ...hs,
      {
        id,
        title: input === "count" ? "Nueva misión con cantidad" : "Nueva misión",
        subtitle: "",
        xp: 20,
        stats: ["disciplina"],
        input,
        target: input === "count" ? 10 : null,
        bedtime: null,
        toleranceMin: null,
        activeFrom: today,
        activeUntil: null,
        sort: Math.max(0, ...hs.map((h) => h.sort)) + 10,
      },
    ]);
  };

  const save = async () => {
    setSaving(true);
    try {
      await saveHabits(habits);
      pushNotice({ tone: "ok", title: "Ajustes guardados" });
    } catch (e) {
      pushNotice({ tone: "bad", title: "Error", body: e instanceof Error ? e.message : "No se pudo guardar" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pt-[calc(env(safe-area-inset-top)+16px)]">
      <p className="sys-tag">[SISTEMA] AJUSTES</p>
      <h1 className="mt-2 font-display text-2xl">Misiones fijas</h1>
      <p className="mt-1 text-sm text-dim">
        Las altas y bajas cuentan desde hoy: nunca cambian días pasados.
      </p>

      <ul className="mt-5 flex flex-col gap-3">
        {habits.map((h) => (
          <li key={h.id} className={`sys-panel p-4 ${isActive(h) ? "" : "opacity-60"}`}>
            <div className="flex items-center gap-3">
              <input
                aria-label="Nombre"
                value={h.title}
                maxLength={80}
                onChange={(e) => update(h.id, { title: e.target.value })}
                className="min-w-0 flex-1 rounded-[3px] border border-transparent bg-transparent px-1 text-lg font-semibold outline-none focus:border-line"
              />
              <Switch checked={isActive(h)} onChange={() => toggleActive(h)} label={`Activar ${h.title}`} />
            </div>
            <input
              aria-label="Descripción"
              value={h.subtitle}
              placeholder="Descripción corta"
              onChange={(e) => update(h.id, { subtitle: e.target.value })}
              className="mt-1 w-full rounded-[3px] border border-transparent bg-transparent px-1 text-sm text-dim outline-none focus:border-line"
            />
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <Field label={`XP (${XP_MIN}-${XP_MAX})`}>
                <input
                  type="number"
                  inputMode="numeric"
                  min={XP_MIN}
                  max={XP_MAX}
                  value={h.xp}
                  onChange={(e) => update(h.id, { xp: clamp(Number(e.target.value), XP_MIN, XP_MAX) })}
                  className="num h-11 w-full rounded-[3px] border border-line bg-deep px-3 outline-none focus:border-arc"
                />
              </Field>
              {h.input === "count" && (
                <Field label="Objetivo">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={h.target ?? 1}
                    onChange={(e) => update(h.id, { target: Math.max(1, Number(e.target.value)) })}
                    className="num h-11 w-full rounded-[3px] border border-line bg-deep px-3 outline-none focus:border-arc"
                  />
                </Field>
              )}
              {h.input === "sleep" && (
                <>
                  <Field label="Hora objetivo">
                    <input
                      type="time"
                      value={h.bedtime ?? "00:00"}
                      onChange={(e) => update(h.id, { bedtime: e.target.value })}
                      className="num h-11 w-full rounded-[3px] border border-line bg-deep px-3 outline-none focus:border-arc"
                    />
                  </Field>
                  <Field label="Margen (min)">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={120}
                      value={h.toleranceMin ?? 30}
                      onChange={(e) => update(h.id, { toleranceMin: clamp(Number(e.target.value), 0, 120) })}
                      className="num h-11 w-full rounded-[3px] border border-line bg-deep px-3 outline-none focus:border-arc"
                    />
                  </Field>
                </>
              )}
            </div>
            <fieldset className="mt-3">
              <legend className="text-xs text-faint">Suma a</legend>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {STAT_KEYS.map((k) => {
                  const on = h.stats.includes(k);
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        update(h.id, { stats: on ? h.stats.filter((s) => s !== k) : [...h.stats, k] })
                      }
                      className={`h-9 rounded-[3px] border px-2.5 text-xs ${
                        on ? "border-ether/60 bg-ether-soft/30 text-ether" : "border-line text-faint"
                      }`}
                    >
                      {STAT_LABEL[k]}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => addHabit("check")} className="h-11 flex-1 rounded-[3px] border border-dashed border-line-bright text-sm text-dim">
          + Misión de marcar
        </button>
        <button type="button" onClick={() => addHabit("count")} className="h-11 flex-1 rounded-[3px] border border-dashed border-line-bright text-sm text-dim">
          + Misión con cantidad
        </button>
      </div>

      {dirty && (
        <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+76px)] z-30 mt-4">
          <button
            type="button"
            disabled={saving}
            onClick={() => void save()}
            className="h-14 w-full rounded-[3px] bg-arc font-semibold text-void shadow-sys-strong active:scale-[0.98] disabled:opacity-60"
          >
            {saving ? "Guardando…" : "Guardar cambios"}
          </button>
        </div>
      )}

      <h2 className="mt-10 font-display text-base">Efectos</h2>
      <div className="sys-panel mt-3 divide-y divide-line">
        {(["sound", "haptics"] as const).map((k) => (
          <div key={k} className="flex items-center justify-between p-4">
            <span>{k === "sound" ? "Sonido" : "Vibración (solo Android)"}</span>
            <Switch
              checked={fx[k]}
              label={k === "sound" ? "Sonido" : "Vibración"}
              onChange={() => {
                const next = { ...fx, [k]: !fx[k] };
                setFx(next);
                saveFxPrefs(next);
                if (next[k]) playFx("complete", next);
              }}
            />
          </div>
        ))}
      </div>

      <NotificationsSection />

      <h2 className="mt-10 font-display text-base">Introducción</h2>
      <button
        type="button"
        onClick={() => openIntro("replay")}
        className="sys-panel mt-3 flex w-full items-center justify-between px-4 py-4 text-left"
      >
        <span>
          <span className="block">Ver la introducción y el contrato</span>
          <span className="block text-sm text-faint">Tu rutina, las reglas y qué hay en cada pantalla</span>
        </span>
        <span aria-hidden="true" className="text-faint">›</span>
      </button>

      <DemoLab />

      <h2 className="mt-10 font-display text-base">Cuenta</h2>
      <div className="sys-panel mt-3 p-4 text-sm text-dim">
        <p>
          Última sincronización:{" "}
          {lastSyncAt ? new Date(lastSyncAt).toLocaleString("es-ES", { timeZone: "Europe/Madrid" }) : "nunca"}
        </p>
        <button type="button" onClick={() => void signOut()} className="mt-3 h-11 rounded-[3px] border border-bad/50 px-4 text-bad">
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}

function clamp(n: number, lo: number, hi: number) {
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : lo;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-faint">{label}</span>
      {children}
    </label>
  );
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative h-8 w-14 shrink-0 rounded-full border transition ${
        checked ? "border-arc bg-arc-soft" : "border-line bg-deep"
      }`}
    >
      <span
        className={`absolute top-1 size-6 rounded-full transition-all ${checked ? "left-7 bg-arc" : "left-1 bg-faint"}`}
      />
    </button>
  );
}
