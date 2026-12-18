# Fase 3 · Personaje

## Qué incluye
- **Pestaña Personaje:**
  - Radar con las 5 estadísticas: Fuerza, Disciplina, Sabiduría, Concentración y Confianza.
  - Comparación con hace 30 días.
  - Nivel de cada estadística y qué la hace subir.
- **Títulos y temas:** se desbloquean por nivel.
  - El título elegido sale en la cabecera.
  - El tema cambia el color del sistema en toda la app.
- **Insignias:** 14 logros, con su progreso.
- **Al subir de nivel:** un aviso te dice qué has desbloqueado.

Fórmulas en `docs/formulas.md` (sección Personaje).

## Configuración
1. En Supabase → SQL Editor, ejecuta `supabase/migrations/20261220000100_profile_prefs.sql`. Añade las columnas `title` y `theme` a `profiles`.

   Si no se aplica, la app funciona igual, pero el título y el tema solo se guardan en el móvil.
2. No hay variables de entorno nuevas.
3. Despliega. En el móvil, cierra y abre la app (service worker v5).

## Fase 3b: rangos que se ganan, insignias por niveles y temas-mundo

- **Prueba de ascenso** (7 días) para subir de rango; panel en Hoy con requisitos y progreso, y "SIGUIENTE" en la cabecera con la cuenta atrás.
- **Emblema de rango** en SVG que evoluciona (anillos, runas, corona, aura); en silueta el que estás intentando.
- **Ceremonia de ascenso** con la habilidad ganada.
- **Habilidades**: Segundo aliento, Día de caza, Escudo, Dominio, Monarca (ver `formulas.md`).
- **Marcos de las misiones** según rango: E liso, D borde vivo, C brillo, B esquinas, A/S borde animado (S en oro).
- **Insignias** Bronce/Plata/Oro/Maestro con medalla y barra hacia el siguiente nivel.
- **Temas**: Arco, Brasa (nv 8), Escarcha (16), Tormenta (26), Sombra (36), Monarca (nv 50 + rango S). Cada uno cambia fondo animado, barra de nivel, marcos, efecto al completar, sonidos y subida de nivel. Con "reducir movimiento" se quitan las animaciones.
- Datos: claves especiales `__trial` y `__hunt` en `completions` (no hace falta migración).
- Lab: escenarios "Prueba de rango C/B/A: último día".

## Fase 3c: sentirse pobre en E y poderoso en A

- **La interfaz sube de calidad con el rango** (`html[data-rank]`, en `globals.css`):
  E gris, con ruido y sin brillo (imágenes casi en blanco y negro, barra plana, sin efectos);
  D color a medias; C brillo completo; B relieve, aura y chispas; A/S cielo que respira,
  aura en la cabecera, onda expansiva al completar y temblor al subir de nivel.
  La intensidad de todos los brillos sale de `--glow-k`.
- **Emblemas por materiales** (`RankEmblem`): hierro oxidado → hierro forjado → acero con runas →
  plata con alas → obsidiana y oro con llamas, corona y órbita → oro blanco con rayos (S). Crecen con el rango.
- **Poder** = 4 × Σ niveles de estadísticas × 3^rango (`lib/game/power.ts`). En cabecera y Personaje,
  con la comparación de hace 30 días y lo que valdrías en el siguiente rango.
- **Voz del sistema por rango** (`lib/rank/voice.ts`): saludo en Hoy y avisos (despectiva en E, respetuosa en A).
- **Sonidos por rango**: en E un pitido seco; en D media melodía; en A/S con un grave debajo.
- **Zonas selladas en E**: estadísticas, títulos y temas (nunca el registro).
- **Visión del siguiente rango** (5 s): botón en la prueba de ascenso y "VER" en la cabecera.
- **Ceremonia en cuatro tiempos**: el emblema viejo se agrieta, estalla, aparece el nuevo y una onda
  transforma la interfaz por detrás; luego la habilidad.
- Sin título elegido se usa el más alto desbloqueado.
