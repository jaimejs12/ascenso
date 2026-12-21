"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { requestCode } from "./actions";

/**
 * Acceso por enlace de email. El plan gratis de Supabase no deja cambiar la
 * plantilla (sin SMTP propio), así que el email siempre trae un enlace, no un
 * código. El enlace pasa por /auth/callback y deja la sesión en las cookies del
 * navegador; en Android la PWA instalada comparte esas cookies con Chrome, así
 * que al volver a la app esta pantalla detecta la sesión y entra sola.
 */
export function LoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "sent">("email");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const send = () =>
    start(async () => {
      setError(null);
      const res = await requestCode(email);
      if (!res.ok) setError(res.error);
      else setStep("sent");
    });

  // Esperando el enlace: en cuanto aparezca la sesión (abierto en otra pestaña), entrar.
  useEffect(() => {
    if (step !== "sent") return;
    let done = false;
    const check = async () => {
      if (done || document.visibilityState !== "visible") return;
      const { data } = await supabaseBrowser().auth.getSession();
      if (data.session && !done) {
        done = true;
        router.replace("/");
        router.refresh();
      }
    };
    const id = setInterval(check, 3000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      done = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, [step, router]);

  if (step === "sent") {
    return (
      <div className="sys-panel mt-8 flex flex-col gap-4 p-5" aria-live="polite">
        <p className="sys-tag">[SISTEMA] ENLACE ENVIADO</p>
        <p className="text-lg leading-snug">
          Abre el email que te he enviado a <span className="text-arc">{email.trim().toLowerCase()}</span> y pulsa el enlace{" "}
          <strong>en este mismo móvil</strong>.
        </p>
        <p className="text-sm text-dim">
          Se abrirá en Chrome y entrarás directamente. Si vuelves aquí, la app también entra sola en unos segundos.
        </p>
        <p className="text-sm text-faint">¿No llega? Mira en spam o espera un minuto antes de pedir otro.</p>
        {error && (
          <p role="alert" className="text-sm text-bad">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={send}
            className="h-12 flex-1 rounded-[3px] border border-line-bright text-sm text-dim disabled:opacity-60"
          >
            {pending ? "Un momento…" : "Reenviar enlace"}
          </button>
          <button type="button" onClick={() => setStep("email")} className="h-12 flex-1 rounded-[3px] border border-line text-sm text-faint">
            Cambiar email
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="sys-panel mt-8 flex flex-col gap-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <label className="flex flex-col gap-2">
        <span className="text-sm text-dim">Email</span>
        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-14 rounded-[3px] border border-line bg-deep px-4 text-lg outline-none focus:border-arc"
        />
      </label>

      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="h-14 rounded-[3px] bg-arc text-lg font-semibold text-void shadow-sys transition active:scale-[0.98] disabled:opacity-60"
      >
        {pending ? "Un momento…" : "Enviarme el enlace"}
      </button>
    </form>
  );
}
