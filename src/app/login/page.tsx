import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginError } from "./LoginError";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Entrar · Ascenso" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
      <p className="sys-tag mb-3">[SISTEMA]</p>
      <h1 className="text-4xl font-semibold leading-tight">
        Bienvenido de nuevo.
        <br />
        <span className="text-dim">Tus misiones de hoy te esperan.</span>
      </h1>
      <Suspense fallback={null}>
        <LoginError />
      </Suspense>
      <LoginForm />
    </main>
  );
}
