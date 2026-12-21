/* Service worker de Ascenso.
 * - Estáticos de Next (/_next/static): caché primero (llevan hash).
 * - Navegaciones: red primero con 3 s de margen; sin red, la copia guardada.
 * - Supabase y otros orígenes: no se tocan (la cola offline vive en IndexedDB).
 */
const VERSION = "v13";
const STATIC_CACHE = `ascenso-static-${VERSION}`;
const PAGES_CACHE = `ascenso-pages-${VERSION}`;
const PRECACHE = ["/", "/semana", "/progreso", "/entreno", "/personaje", "/ranking", "/ajustes", "/offline", "/manifest.webmanifest", "/icons/192", "/icons/512",
  "/missions/gimnasio.webp", "/missions/running.webp", "/missions/lectura.webp",
  "/missions/flexiones.webp", "/missions/estiramientos.webp", "/missions/postura.webp",
  "/missions/dormir.webp", "/missions/agua.webp"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PAGES_CACHE);
      // Si alguna falla (p. ej. sin sesión), seguimos: se guardará al visitarla.
      await Promise.allSettled(
        PRECACHE.map(async (url) => {
          const res = await fetch(url, { credentials: "include" });
          if (res.ok && !res.redirected) await cache.put(url, res);
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([STATIC_CACHE, PAGES_CACHE]);
      for (const key of await caches.keys()) if (!keep.has(key)) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms));
}

async function networkFirst(request) {
  const cache = await caches.open(PAGES_CACHE);
  try {
    const response = await Promise.race([fetch(request), timeout(3000)]);
    // Solo guardamos páginas reales de la app, no redirecciones a /login.
    if (response.ok && !response.redirected) await cache.put(request, response.clone());
    return response;
  } catch {
    const url = new URL(request.url);
    return (
      (await cache.match(request, { ignoreSearch: true })) ||
      (await cache.match(url.pathname)) ||
      (await cache.match("/")) ||
      (await cache.match("/offline")) ||
      new Response("Sin conexión", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } })
    );
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(STATIC_CACHE);
  // Busca en todas las cachés: las imágenes se precargan al instalar.
  const hit = await caches.match(request);
  const fresh = fetch(request)
    .then((response) => {
      if (response.ok) void cache.put(request, response.clone());
      return response;
    })
    .catch(() => hit);
  return hit || fresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
  } else if (url.pathname.startsWith("/icons/") || url.pathname.startsWith("/missions/") || url.pathname === "/manifest.webmanifest") {
    event.respondWith(staleWhileRevalidate(request));
  } else if (request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) {
    // Navegación del cliente de Next: red, y si no hay, que Next haga navegación completa.
    event.respondWith(fetch(request).catch(() => Response.error()));
  }
});

// Fase 4: notificaciones push.
self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(data.title || "[SISTEMA]", {
      body: data.body || "",
      icon: "/icons/192",
      badge: "/icons/192",
      tag: data.tag || "ascenso",
      renotify: true,
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = wins.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) {
        await open.focus();
        if ("navigate" in open) await open.navigate(url);
      } else await self.clients.openWindow(url);
    })(),
  );
});
