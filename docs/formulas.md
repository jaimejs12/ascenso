# Fórmulas del juego

Todo el código está en `src/lib/game/`. Son funciones puras y tienen tests en `engine.test.ts`. Las constantes están en `config.ts`: si cambias una, actualiza también este documento.

## Fuente de verdad

- La base de datos solo guarda **hechos**: qué misión marcaste, qué día y con qué valor (tabla `completions`).
- El XP, el nivel, la racha y las penalizaciones **se recalculan** siempre a partir de esos hechos con `computeGame()`. Así, aunque algo se sincronice tarde desde el modo offline, el resultado es siempre el mismo.
- **Un día** = una fecha de calendario en `Europe/Madrid`. El día cambia a medianoche de Madrid, también con los cambios de hora.

## Misiones del día (`missions.ts`)

| Día | Misiones |
|---|---|
| Lunes, miércoles, viernes | Sesión de gimnasio (principal) + misiones fijas |
| Martes, jueves | Running por la mañana + gimnasio (principal) + misiones fijas. Las dos son obligatorias. |
| Sábado | Tirada larga o test (principal) + misiones fijas |
| Domingo | **Recuperación** (se completa sola) + misiones fijas |
| Semana de descarga (7, 12, 17, 22) | **Recuperación · descarga** (se completa sola y es la principal). Gimnasio y running pasan a **opcionales**: si los haces, suman XP, pero no hacerlos no penaliza. |
| Antes del 21 dic 2026 | Solo las misiones fijas |

**Misiones fijas por defecto** (editables en Ajustes):

| Misión | XP | Se cumple si… |
|---|---|---|
| Dormir a mi hora | 30 | Te acostaste antes de la hora objetivo + el margen (00:00 + 30 min) |
| Postura | 20 | La marcas |
| Movilidad | 20 | La marcas |
| Leer | 25 | Páginas ≥ 10 |
| Flexiones | 20 | Repeticiones ≥ 30 |

- **Sueño:** solo cuenta la hora de acostarte, porque es lo que controlas. Las horas dormidas se guardan para la stat de Concentración (Fase 3), pero no te penalizan si tardas en dormirte.
- **Altas y bajas de misiones:** solo cuentan **desde hoy** (`activeFrom` y `activeUntil`). Nunca cambian días pasados.

**XP del plan:** gimnasio 100 · running 80 · test de 5 o 10 km 150 · recuperación 40.

## XP de un día

```
base        = suma del XP de las misiones hechas (las opcionales también suman)
multiplicador = según la racha previa al día (tabla de abajo)
boost       = 50 % de base si el día es perfecto (100 % de las obligatorias)
check-in    = 10 + 2 × (días seguidos entrando − 1), con un tope de 30
XP del día  = round(base × multiplicador) + boost + check-in
```

| Racha previa | Multiplicador |
|---|---|
| 0-2 días | ×1 |
| 3-6 | ×1,1 |
| 7-13 | ×1,2 |
| 14-29 | ×1,35 |
| 30 o más | ×1,5 |

## Racha

- Un día **cumple** si la misión principal está hecha **y** al menos el **80 %** de las obligatorias también. Por ejemplo, 5 de 6.
- Un día **perfecto** = 100 % de las obligatorias. Da el boost y es lo que cuenta en el ranking (Fase 4).
- **Hoy** no rompe la racha hasta que termina. Si ya lo has cumplido, la racha mostrada lo incluye.
- **Congeladores:** 2 al mes (se reinician el día 1). Se usan desde Hoy ("Hoy estoy enfermo o lesionado") o al día siguiente para **ayer**. Un día congelado mantiene la racha (ni la sube ni la rompe), no penaliza y no da XP de misiones.

## Penalización (suave)

Si un día cerrado no cumple y no está congelado:

```
penalización = min(80, 25 + 10 × misiones obligatorias pendientes)
racha = 0
```

**Nunca pierdes progreso:** el XP no baja del mínimo del **nivel más alto que hayas alcanzado**. Puedes perder XP dentro de tu nivel, pero nunca un nivel ni un rango.

## Niveles y rangos

```
XP total para llegar al nivel L = 50 × L × (L − 1)
```

Nv 2 = 100 · Nv 10 = 4.500 · Nv 20 = 19.000 · Nv 30 = 43.500 · Nv 40 = 78.000 · Nv 50 = 122.500

| Rango | Niveles | Título |
|---|---|---|
| E | 1-9 | Despertado |
| D | 10-19 | Aprendiz |
| C | 20-29 | Cazador |
| B | 30-39 | Veterano |
| A | 40-49 | Élite |
| S | 50+ | Monarca |

**Calibración** (tiene un test): 27 semanas perfectas, del 21 dic al 27 jun, dejan en **rango A** (nivel 40-49). El rango S queda para después de junio, para que siga habiendo algo que perseguir.

## Anti-sobreentrenamiento

- El descanso y las descargas **cuentan como cumplidos**: la racha nunca te pide entrenar cuando no toca.
- Entrenar de más no da XP extra. Solo suma lo programado; en descarga, las sesiones son opcionales y valen lo mismo que una normal.
- El congelador por enfermedad o lesión protege la racha sin entrenar.
- Las flexiones diarias son "sin llegar al fallo". Si coinciden con un día de torso pesado, puedes bajar el objetivo en Ajustes.
