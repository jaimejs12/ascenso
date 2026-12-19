"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BODY_FIELDS, bodyEntries, latest, type BodyField, type BodyValues } from "@/lib/body/body";
import { deleteBody, saveBody } from "@/lib/store/actions";
import { useStore } from "@/lib/store/game-store";
import { asDayKey, type DayKey } from "@/lib/time/madrid";

const parse = (s: string) => {
  const n = Number(s.replace(",", ".").trim());
  return s.trim() === "" || !Number.isFinite(n) ? undefined : n;
};
const show = (n: number | undefined) => (n === undefined ? "" : String(n).replace(".", ","));

/** Hoja para apuntar (o corregir) la revisión corporal de un día. */
export function BodySheet({ day: initialDay, today, onClose }: { day: DayKey; today: DayKey; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const completions = useStore((s) => s.completions);
  const entries = useMemo(() => bodyEntries(completions), [completions]);
  const [day, setDay] = useState<DayKey>(initialDay);
  const existing = entries.find((e) => e.day === day && !e.imported) ?? null;
  const [form, setForm] = useState<Record<BodyField, string>>(() => {
    const e = entries.find((x) => x.day === initialDay && !x.imported);
    return Object.fromEntries(BODY_FIELDS.map((f) => [f.key, show(e?.values[f.key])])) as Record<BodyField, string>;
  });
  const [help, setHelp] = useState<BodyField | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const values: BodyValues = {};
  for (const f of BODY_FIELDS) {
    const v = parse(form[f.key]);
    if (v !== undefined) values[f.key] = v;
  }
  const filled = Object.keys(values).length;
  const invalid = BODY_FIELDS.some((f) => form[f.key].trim() !== "" && parse(form[f.key]) === undefined);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
      aria-labelledby="body-title"
      className="m-0 mt-auto max-h-[94dvh] w-full max-w-none bg-transparent p-0 text-ink backdrop:bg-void/70 backdrop:backdrop-blur-sm open:animate-rise"
    >
      <div className="sys-panel mx-auto max-w-lg rounded-b-none px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-4">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-bright" aria-hidden="true" />
        <p className="sys-tag">[SISTEMA] REVISIÓN DEL MES</p>
        <h2 id="body-title" className="mt-2 font-display text-lg">
          Peso y medidas
        </h2>
        <p className="mt-1 text-sm text-dim">
          Por la mañana, en ayunas y sin entrenar antes. Rellena lo que tengas; lo vacío no se guarda. Toca «?» para ver cómo
          medir cada cosa.
        </p>

        <label className="mt-4 flex items-center justify-between gap-3 text-sm">
          <span className="text-dim">Fecha</span>
          <input
            type="date"
            value={day}
            max={today}
            onChange={(e) => {
              if (!e.target.value) return;
              const d = asDayKey(e.target.value);
              const ex = entries.find((x) => x.day === d && !x.imported);
              setDay(d);
              setForm(Object.fromEntries(BODY_FIELDS.map((f) => [f.key, show(ex?.values[f.key])])) as Record<BodyField, string>);
            }}
            className="h-10 border border-line bg-deep px-3 text-ink outline-none focus:border-arc"
          />
        </label>

        <ul className="mt-3 flex max-h-[48dvh] flex-col gap-1.5 overflow-y-auto pr-1">
          {BODY_FIELDS.map((f) => {
            const last = latest(entries.filter((e) => e.day < day), f.key);
            const bad = form[f.key].trim() !== "" && parse(form[f.key]) === undefined;
            return (
              <li key={f.key} className="border border-line bg-panel/60 px-3 py-2">
                <div className="flex items-center gap-2">
                  <label htmlFor={`b-${f.key}`} className="min-w-0 flex-1 text-sm">
                    {f.label}
                    {last && (
                      <span className="block text-xs text-faint">
                        Última: {show(last.value)} {f.unit}
                      </span>
                    )}
                  </label>
                  <button
                    type="button"
                    onClick={() => setHelp((h) => (h === f.key ? null : f.key))}
                    aria-expanded={help === f.key}
                    aria-label={`Cómo medir: ${f.label}`}
                    className="grid size-8 place-items-center border border-line text-xs text-faint"
                  >
                    ?
                  </button>
                  <input
                    id={`b-${f.key}`}
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder={last ? show(last.value) : "—"}
                    value={form[f.key]}
                    onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))}
                    aria-invalid={bad}
                    className={`num h-10 w-20 border bg-deep px-2 text-right text-base text-ink outline-none focus:border-arc ${
                      bad ? "border-bad" : "border-line"
                    }`}
                  />
                  <span className="w-6 text-xs text-faint">{f.unit}</span>
                </div>
                {help === f.key && <p className="mt-1.5 text-xs text-dim">{f.how}</p>}
              </li>
            );
          })}
        </ul>

        <div className="mt-4 flex gap-2">
          {existing ? (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await deleteBody(day);
                ref.current?.close();
              }}
              className="h-12 w-28 border border-bad/50 text-sm text-bad"
            >
              Borrar
            </button>
          ) : (
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className="h-12 w-28 border border-line-bright text-sm text-dim"
            >
              Cancelar
            </button>
          )}
          <button
            type="button"
            disabled={filled === 0 || invalid || busy}
            onClick={async () => {
              setBusy(true);
              await saveBody(day, values);
              ref.current?.close();
            }}
            className="h-12 flex-1 bg-arc font-display text-[12px] tracking-[0.14em] text-void disabled:bg-panel-2 disabled:text-faint"
          >
            GUARDAR{filled > 0 ? ` (${filled})` : ""}
          </button>
        </div>
      </div>
    </dialog>
  );
}
