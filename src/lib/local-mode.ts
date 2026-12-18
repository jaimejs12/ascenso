/**
 * Modo local sin login ni Supabase, para probar en el ordenador.
 * Solo con NEXT_PUBLIC_LOCAL_MODE=1 y `next dev`: en una build de producción
 * (Vercel) NODE_ENV es "production" y esto es siempre false.
 * Los datos se guardan solo en el navegador (IndexedDB).
 */
export const LOCAL_MODE =
  process.env.NEXT_PUBLIC_LOCAL_MODE === "1" && process.env.NODE_ENV !== "production";
