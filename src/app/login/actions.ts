"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";

const emailSchema = z.string().trim().toLowerCase().email();

export type RequestCodeResult = { ok: true } | { ok: false; error: string };

/**
 * Envía el enlace de acceso solo al email permitido (ALLOWED_EMAIL).
 * Al resto se le responde igual que si hubiera ido bien, para no revelar nada.
 */
export async function requestCode(rawEmail: string): Promise<RequestCodeResult> {
  const parsed = emailSchema.safeParse(rawEmail);
  if (!parsed.success) return { ok: false, error: "Ese email no parece válido." };

  const allowed = process.env.ALLOWED_EMAIL?.trim().toLowerCase();
  if (!allowed) return { ok: false, error: "Falta ALLOWED_EMAIL en el servidor." };
  if (parsed.data !== allowed) return { ok: true };

  // Si el email trae enlace (plantilla por defecto), que vuelva a /auth/callback
  // para canjear el código PKCE en este mismo navegador.
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const emailRedirectTo = host ? `${proto}://${host}/auth/callback` : undefined;

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: { shouldCreateUser: true, emailRedirectTo },
  });
  if (error) {
    console.error("[auth] signInWithOtp", error.status, error.code, error.message);
    if (error.code === "over_email_send_rate_limit" || error.status === 429) {
      return {
        ok: false,
        error: "Supabase ha alcanzado su límite de emails por hora. Espera un rato o configura un SMTP propio.",
      };
    }
    if (error.code === "over_request_rate_limit") {
      return { ok: false, error: "Has pedido varios enlaces seguidos. Espera 60 segundos y vuelve a probar." };
    }
    return { ok: false, error: `No se pudo enviar el enlace (${error.code ?? error.status ?? "error"}).` };
  }
  return { ok: true };
}
