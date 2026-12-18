"use client";

import { useEffect, useState } from "react";
import { disablePush, enablePush, pushStatus, testPush, type PushStatus } from "@/lib/push/client";

const TEXT: Record<PushStatus, string> = {
  unsupported: "Este navegador no admite notificaciones. Instala la app desde Chrome.",
  unconfigured: "Las notificaciones no están configuradas en este entorno (en local no funcionan).",
  denied: "Has bloqueado las notificaciones. Actívalas en los ajustes del navegador para esta web.",
  off: "Desactivadas.",
  on: "Activadas en este dispositivo.",
};

/** Recordatorio de la noche: si tu día aún no cuenta, te aviso hacia las 21:00. */
export function NotificationsSection() {
  const [status, setStatus] = useState<PushStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    void pushStatus().then(setStatus);
  }, []);

  const run = async (fn: () => Promise<PushStatus>) => {
    setBusy(true);
    setMsg(null);
    try {
      setStatus(await fn());
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "No se pudo cambiar");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h2 className="mt-10 font-display text-base">Notificaciones</h2>
      <div className="sys-panel mt-3 px-4 py-4">
        <p className="font-bold">Recordatorio de la noche</p>
        <p className="mt-1 text-sm text-dim">
          Hacia las 21:00 (22:00 en horario de verano), solo si tu día aún no cuenta para la racha: qué te falta y si peligra
          una prueba de ascenso.
        </p>
        <p className="mt-2 text-sm text-faint">{status ? TEXT[status] : "Comprobando…"}</p>
        {msg && <p className="mt-1 text-sm text-bad">{msg}</p>}
        <div className="mt-3 flex gap-2">
          {status === "on" ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void run(disablePush)}
                className="h-11 flex-1 border border-line-bright text-sm"
              >
                Desactivar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  const ok = await testPush();
                  setMsg(ok ? null : "No se pudo enviar la prueba");
                  setBusy(false);
                }}
                className="h-11 flex-1 bg-arc text-sm font-bold text-void"
              >
                Enviar prueba
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy || status === "unsupported" || status === "unconfigured" || status === null}
              onClick={() => void run(enablePush)}
              className="h-11 w-full bg-arc text-sm font-bold text-void disabled:opacity-40"
            >
              Activar recordatorio
            </button>
          )}
        </div>
      </div>
    </>
  );
}
