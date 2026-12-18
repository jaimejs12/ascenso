"use client";

import { useSearchParams } from "next/navigation";

const MESSAGES: Record<string, string> = {
  enlace: "El enlace no es válido o ha caducado. Pide un código nuevo.",
  "otro-navegador":
    "Ese enlace hay que abrirlo en el mismo navegador donde pediste el código. Pide uno nuevo y usa el código de 6 dígitos del email.",
};

export function LoginError() {
  const key = useSearchParams().get("error");
  const msg = key ? MESSAGES[key] : null;
  if (!msg) return null;
  return (
    <p role="alert" className="mt-6 rounded-[3px] border border-warn/50 bg-warn/10 px-4 py-3 text-sm text-warn">
      {msg}
    </p>
  );
}
