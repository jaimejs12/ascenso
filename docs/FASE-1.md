# Fase 1: puesta en marcha

Qué incluye esta fase:
- Login con código por email, solo para tu email.
- Misiones diarias generadas a partir del plan, más las misiones fijas configurables.
- XP, niveles, rangos E→S, rachas con multiplicador, congeladores y penalizaciones suaves.
- Aviso "[SISTEMA]" al completar, sonido y vibración opcionales, y pantalla de subida de nivel.
- PWA instalable con modo offline: registras sin cobertura y se sincroniza al volver la conexión.
- Importación del Excel (por ahora tiene 3 mediciones; los entrenos se importarán cuando los registres).

## 1. Supabase (una vez)

1. Crea un proyecto en https://supabase.com, en la región **West EU (Paris)** o **Central EU (Frankfurt)**.
2. **SQL Editor:** ejecuta, en este orden, el contenido de:
   - `supabase/migrations/20261218000100_core.sql`
   - `supabase/migrations/20261218000200_logs.sql`

   Si usas la CLI: `npx supabase link --project-ref <ref>` y después `npx supabase db push`.
3. **Authentication → Sign In / Providers → Email:**
   - Email activado.
   - **Confirm email**: activado.
   - **Email OTP Length**: 6.
4. **Authentication → Emails:** cambia **dos** plantillas, **Confirm signup** (se usa la primera vez, cuando tu usuario aún no existe) y **Magic Link** (todas las demás veces). Así envían el **código**: en iOS, el enlace abriría Safari y no la app instalada. Deja también un enlace de respaldo que funciona en el navegador.
   - Asunto: `Tu código de Ascenso`
   - Cuerpo (el mismo en las dos):
     ```html
     <p>Tu código: <strong>{{ .Token }}</strong></p>
     <p>Caduca en 1 hora.</p>
     <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">O entra con este enlace (solo en el navegador)</a></p>
     ```
5. **Authentication → URL Configuration → Site URL:** la URL de Vercel, por ejemplo `https://ascenso-xxx.vercel.app`.
6. **Tras tu primer login**, desactiva los registros nuevos: **Authentication → Sign In / Providers → "Allow new users to sign up" = off**. A partir de ahí nadie más puede crear cuenta, aunque conozca la URL. Además, el servidor solo envía códigos a `ALLOWED_EMAIL` y RLS limita cada fila a tu usuario.
7. Copia la **Project URL** y la **anon public key** desde **Project Settings → API**.

> El SMTP gratuito de Supabase tiene un límite de pocos emails por hora. Para un solo usuario basta. Si algún día no te llega el código, espera unos minutos.

## 2. Vercel

1. Sube el repo a GitHub (privado) y haz **Import Project** en Vercel. El framework se detecta solo (Next.js).
2. **Settings → Environment Variables** (Production y Preview):

| Variable | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon public key |
| `ALLOWED_EMAIL` | tu email |

3. Haz **Deploy**. Después vuelve al paso 1.5 y pon la URL definitiva como Site URL.

## 3. Importar el Excel

```bash
npm run import:excel          # genera supabase/seed/excel_import.sql
```

Pega el contenido en el **SQL Editor** de Supabase **después de tu primer login**, porque el script usa tu usuario. Puedes repetirlo cuando quieras: borra lo importado antes y lo vuelve a insertar.

Si cambias el plan en el Excel, regenera el JSON con `npm run plan:build`. El plan que usa la app se guarda en tu cuenta la primera vez que entras. El editor del plan desde la app llega en la Fase 2.

## 4. Desarrollo local

```bash
cp .env.example .env.local    # y rellena los valores
npm install
npm run dev                   # http://localhost:3000
npm test                      # tests del motor de juego y de las fechas
npm run typecheck && npm run lint
```

El service worker solo se registra en producción (`npm run build && npm start`).

## 5. Probar en el móvil

**Android (Chrome):**
1. Abre la URL de Vercel e inicia sesión con el código.
2. Menú ⋮ → **Instalar aplicación**.
3. Abre la app desde el icono. Marca una misión y verás el aviso, el sonido y la vibración.
4. **Prueba offline:** activa el modo avión, abre la app y marca 2 misiones (verás "Sin conexión · 2 pendientes"). Quita el modo avión y en unos segundos desaparece el aviso. En Supabase → Table Editor → `completions` están las filas.

**iPhone (Safari, iOS 16.4 o posterior):**
1. Abre la URL en **Safari**, no en Chrome.
2. Compartir → **Añadir a pantalla de inicio**.
3. Abre la app desde el icono e inicia sesión **dentro de la app**. La sesión de Safari no se comparte con la app instalada, por eso el acceso es con código.
4. Haz la misma prueba offline que en Android. En iPhone no hay vibración, porque iOS no la permite en webs.

**Qué comprobar:**
- La barra de XP sube al momento.
- Desliza una tarjeta a la derecha para completarla.
- "Leer" abre un contador y "Dormir" un formulario.
- Domingo: la Recuperación aparece hecha.
- Semana: navega hasta la semana 7 (descarga) y verás los entrenos como opcionales.
- Al cambiar de día (medianoche de Madrid), ayer queda cerrado. Si no lo cumpliste, Hoy te ofrece usar un congelador.
