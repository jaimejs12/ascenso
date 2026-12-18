import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

const TYPES: readonly EmailOtpType[] = ["email", "signup", "magiclink", "invite", "recovery", "email_change"];

/**
 * Enlace de los emails de Supabase: /auth/confirm?token_hash=…&type=email.
 * Verifica el token, deja la sesión en cookies y entra en la app.
 * (En la PWA de iOS es mejor usar el código: el enlace abre Safari.)
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const dest = url.clone();
  dest.search = "";

  if (tokenHash && type && TYPES.includes(type)) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      dest.pathname = "/";
      return NextResponse.redirect(dest);
    }
  }
  dest.pathname = "/login";
  dest.searchParams.set("error", "enlace");
  return NextResponse.redirect(dest);
}
