# Fase 4 · Rivales, clanes, mazmorras y recordatorio

## Qué hay
- **Clasificación** (`/ranking`, pestaña nueva): 30 cazadores, tu puesto, cuánto te falta para pasar al de arriba y a cuánto está el de abajo, tu puesto al final de cada mes. Pestaña de **clanes** con tu clan desplegado.
- **Hoy**: tarjeta de la mazmorra de la semana (progreso y +150 XP) y tarjeta de clasificación.
- **Avisos**: «Mazmorra superada», «Puesto #N · Has adelantado a …» al marcar misiones, y al abrir la app «Has caído al puesto #N» o «Subes N puestos desde ayer».
- **Recordatorio push** hacia las 21:00 (22:00 en verano) solo si tu día aún no cuenta: racha en peligro, misiones que faltan y prueba de rango activa. Se activa en Ajustes → Notificaciones (incluye «Enviar prueba»).

Fórmulas y calibración: `docs/formulas.md`.

## Archivos
- `src/lib/game/events.ts`, integración en `engine.ts` (`DaySummary.eventXp`, `GameState.event`, `eventsWon`).
- `src/lib/game/rivals.ts`, `season-curve.ts`, `rivals.test.ts`.
- `src/components/ranking/*`, `src/app/(app)/ranking/page.tsx`.
- Push: `supabase/migrations/20261221000100_push.sql`, `src/lib/push/{client,server,reminder}.ts`, `src/app/api/push/test`, `src/app/api/cron/reminder`, `vercel.json` (cron `0 20 * * *` UTC), `public/sw.js` v7.

## Puesta en marcha del push
1. Aplicar la migración `20261221000100_push.sql` en Supabase.
2. En Vercel → Settings → Environment Variables (Production): `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET` (valores en `.env.local`) y `SUPABASE_SERVICE_ROLE_KEY` (Supabase → API keys → secret).
3. Desplegar. En el móvil (app instalada desde Chrome): Ajustes → Notificaciones → Activar → Enviar prueba.

Vercel Hobby ejecuta el cron una vez al día con margen de hasta una hora; por eso es «hacia las 21:00».
