"use server";

import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";

const emailSchema = z.string().trim().toLowerCase().email();

export type RequestCodeResult = { ok: true } | { ok: false; error: string };

/**
 * Envía el código de acceso solo al email permitido (ALLOWED_EMAIL).
 * Al resto se le responde igual que si hubiera ido bien, para no revelar nada.
 */
export async function requestCode(rawEmail: string): Promise<RequestCodeResult> {
  const parsed = emailSchema.safeParse(rawEmail);
  if (!parsed.success) return { ok: false, error: "Ese email no parece válido." };

  const allowed = process.env.ALLOWED_EMAIL?.trim().toLowerCase();
  if (!allowed) return { ok: false, error: "Falta ALLOWED_EMAIL en el servidor." };
  if (parsed.data !== allowed) return { ok: true };

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: { shouldCreateUser: true },
  });
  if (error) return { ok: false, error: "No se pudo enviar el código. Prueba en un minuto." };
  return { ok: true };
}
