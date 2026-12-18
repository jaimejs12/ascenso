# Fase 2 · Registro de entrenos

## Qué incluye
- **/entreno?d=AAAA-MM-DD** (se abre desde la misión de gimnasio → "Empezar entreno"):
  - Series prellenadas.
  - Sugerencia de carga.
  - Temporizador de descanso automático (+30 s / Saltar).
  - Aviso de récord.
  - "Terminar entreno" completa la misión del gimnasio.
- **Carreras:** en la misión de running anotas distancia, tiempo y esfuerzo (RPE). Muestra el ritmo.
- **/progreso:**
  - 1RM estimado por ejercicio.
  - Récords.
  - Ritmo de cada carrera.
- **Offline:** las series y carreras se guardan en IndexedDB (`ascenso-logs`) y se suben al recuperar la conexión.

## Reglas (lógica en `src/lib/training/logic.ts`, con tests)
- **Doble progresión:** se mantiene el peso hasta llegar al tope del rango de reps en todas las series.
  - Entonces sube la carga y se vuelve al mínimo de reps.
  - Pierna (no aislamiento): +5 kg. Torso: +2,5 kg. Ejercicios por lado: +2 kg.
- **Si no llegas al mínimo en ninguna serie:** −10 %.
- **Descarga:** −10 % de carga, menos series, RIR 4.
- **Récord:** se cuenta cuando ocurre una de estas cosas:
  - superas tu peso máximo;
  - superas tu 1RM estimado (Epley, hasta 12 reps);
  - haces más reps con el mismo peso o más.

  La primera vez que haces un ejercicio no cuenta como récord.
- **XP:** sigue siendo por misión. Las series de más no dan XP extra, para no premiar el sobreentrenamiento.

## Configuración
1. En Supabase → SQL Editor, ejecuta `supabase/migrations/20261219000100_training.sql`. Esto hace tres cosas:
   - añade la columna `deleted`;
   - añade el trigger de `updated_at`;
   - crea los índices.
2. No hay variables de entorno nuevas.
3. Despliega. En el móvil, cierra y abre la app para que el service worker v4 tome el control.
