"use client";

import { useState } from "react";
import { SCENARIOS } from "@/lib/dev/demo-data";
import { clearDemo, demoToday, loadDemo } from "@/lib/dev/load-demo";
import { LOCAL_MODE } from "@/lib/local-mode";
import { asDayKey, formatDayEs } from "@/lib/time/madrid";

/** Panel de datos de demostración. Solo se pinta en local (nunca en producción). */
export function DemoLab() {
  const [busy, setBusy] = useState<string | null>(null);
  if (!LOCAL_MODE) return null;
  const current = demoToday();

  return (
    <section aria-labelledby="lab">
      <h2 id="lab" className="mt-10 font-display text-base">
        Laboratorio (solo local)
      </h2>
      <p className="mt-1 text-sm text-dim">
        Genera un historial ficticio y cambia la fecha de &quot;hoy&quot; para probar insignias, rangos, temas y
        gráficas. Solo se guarda en este navegador: Supabase no se toca. Las misiones del día simulado quedan sin hacer
        para que las completes y veas las animaciones.
      </p>
      {current && (
        <p className="mt-3 text-sm text-warn">Ahora mismo: datos de prueba, hoy = {formatDayEs(asDayKey(current))}.</p>
      )}
      <ul className="mt-3 flex flex-col gap-2">
        {SCENARIOS.map((sc) => (
          <li key={sc.id}>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => {
                setBusy(sc.id);
                void loadDemo(sc);
              }}
              className="sys-panel flex w-full items-center justify-between gap-3 px-4 py-3 text-left active:scale-[0.99] disabled:opacity-60"
            >
              <span className="min-w-0">
                <span className="block font-bold">{sc.name}</span>
                <span className="block text-sm text-dim">{sc.desc}</span>
              </span>
              <span className="shrink-0 font-display text-[11px] tracking-[0.12em] text-arc">
                {busy === sc.id ? "CARGANDO…" : "CARGAR"}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => {
          setBusy("clear");
          void clearDemo();
        }}
        className="mt-3 h-11 border border-bad/50 px-4 text-sm text-bad disabled:opacity-60"
      >
        Borrar datos de prueba y volver a la fecha real
      </button>
    </section>
  );
}
