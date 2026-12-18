"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { requestCode } from "./actions";

/**
 * Acceso con código de 6 dígitos por email (no con enlace): así funciona
 * también dentro de la PWA instalada en iOS, que no abre los enlaces del correo.
 */
export function LoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const sendCode = () =>
    start(async () => {
      setError(null);
      const res = await requestCode(email);
      if (!res.ok) setError(res.error);
      else setStep("code");
    });

  const verify = () =>
    start(async () => {
      setError(null);
      const { error: err } = await supabaseBrowser().auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: code.trim(),
        type: "email",
      });
      if (err) {
        setError("Código incorrecto o caducado.");
        return;
      }
      router.replace("/");
      router.refresh();
    });

  return (
    <form
      className="sys-panel mt-8 flex flex-col gap-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (step === "email") sendCode();
        else verify();
      }}
    >
      {step === "email" ? (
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
      ) : (
        <label className="flex flex-col gap-2">
          <span className="text-sm text-dim">Código que te hemos enviado a {email}</span>
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6,8}"
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className="num h-14 rounded-[3px] border border-line bg-deep px-4 text-center text-2xl tracking-[0.4em] outline-none focus:border-arc"
          />
        </label>
      )}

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
        {pending ? "Un momento…" : step === "email" ? "Enviarme el código" : "Entrar"}
      </button>

      {step === "code" && (
        <button type="button" className="text-sm text-dim underline" onClick={() => setStep("email")}>
          Cambiar email
        </button>
      )}
    </form>
  );
}
