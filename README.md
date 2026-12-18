# Ascenso

PWA personal que convierte el plan de entrenamiento 2027 (`../plan`) y tus hábitos en misiones diarias con XP, niveles, rangos y rachas.

- **Stack:** Next.js 16 (App Router), React 19, TypeScript estricto, Tailwind 4, Supabase (auth, Postgres y RLS) y Vercel.
- **Offline primero:** los registros se guardan en IndexedDB y se sincronizan con Supabase al volver la conexión.
- **Lógica de juego:** funciones puras con tests (`src/lib/game`). Las fórmulas están en [`docs/formulas.md`](docs/formulas.md).
- **Puesta en marcha y pruebas en el móvil:** [`docs/FASE-1.md`](docs/FASE-1.md).

## Estructura

```
src/lib/time      Días de Madrid (Europe/Madrid)
src/lib/plan      Plan estructurado (plan.json, generado del Excel) + esquema Zod
src/lib/game      Motor: misiones, XP, niveles, rachas, penalizaciones
src/lib/store     IndexedDB, cola offline, sincronización y acciones con feedback
src/components    UI (panel de sistema, tarjetas de misión, cabecera de estado)
supabase/         Migraciones versionadas e importación del Excel
scripts/          build_plan.py (Excel → plan.json) e import_excel.py (Excel → SQL)
```

## Fases

1. **Auth, misiones diarias, XP, niveles, rachas y PWA**: esta.
2. Registro de entrenos con prellenado, temporizador, sobreentrenamiento controlado, récords e historial.
3. Stats del personaje (radar), evolución y desbloqueos.
4. Ranking con rivales ficticios, clanes, eventos y notificaciones push.

La tipografía Instrument Sans va con su licencia OFL (`src/app/fonts/OFL.txt`).
