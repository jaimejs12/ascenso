import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * Vuelta del enlace por defecto de Supabase ({{ .ConfirmationURL }}):
 * llega con ?code=… (PKCE) y se canjea por una sesión en cookies.
 * Funciona en el mismo navegador en el que pediste el código.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const dest = url.clone();
  dest.search = "";

  if (code) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      dest.pathname = "/";
      return NextResponse.redirect(dest);
    }
    console.error("[auth] exchangeCodeForSession", error.code, error.message);
  } else if (url.searchParams.get("error_description")) {
    console.error("[auth] callback", url.searchParams.get("error_code"), url.searchParams.get("error_description"));
  }

  dest.pathname = "/login";
  dest.searchParams.set("error", code ? "otro-navegador" : "enlace");
  return NextResponse.redirect(dest);
}
