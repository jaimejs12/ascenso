# Fórmulas del juego

Todo el código está en `src/lib/game/`. Son funciones puras y tienen tests en `engine.test.ts`. Las constantes están en `config.ts`: si cambias una, actualiza también este documento.

## Fuente de verdad

- La base de datos solo guarda **hechos**: qué misión marcaste, qué día y con qué valor (tabla `completions`).
- El XP, el nivel, la racha y las penalizaciones **se recalculan** siempre a partir de esos hechos con `computeGame()`. Así, aunque algo se sincronice tarde desde el modo offline, el resultado es siempre el mismo.
- **Un día** = una fecha de calendario en `Europe/Madrid`. El día de juego cambia a las **04:00** de Madrid (lo hecho entre 00:00 y 03:59 cuenta para el día anterior), también con los cambios de hora.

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

## Personaje (Fase 3)

Código: `src/lib/game/character.ts` y `src/lib/game/unlocks.ts`, con tests.

### Estadísticas
- Cada misión completada reparte su **XP base** (sin multiplicadores) entre sus estadísticas:
  - Gimnasio y running → Fuerza (los tests, también Confianza).
  - Postura, movilidad, flexiones, agua y descanso → Disciplina.
  - Lectura → Sabiduría y Concentración.
  - Sueño → Concentración y Disciplina.
- **Confianza** suma además:
  - +10 por cada día perfecto;
  - +15 por cada récord (peso máximo, 1RM estimado o reps con un peso).
- Los días de baja no suman.
- Cada estadística se multiplica por un peso para que todas suban a un ritmo parecido:

  | Estadística | Peso |
  |---|---|
  | Fuerza | 0,8 |
  | Disciplina | 1 |
  | Sabiduría | 7,5 |
  | Concentración | 3,4 |
  | Confianza | 5,5 |

  Calibrado con la simulación del test: con el plan al 100 % todas acaban entre el nivel 30 y el 40 en junio. Al 70 % quedan claramente por debajo.
- **Nivel de una estadística:** puntos para el nivel L = 15 · L · (L − 1).
- **Radar:** la línea discontinua marca cómo estabas hace 30 días.

### Desbloqueos por nivel
- **Títulos** (niveles 1, 4, 8, 12, 16, 21, 26, 31, 36, 40, 50): Despertado → Monarca.
- **Temas** (niveles 1, 6, 14, 24, 34, 45): Arco, Éter, Jade, Carmesí, Oro, Sombra.
- Si bajas de nivel por penalización, puedes quedarte por debajo de un título o tema elegido. En ese caso se usa el de por defecto hasta que lo recuperes.

### Insignias
Las insignias son logros por hechos:
- primer día, entreno y carrera;
- rachas de 7, 30 y 100 días;
- semana perfecta;
- 1 y 25 récords;
- 500 series;
- 20 carreras registradas;
- 30 días de lectura y 30 de agua;
- test de 5 o 10 km.

## Rangos: pruebas de ascenso y habilidades (Fase 3b)

El nivel solo te da **derecho a intentar** el siguiente rango (D 10, C 20, B 30, A 40, S 50).
Para conquistarlo hay que aceptar la **prueba de ascenso** (botón en Hoy) y superarla:

| Rango | Cada día de los 7 | Además |
|---|---|---|
| D | cumplido (racha) | — |
| C | cumplido | 5 perfectos, 1 récord |
| B | perfecto | 1 récord en un ejercicio básico |
| A | perfecto | 2 récords y la tirada larga (o un test) |
| S | perfecto | 3 récords (uno básico) y la tirada larga |

- Los 7 días son los primeros 7 días **no** de baja desde que la aceptas (hoy incluido).
- Un día cerrado que no cumple rompe la prueba. Se puede reintentar al día siguiente.
- "Segundo aliento" **no** salva un día de prueba.
- La prueba se supera el 7.º día en cuanto se cumple todo (no hace falta esperar al cambio de día).

Habilidades (se activan el día siguiente a conquistar el rango y se acumulan):

| Rango | Habilidad | Efecto |
|---|---|---|
| D | Segundo aliento | 1 vez/semana ISO, un día cerrado con la principal hecha y ≥70 % cuenta como cumplido |
| C | Día de caza | 1 vez/semana, XP base ×2 ese día (se activa en Hoy) |
| B | Escudo | penalización ×0,5 |
| A | Dominio | bonus de día perfecto +75 % (en vez de +50 %) |
| S | Monarca | multiplicador de racha mínimo ×1,2 |

Cuenta atrás de la cabecera: XP que falta para el nivel del siguiente rango ÷ XP neto medio de los últimos 14 días cerrados.

Simulación (6 meses, aceptando cada prueba en cuanto se puede y caza los miércoles):

| Cumplimiento | Nivel | Rango conquistado |
|---|---|---|
| 100 % | 47 | A |
| 90 % | 39 | B |
| 70 % | 36 | B |

S no es alcanzable en los 6 meses del plan: es el objetivo de después.

## Insignias por niveles

| Insignia | Bronce | Plata | Oro | Maestro |
|---|---|---|---|---|
| Racha (mejor) | 14 | 30 | 60 | 150 días |
| Días perfectos | 10 | 30 | 75 | 150 |
| Récords | 20 | 60 | 120 | 180 |
| Volumen (Σ kg×reps) | 50 t | 125 t | 250 t | 375 t |
| Kilómetros | 50 | 150 | 300 | 450 |
| Páginas leídas | 300 | 750 | 1300 | 1800 |
| Flexiones | 1000 | 2500 | 4500 | 5500 |
| Agua (días) | 30 | 60 | 120 | 180 |
| Dormir a tu hora (días) | 30 | 60 | 120 | 180 |
| Tests de carrera | test 5 km | 5 km < 27′ | 10 km < 55′ | 10 km < 50′ |

Calibradas con la simulación: con 6 meses perfectos se llega a Maestro en casi todas
(1880 páginas, 5640 flexiones, ~387 t, ~476 km, 174 récords); con un 90 % se queda en Oro/Plata.

## Fase 4 · Clasificación, clanes y mazmorras

### Rivales
29 cazadores ficticios + tú = 30. El día t (0…188) de la temporada (18-dic-2026 → 24-jun-2027, T = 189):

    XPᵢ(t) = Kᵢ · P(t) · (1 + Sᵢ · (1 − (t+1)/T))

- `P(t)`: XP acumulado de una temporada perfecta (tabla fija `season-curve.ts`, 112.118 XP) + 150/7 XP por día de mazmorras (≈ 116.168 al final).
- `Kᵢ` = 0,955 · 0,9 · 0,81 · 0,78 · … · 0,06: fracción de la temporada perfecta con la que acaba cada rival.
- `Sᵢ` = estilo, rota entre [0,5 · −0,25 · 0,35 · 0,1 · 0,6 · −0,2 · 0,25 · 0 · 0,45 · −0,3]: positivo = arranca fuerte y se desinfla; negativo = remonta al final.
- Tu XP de temporada = Σ (XP ganado − penalizaciones) de los días de la temporada.

Puesto final simulado (semillas 7/11/23):

| Cumplimiento | Puesto final |
|---|---|
| 100 % | 1 (nº 2 en los meses 3–5; el 1 llega en junio) |
| 97 % | 2–3 |
| 95 % | 3–4 |
| 90 % | 4–7 |
| 85 % | 7–9 |
| 80 % | 9–13 |
| 70 % | 12 |

### Clanes
5 clanes de 6; puntuación = media de XP de sus miembros. Tus 5 compañeros son de media tabla (K 0,57 · 0,54 · 0,42 · 0,27 · 0,24): tu clan acaba 1º solo con temporada perfecta, 2º al 95 % y último al 70 %.

### Mazmorras (reto semanal, lunes–domingo)
Rotan cada semana: 3 días perfectos · todos los gimnasios · agua 6/7 · todas las carreras · 2 récords · lectura 6/7 · 6 días cumplidos. Recompensa **+150 XP** el día en que se completa (incluida en el XP del día). Un día de baja (congelado) no cuenta, pero en "todos los entrenos" descuenta ese entreno del objetivo.

## Músculos trabajados (Semana)

Cada serie registrada (no borrada, con repeticiones) suma a cada músculo del ejercicio su factor: **1** al principal y **0,5** a los que ayudan. Series efectivas de un músculo = Σ series × factor (recuento fraccionado, Pelland et al., 2024). Correr no cuenta.

Referencia para hipertrofia: **10–20 series efectivas por músculo y semana** (Schoenfeld et al., 2017). El color va de rojo muy claro (pocas series) a rojo oscuro y satura en 20.

Asignación en `src/lib/training/muscles.ts`. Ejemplos: press banca = pecho 1 · tríceps 0,5 · hombro anterior 0,5; dominadas = dorsales 1 · bíceps 0,5 · espalda alta 0,5; peso muerto rumano = isquios 1 · glúteo 0,5 · lumbar 0,5.

Una semana completa del plan (series base): tríceps 18 · cuádriceps 16,5 · bíceps 16 · pecho 14,5 · dorsales 14,5 · espalda alta 14 · glúteos 12,5 · hombro lateral 12 · isquios 12 · hombro anterior 10,5 · hombro posterior 7,5 · gemelos 7 · abdomen 6 · antebrazo 5,5 · lumbar 4,5.

## Mover entreno

Desde Hoy o Semana puedes mover el entreno de gimnasio o la carrera de un día a otro **de la misma semana** (lunes–domingo). Si el otro día tiene una sesión del mismo tipo, se intercambian; si no, el día que queda libre pasa a Recuperación. La racha cuenta el día en que lo hagas.

- Solo de hoy en adelante, y nada que ya esté hecho.
- Máximo **2 cambios por semana**. Se puede deshacer el último.
- Avisos (no bloquean): dos días de pierna seguidos, pierna el día antes de la tirada larga o de una carrera exigente, semana sin ningún descanso.

Se guarda como hecho en `completions`: día = origen, clave `__move:<gym|run>:<destino>` (`src/lib/plan/moves.ts`). El plan efectivo (`plan.moved`) se recalcula a partir de esos hechos, también en el recordatorio nocturno.

## Cuerpo (revisión mensual)

Una revisión al mes, sin XP: peso, % grasa y masa muscular de la báscula (BIA) y perímetros (brazo relajado y contraído, pecho, cintura, cadera, muslo, cuello). Se guarda en `completions` con la clave `__body` (`src/lib/body/body.ts`). Las 3 medidas del Excel (ago, sep y dic 2026) vienen incluidas.

- **Días de revisión:** 3 ene, 7 feb, 14 mar, 18 abr, 23 may y 27 jun. Ese día y los 6 siguientes, Hoy muestra la tarjeta «Revisión del mes» hasta que la apuntes; la noche antes llega un aviso.
- **Gráficas:** un punto por mes (la última medida del mes) sobre la banda del plan entre el objetivo realista y el exigente (`objetivos_6_meses.md`).
- **Color de cada medida:** verde si está dentro o por delante del objetivo de ese mes (en cintura y % grasa, si no lo supera).
- **Consejo** con las dos últimas revisiones, ritmo normalizado a 30 días (objetivo +1,1–1,6 kg/mes):
  - peso < +0,8 kg/mes → +200–300 kcal;
  - cintura > +1 cm/mes sin que suban brazo, pecho ni muslo → −150 kcal y revisar el RIR;
  - peso > +2 kg/mes pasado el primer mes y la cintura sube → −150 kcal;
  - cintura > 76 cm → alarma: −150–200 kcal.
