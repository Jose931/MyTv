# Plan de implementación: MyTv – Mejoras en la reproducción de vídeo y en Seguir viendo

**Rama**: `feat/005-reproduccion-video` (carpeta de la feature: `specs/005-reproduccion-video`) | **Fecha**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Entrada**: especificación de la feature en `/specs/005-reproduccion-video/spec.md`

## Resumen

Se pule la reproducción: sin tirones, con confirmación al salir, retomando desde la ficha, con el audio y los subtítulos recordados y con botones para saltar la introducción y pasar al siguiente capítulo.

Enfoque técnico ([research.md](./research.md)):

- **Tirones: primero medir, después corregir.** Una versión de diagnóstico dice si faltan datos, si se pierden imágenes o si molesta una tarea de la app (D-01). Cada causa tiene ya su corrección (D-03). Cuatro fallos comprobados se corrigen en cualquier caso (D-02).
- **Introducción y créditos desde TheIntroDB**, con el identificador que ya da el proveedor en el 97 % de las series (D-04, D-05). Se descartan los datos de vídeos con otra duración (D-06).
- **La elección de audio y subtítulos va dentro del registro de Seguir viendo** (D-08). Se sincroniza y se borra con él. El servicio de cuentas no cambia.
- **Se reutiliza lo que hay**: los cuadros, la navegación, las tarjetas y la sincronización. Sin dependencias nuevas.

## Contexto técnico

**Lenguaje y versión**: TypeScript 5.x en la app; JavaScript en el proceso principal de Electron.

**Dependencias principales**: las ya existentes (`preact`, `electron`, mpv incluido). Ninguna nueva.

**Servicio externo nuevo**: TheIntroDB, API v4, gratuita y sin clave ([contracts/momentos.md](./contracts/momentos.md)).

**Almacenamiento**:

- Seguir viendo: un campo más en el registro que ya se guarda y sincroniza ([data-model.md](./data-model.md) §1).
- Catálogo: un campo más en las series (§6).
- Los momentos de cada episodio solo están en memoria.

**Pruebas**:

- Vitest para la lógica: momentos, pistas, Seguir viendo y textos.
- Validación final usando la app con [quickstart.md](./quickstart.md), en Windows y en la TV.

**Plataformas**: TV LG webOS 4.0+ (Chromium 53) y Windows 10/11 (Electron y mpv).

**Tipo de proyecto**: app de TV y de escritorio. El servicio de cuentas no se toca.

**Objetivos de rapidez**:

- Como máximo 1 tirón cada 30 minutos (SC-001).
- El vídeo no tarda en empezar más de 2 segundos respecto a hoy (FR-003). Consultar los momentos no lo retrasa (FR-023).
- El siguiente capítulo empieza en menos de 10 segundos (SC-008).

**Restricciones**:

- La cuenta de IPTV admite una sola conexión: las pruebas se hacen de dispositivo en dispositivo.
- Chromium 53: sin CSS Grid, `gap` ni `sticky`.
- LG no documenta cómo ampliar la reserva de vídeo de la TV, así que allí hay menos margen para corregir.
- TheIntroDB: 30 consultas cada 10 segundos y 5 000 al día.

**Alcance**: 1 pantalla muy modificada (reproductor), 3 con cambios (inicio y las dos fichas) y 9 textos nuevos en dos idiomas.

## Comprobación de la constitución

*PUERTA: debe cumplirse antes de la Fase 0 y volver a comprobarse tras la Fase 1.*

| Principio | Cómo se cumple | Estado |
|-----------|----------------|--------|
| **I. Simplicidad ante todo** | Sin dependencias ni cambios en el servicio. Los datos nuevos viajan en registros que ya existen. Se descarta una segunda base de datos para buscar por nombre (D-05). Solo se aplica la corrección de tirones que confirme la medición. La complejidad que añade se justifica abajo. | ✅ (con justificaciones) |
| **II. Español de España, con opción de inglés** | Los textos nuevos están en los dos idiomas en [contracts/reproductor.md](./contracts/reproductor.md) §7. La prueba de paridad los comprueba. | ✅ |
| **III. Cero alcance fantasma** | Solo lo que pide la spec. Los resúmenes y avances que también da TheIntroDB se ignoran. La versión de diagnóstico es temporal y no se publica. | ✅ |
| **IV. Verificable por una persona no técnica** | [quickstart.md](./quickstart.md) §4–§10 recorre los 11 criterios de éxito con pasos "hago / veo". | ✅ |
| **V. Respeto por los datos del usuario** | A TheIntroDB solo van el identificador de la serie, la temporada y el número. Ni cuentas, ni perfiles, ni direcciones de la IPTV (prueba M-13). Sin claves en el código. | ✅ |
| Restricciones: dependencias con motivo | Ninguna nueva. | ✅ |

**Resultado antes de la Fase 0**: SE CUMPLE.

**Nueva comprobación tras la Fase 1**: SE CUMPLE. El diseño no guarda ningún dato nuevo del usuario salvo la elección de audio y subtítulos, que pide FR-013.

## Estructura del proyecto

### Documentación (esta feature)

```text
specs/005-reproduccion-video/
├── spec.md
├── plan.md                      # Este fichero
├── research.md                  # Fase 0: mediciones y decisiones D-01 … D-16
├── data-model.md                # Fase 1: registro con pistas, momentos y reglas
├── quickstart.md                # Fase 1: preparar y validar usando la app
├── contracts/
│   ├── momentos.md              # API de TheIntroDB, interfaz interna y casos de prueba
│   └── reproductor.md           # Fichas, salida, ventana de pistas, botones, plataformas y textos
├── checklists/
│   └── requirements.md
└── tasks.md                     # Fase 2 (/speckit-tasks; este comando no lo crea)
```

### Código fuente (raíz del repositorio)

Solo se listan los ficheros nuevos (➕), modificados (✏️) o temporales (⏳).

```text
src/
├── main.tsx                     ✏️ solo si el diagnóstico lo pide: aplazar la actualización del catálogo
├── core/
│   ├── catalog.ts               ✏️ solo si el diagnóstico lo pide: esperar antes de procesar lo descargado
│   ├── moments.ts               ➕ consulta a TheIntroDB, reglas y botón que toca
│   ├── tracks.ts                ➕ recordar una pista y encontrarla en otro vídeo
│   ├── progress.ts              ✏️ campo tracks, cambiar solo la elección, "Dejar de ver"
│   ├── types.ts                 ✏️ CatalogItem.tmdbId
│   ├── xtream.ts                ✏️ mapSeries lee tmdb_id
│   ├── text.ts                  ✏️ formato del minuto (hoy dentro de Controls.tsx)
│   └── i18n/ (index.ts, es.json, en.json)   ✏️ idioma unificado y textos nuevos
├── app/
│   ├── components/Dialog.tsx    ✏️ showDialog devuelve su identificador
│   ├── nav/open.ts              ✏️ pregunta de retomar, común a las dos fichas
│   ├── player/
│   │   ├── Controls.tsx         ✏️ dos bloques, con el botón nuevo entre ellos; salir con confirmación
│   │   ├── TracksMenu.tsx       ✏️ marcas propias y botón Aceptar
│   │   └── diag.ts              ⏳ diagnóstico de tirones; se elimina al cerrar la historia 1
│   └── screens/
│       ├── Player.tsx           ✏️ salida, pistas recordadas, botones y cuándo se da por visto
│       ├── Home.tsx             ✏️ Seguir viendo abre la ficha; fuera resumeProgress
│       ├── MovieDetail.tsx      ✏️ pregunta de retomar y "Dejar de ver"
│       └── SeriesDetail.tsx     ✏️ igual, y selección si la ficha no carga
├── platform/
│   ├── webos/player.ts          ✏️ sin "reconectando" en pausa
│   └── windows/player.ts        ✏️ igual; opciones de loadfile
├── globals.d.ts                 ✏️ __INTRO_URL__ (y __DIAG__ ⏳)
└── styles/app.css               ✏️ botón sobre el vídeo y columna Aceptar

windows/mpv.js                   ✏️ posición una vez por segundo; opciones según el diagnóstico
tools/
├── build.mjs                    ✏️ __INTRO_URL__ y --diag ⏳
├── mock-xtream.mjs              ✏️ respuestas como TheIntroDB; --duration
├── mock-data/catalog.json       ✏️ tmdb_id en las series
└── spike/webos/spike.js         ✏️ prueba de las pistas al empezar y de TheIntroDB (comprobaciones P-2 y P-5)
vitest.config.ts                 ✏️ __INTRO_URL__
tests/unit/                      ➕ moments, tracks   ✏️ progress, xtream-mapping, i18n, track-labels
docs/                            ✏️ instalacion-windows.md, en/windows-installation.md e instalacion-lg-webos.md
```

**Decisión de estructura**: se mantiene el reparto actual. La lógica que se puede probar sin pantalla va a `src/core/`, y `Player.tsx` solo la usa. `service/` y `webos/` no cambian.

## Orden de implementación (guía para /speckit-tasks)

1. **Diagnóstico** (US1): versión `--diag` y prueba inicial de 30 minutos en los cuatro casos. **Puerta**: va antes que cualquier otro cambio en el reproductor, porque el SC-001 compara con la versión de hoy.
2. **US1 – Corrección**: los cuatro puntos de D-02 y la fila de D-03 que corresponda. Se repite la medición y se retira el diagnóstico.
3. **Base común**: formato del minuto, identificador de los cuadros, campo `tracks` y `removeProgress`, con sus pruebas.
4. **US2 – Retomar desde la ficha**. Se puede publicar junto con US1.
5. **US3 – Confirmar al salir**.
6. **US4 – Audio y subtítulos**. Antes, las comprobaciones P-2 y P-5 en la TV.
7. **US5 – Dejar de ver**.
8. **US6 – Siguiente capítulo**, con los 60 segundos: no necesita TheIntroDB.
9. **US7 – Datos de TheIntroDB**: "Saltar introducción" y, de paso, el momento exacto de los créditos en US6.
10. **Cierre**: validación completa con [quickstart.md](./quickstart.md) y revisión contra la constitución.

Dependencias entre historias (detalle en [tasks.md](./tasks.md)):

- **US2, US3, US4 y US6 dependen de US1**: la pausa no debe provocar "Reconectando…", cada vídeo debe empezar en marcha y con sus pistas por defecto, y un fallo de red al empezar no debe perder el minuto guardado.
- **US7 depende de US6**: comparten el botón y `src/core/moments.ts`.
- **US5** solo necesita la base común.

Casi todas tocan `Player.tsx`, así que conviene hacerlas en orden.

## Riesgos conocidos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Los tirones vienen del proveedor o de la conexión | La app no los puede quitar | El diagnóstico lo demuestra y el SC-001 ya lo prevé. Se informa al usuario |
| La causa en la TV está dentro de su reproductor | Poco margen: no hay opciones de reserva documentadas | Probar el otro formato de canal y esperar a tener 3 s (D-03). Si no basta, decide el usuario (T021) |
| TheIntroDB cambia, limita o cierra | Deja de salir "Saltar introducción" | La app sigue igual, y "Ver siguiente capítulo" sale a falta de 60 segundos |
| No se han encontrado las condiciones de uso de TheIntroDB | Podrían no permitir este uso | Leerlas en un navegador antes de construir US7 (T050) |
| El vídeo del proveedor es otra versión del capítulo | El salto cae mal | Se descartan los datos si la duración difiere en más de 60 s. Comprobación P-3 |
| El proveedor da un identificador equivocado | Botones a destiempo | La regla de la duración lo detecta casi siempre |
| La TV no deja cambiar de pista al empezar | Historia 4 incompleta en la TV | Comprobación P-2 antes de construirla |
| `Player.tsx` ya es grande y recibe seis historias | Regresiones | Las reglas van a `src/core/` con pruebas, y cada historia se valida antes de seguir |

## Complejidad justificada

> Complejidad añadida que exige justificación (Principio I).

| Complejidad | Por qué hace falta | Alternativa más simple descartada porque |
|-------------|--------------------|------------------------------------------|
| Versión de diagnóstico | Los tirones no tienen patrón y la causa no se conoce | Corregir a ciegas puede no servir o retrasar el arranque. Es temporal y se elimina |
| Servicio externo (TheIntroDB) | La spec pide esos datos y la app no puede deducirlos | Un tiempo fijo para saltar la introducción fallaría en casi todas las series |
| Reglas para descartar datos | Hay casos reales en los que no encajan (La casa de papel, Vikingos) | Usarlos tal cual mostraría "Ver siguiente capítulo" a mitad del capítulo |
| Guardar idioma **y** posición de la pista | Lo pide la spec: hay vídeos con dos pistas del mismo idioma o sin idioma | Guardar solo el número de pista falla entre capítulos y entre la TV y Windows |
| El proveedor simulado responde como TheIntroDB | Con el servicio real no se puede provocar que no responda o que no encaje | Probarlo solo con el real dejaría esos casos sin comprobar |
| Control de los subtítulos de la TV con `com.webos.media` (➕ `src/platform/webos/subtitles.ts`) | La TV no anuncia los subtítulos incrustados y los quita al cambiar de audio (D-18) | Con `textTracks` no hay lista que ofrecer. El servicio no está documentado por LG: si no contesta, la app queda como antes |
| Esperas distintas al cambiar de pista (15 s) y entre reintentos (5, 20, 35 y 50 s) | Cambiar de pista o reintentar demasiado pronto perdía la conexión (D-17) | Mantener los 5 s de antes dejaba el vídeo sin recuperar |

## Desviaciones respecto al plan (cierre, 2026-12-16)

| Qué | Lo previsto | Lo hecho |
|-----|-------------|----------|
| Corrección de tirones | Aplicar la fila de D-03 que dijera el diagnóstico | Con los cuatro puntos de D-02 ya no hay tirones: no se ha cambiado nada en `main.tsx`, `catalog.ts` ni en las opciones de mpv |
| Cortes al cambiar de pista (D-17) | No estaba previsto | Reintentos a los 5, 20, 35 y 50 s en los dos dispositivos. En Windows, 15 s de margen tras pedir una pista y sin lista del vídeo anterior mientras carga |
| Subtítulos en la TV (D-18) | Usar las pistas que da el `<video>` | Lista y control por `com.webos.media`, sin permisos nuevos ni cambios en `service/` o `webos/` |
| Condiciones de uso de TheIntroDB (T050) | Leerlas antes de construir la historia 7 | No se han leído: su web no las muestra sin navegador y el usuario decide seguir |
| Precisión de "Saltar introducción" (P-3, SC-009) | Anotar a cuánto queda cada salto | Validado por el usuario, sin medidas |
| Capítulos sin datos de créditos | 60 segundos antes del final | Se mantiene, aunque en Naruto el final empieza antes (D-04) |
| App de pruebas de la TV | Cambiar `tools/spike/webos/spike.js` | También `index.html` y `appinfo.json`; su paquete se genera en `out/spike/` |

**Revisión final contra la constitución**: SE CUMPLE (I, con las justificaciones de arriba; II a V sin desviaciones). La guía de instalación en la TV sigue estando solo en español, como antes de esta funcionalidad.
