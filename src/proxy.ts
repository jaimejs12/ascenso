import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { LOCAL_MODE } from "@/lib/local-mode";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/env";

const PUBLIC_PATHS = [
  "/login",
  "/auth",
  "/offline",
  ...(process.env.NEXT_PUBLIC_PREVIEW === "1" ? ["/preview"] : []),
];

/** Refresca la sesión de Supabase y manda a /login si no hay usuario. */
export async function proxy(request: NextRequest) {
  // Modo local (solo `next dev`): sin login.
  if (LOCAL_MODE) {
    if (request.nextUrl.pathname === "/login") return NextResponse.redirect(new URL("/", request.url));
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`));

  // Enlaces de email que aterrizan en otra ruta (p. ej. la Site URL): reenviarlos
  // a quien sabe canjearlos en vez de perder el token al ir a /login.
  if (!data?.claims && !path.startsWith("/auth/")) {
    const params = request.nextUrl.searchParams;
    const target = params.has("code") ? "/auth/callback" : params.has("token_hash") ? "/auth/confirm" : null;
    if (target) {
      const url = request.nextUrl.clone();
      url.pathname = target;
      return NextResponse.redirect(url);
    }
  }

  if (!data?.claims && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: [
    // Todo menos estáticos, iconos, manifest, service worker y la tarea programada (lleva su propio secreto).
    "/((?!_next/static|_next/image|api/cron|icons|missions|sounds|sw.js|manifest.webmanifest|favicon.ico|.*\\.(?:png|svg|ico|webp|txt)$).*)",
  ],
};
