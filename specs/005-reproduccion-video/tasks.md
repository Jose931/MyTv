---

description: "Lista de tareas de la feature 005: mejoras en la reproducción de vídeo y en Seguir viendo"
---

# Tareas: MyTv – Mejoras en la reproducción de vídeo y en Seguir viendo

**Entrada**: documentos de diseño de `/specs/005-reproduccion-video/`

**Requisitos previos**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Pruebas**: se incluyen las que pide el plan (research D-15): Vitest para la lógica en `tests/unit/`. Las pantallas se validan usando la app con [quickstart.md](./quickstart.md) (Principio IV).

**Organización**: por historia de usuario, en el orden de prioridad de la spec.

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: se puede hacer a la vez que las demás tareas [P] de su bloque, porque toca ficheros distintos. Si antes hace falta terminar otra tarea, lo dice la propia tarea.
- **[US1…US7]**: historia de usuario a la que pertenece la tarea.
- **👤**: necesita al propietario (la TV, la cuenta de IPTV real o una decisión). No se puede dar por hecha sin esa persona.
- **⏳**: código temporal, que se elimina en T022.

## Convención de rutas

Lógica en `src/core/`, interfaz en `src/app/`, plataformas en `src/platform/`, mpv en `windows/mpv.js`, estilos en `src/styles/app.css`, pruebas en `tests/unit/`, herramientas en `tools/`. No se toca nada de `service/` ni de `webos/`.

## Reglas que valen para todas las tareas

- **Chromium 53**: sin CSS Grid, `gap`, `sticky` ni `AbortController`.
- **Textos**: siempre con `t(...)`. Ninguno escrito en el código de las pantallas.
- **Privacidad**: ninguna dirección de reproducción ni dato de la IPTV en mensajes, registros (`console`) ni en el diagnóstico.
- **Una sola conexión**: con la cuenta real no se puede reproducir en los dos dispositivos a la vez.
- **Foco tras un cuadro**: al cerrarse, el cuadro devuelve el foco al elemento que lo abrió. Lo que cambie el foco o navegue desde uno de sus botones se hace cuando el cuadro ya se ha cerrado (`setTimeout` de 0 ms); si no, se pierde.
- **Cuadro y pantalla**: el reproductor y las fichas cierran su propio cuadro con `closeDialog(id)` al desmontarse. Si no, al volver tras 30 minutos fuera o al cerrarse la sesión desde otro sitio, seguiría encima de la pantalla nueva. `askResume` y `askStopWatching` devuelven ese identificador. No se cierran los cuadros de otros: los avisos de error necesitan que se pulse su botón.

---

## Fase 1: Preparación y diagnóstico de los tirones

**Objetivo**: saber cuántos tirones hay hoy y por qué, **antes** de cambiar el reproductor (research D-01, P-1).

- [X] T001 Ejecutar `npm test`, `npm run typecheck` y `npm run build` con `package.json` sin cambios y confirmar la línea base (el 2026-12-16: 371 pruebas en verde).
- [X] T002 [P] ⏳ Añadir la opción `--diag` a `tools/build.mjs`: inyecta `__DIAG__` (`true` o `false`) y, si está activa, escribe en la consola "VERSIÓN DE DIAGNÓSTICO: no publicar". Declarar la constante en `src/globals.d.ts`.
- [X] T003 [P] ⏳ Crear `src/app/player/diag.ts` según research D-01, sin cambiar nada de la reproducción:
  - **Tirón**: con el vídeo en marcha, avanza menos de la mitad que el reloj durante 250 ms o más. No cuentan la carga, las pausas ni los 2 s posteriores a un salto.
  - **Posición**: la consulta el propio módulo cada 125 ms (`video.currentTime` en la TV; `window.mytvNative.mpv.get('time-pos')` en Windows). **No** usar el evento `time`: tras T014 llega una vez por segundo y la medición de después no serviría.
  - **Datos de cada tirón**: los de la tabla de D-01. En la TV, `waiting`, `buffered` y `getVideoPlaybackQuality()` (si no existe, `webkitDroppedFrameCount`). En Windows, `paused-for-cache`, `demuxer-cache-duration`, `frame-drop-count`, `decoder-frame-drop-count`, `mistimed-frame-count` y `hwdec-current`.
  - **Tareas de la app en los 2 s anteriores**: con los avisos que ya existen, `onLocalChange` (`src/core/lists.ts`), `onSynced` (`src/core/sync.ts`) y `onCatalogChange` (`src/core/catalog.ts`), más una función `mark(nombre)` para los controles.
  - **En pantalla**, en una esquina: segundos que ha tardado en empezar el último vídeo o canal (también al cambiar de canal), tirones por tipo y el detalle de los últimos 5.
- [X] T004 ⏳ Enlazar `diag.ts` en `src/app/screens/Player.tsx`, todo bajo `if (__DIAG__)`: arrancarlo al crear el reproductor, pararlo al destruirlo, avisar de cargas, saltos y pausas, y llamar a `mark` al mostrar u ocultar los controles. Ningún otro cambio en el fichero. Depende de T002 y T003.
- [X] T005 ⏳ Calibrar `src/app/player/diag.ts` en Windows con un vídeo local (`npm run mock -- --media <vídeo>`): 10 minutos seguidos marcan 0 tirones; pausar, saltar y cargar tampoco cuentan; un corte provocado de 2 s cuenta como uno, con su tipo. — **Hecho el 2026-12-16** con un vídeo local generado (13 min) y un banco de pruebas fuera del repositorio que usa el reproductor, mpv y `diag.ts` reales, sin iniciar sesión: 10 min seguidos (9:53 medidos) y 0 tirones; 3 pausas, 4 saltos (uno en pausa) y 4 cargas, 0; un corte de 2 s por encima de la reserva, 1 tirón de datos. La pausa la lee `diag.ts` del propio reproductor. La ventana tiene que estar a la vista: tapada, el sistema frena la medición («en marcha» deja de avanzar).
- [X] T006 👤 Hacer las cuatro pruebas de 30 minutos y los cambios de canal de [quickstart.md](./quickstart.md) §4.1 y rellenar allí las dos tablas. Los cambios de canal tienen que medirse ahora: sin ese dato, después no se puede comprobar FR-003. Compilar con `node tools/build.mjs --platform <webos|windows> --diag`; en Windows abrir con `npx electron windows/main.js`, y en la TV empaquetar con `npx ares-package dist-webos webos/service -o out` e instalar con `npm run install:webos`. Si en la TV marca tirones que no se ven, ampliar la ventana de tiempo en `src/app/player/diag.ts` y repetir. — **Hecho el 2026-12-16** por el usuario en los dos dispositivos, sin tirones. Arranque: en Windows, canales unos 3 s y película unos 5 s; en la TV, unos 3,5 s de media. Los cambios de canal se apuntaron como media, no uno a uno.
- [X] T007 Elegir con la tabla de tirones la fila de research D-03 que corresponde a cada dispositivo y anotar la causa y la corrección en [research.md](./research.md) (P-1 de D-16). Si los tirones vienen del proveedor o de la conexión, decírselo al usuario antes de seguir. — **Hecho**: sin tirones, no se aplica ninguna fila de D-03 (research D-16).

**🚦 PUERTA**: no se cambia nada de la reproducción hasta terminar T006, porque SC-001 compara con la versión de hoy. La fase 2 sí se puede hacer mientras tanto: no la altera.

---

## Fase 2: Base común (bloquea las historias 2 a 7)

**Objetivo**: piezas que usan varias historias. La historia 1 no depende de esta fase.

### Pruebas (escribirlas primero y comprobar que FALLAN)

- [X] T008 [P] Añadir a `tests/unit/i18n.test.ts` los casos de `clock(segundos)`: 0 → `00:00`, 754 → `12:34`, 4354 → `01:12:34`, y un valor negativo o que no es un número → `00:00`.
- [X] T009 [P] Ampliar `tests/unit/progress.test.ts` con [data-model.md](./data-model.md) §1:
  - Guardar el minuto con `tracks` guarda esos, aunque el registro tuviera otros. Sin `tracks`, conserva los del registro. Los registros antiguos, sin ese campo, siguen valiendo.
  - `markFinished` con siguiente: minuto 0 y **los mismos `tracks`**, con la misma regla. Sin siguiente: se elimina con su elección.
  - `setTracks` cambia solo `tracks` y, si no hay registro, no crea ninguno.
  - `getTitleProgress` encuentra el registro de la serie sea cual sea el episodio guardado.
  - `removeProgress` quita la película o la serie entera, deja el cambio pendiente de enviar (`data: null`) y no toca Favoritos.

### Implementación

- [X] T010 [P] Mover `clock` de `src/app/player/Controls.tsx` a `src/core/text.ts`, sin cambiar el formato. Dejar en verde T008.
- [X] T011 Añadir a `src/core/types.ts` los tipos `TrackChoice` y `TracksChoice` de [data-model.md](./data-model.md) §2 y, a `src/core/progress.ts`:
  - Campo `tracks?: TracksChoice` en `WatchProgress` (sin el campo: nunca se ha elegido nada). `markFinished` pasa al siguiente los `tracks` del que termina.
  - **Qué elección manda** en `saveProgress` y `markFinished`: la que llega en lo que se guarda (la que usa el reproductor). Si no llega ninguna, se conserva la del registro.
  - `getTitleProgress(profileId, titleKey)`, `setTracks(profileId, titleKey, tracks)` y `removeProgress(profileId, titleKey)`, donde `titleKey` es `movie:<id>` o `series:<id de la serie>`, la clave que ya usa el registro.

  Dejar en verde T009.
- [X] T012 [P] Hacer que `showDialog` y `confirm` devuelvan el identificador del cuadro en `src/app/components/Dialog.tsx` ([contrato](./contracts/reproductor.md) §6). `closeDialog(id)` desde fuera no llama a `onPress` ni a `onDismiss`. Los usos actuales no cambian.
- [X] T013 [P] Añadir a `src/core/i18n/es.json` y `src/core/i18n/en.json` los 9 textos de [contracts/reproductor.md](./contracts/reproductor.md) §7, tal cual. `tests/unit/i18n.test.ts` debe seguir en verde.

**Punto de control**: `npm test`, `npm run typecheck` y `npm run build` en verde. La app se comporta igual que antes.

---

## Fase 3: Historia 1 – Ver vídeo sin tirones (P1) 🎯 MVP

**Objetivo**: imagen y sonido fluidos en la TV y en Windows, en películas, episodios y canales.

**Prueba independiente**: repetir las cuatro pruebas de T006 con el mismo contenido y contar como máximo 1 tirón en cada una.

### Correcciones que se hacen en cualquier caso (research D-02)

- [X] T014 [P] [US1] En `windows/mpv.js`, reenviar `time-pos` solo cuando cambia el segundo (`Math.floor`). Olvidar el último segundo enviado al recibir `start-file`, para que el vídeo nuevo avise desde el principio. El resto de avisos no cambia.
- [X] T015 [P] [US1] Corregir `src/platform/windows/player.ts` ([contrato](./contracts/reproductor.md) §5):
  - **Carga**: `loadfile <url> replace -1 pause=no,aid=auto,sid=auto[,start=<seg>]`. Sustituye a la orden `pause` que se envía hoy antes de cargar. Corrige el capítulo siguiente que se queda en pausa y la pista que se arrastra de un vídeo a otro.
  - **Primer aviso de `playing`**: hoy llega al observar `pause`, antes de que haya vídeo. Emitirlo solo tras el primer `playback-restart` posterior al `file-loaded` de esa carga, e ignorar hasta entonces los `time-pos` que queden del vídeo anterior.
  - **Salto en pausa**: `playback-restart` no emite `playing` si el vídeo está en pausa. Hoy la pantalla cree que se ha reanudado.
  - **`stalled`**: pausar cancela la espera y en pausa no se arma. Al reanudar, si `paused-for-cache` sigue activo, se arma, porque mpv no repite el aviso.
- [X] T016 [P] [US1] En `src/platform/webos/player.ts`, no armar la espera de `stalled` si `video.paused`, y cancelarla con el evento `pause`.
- [X] T017 [US1] Preparar `startPlayback` en `src/app/screens/Player.tsx` (depende de T015):
  - **Marca "el vídeo ha empezado"**: se borra en `startPlayback` (junto con `position` y `duration`, que hoy conserva las del capítulo anterior) y se pone con el primer `playing`. Hasta entonces, `saveNow` no guarda nada, tampoco al cerrar la pantalla. Una reconexión no la borra.
  - **Segundo de inicio**: `startPlayback` pone `lastPos` en el segundo en que debe empezar el vídeo. Hoy vale 0 hasta que empieza: si la conexión falla durante la carga, la reconexión arranca desde el principio y a los 10 s se pierde el minuto guardado. Se comprueba en T028 ([quickstart.md](./quickstart.md) 5.9).

- [X] T064 [US1] Corregir que cambiar de pista o un corte largo pierdan la conexión (research D-17): `playing` al volver los datos en `src/platform/windows/player.ts` (pruebas en `tests/unit/windows-player.test.ts`) y reintentos cada 15 s en `src/app/screens/Player.tsx`. **Hecho el 2026-12-16**, antes de T006, a petición del usuario. Comprobado por el usuario en Windows: cambia el audio sin perder la conexión.

### Corrección según el diagnóstico (research D-03)

Se aplica **solo** la fila elegida en T007. Si una tarea no corresponde, se marca como hecha con la nota "no hace falta".

- [X] T018 [US1] En Windows, repetir primero la prueba con T014 a T017 hechas. Solo si sigue habiendo tirones, añadir a `windows/mpv.js` las opciones de la fila elegida, de una en una y en el orden de D-03 (`--cache-pause-wait=3` → `--cache-pause-initial=yes`, o `--profile=fast` → `--video-sync=display-resample` → revisar `--hwdec`). Las dos primeras alargan la espera por datos, y a los 5 s sale "Reconectando…" (`STALL_MS` en `src/platform/windows/player.ts`): comprobar que no sale sin un corte real, ni al empezar ni a mitad del vídeo. Si sale, bajar `--cache-pause-wait` a 2 o quitar la opción. Anotar las que queden en [contracts/reproductor.md](./contracts/reproductor.md) §5. — **No hace falta**: sin tirones en Windows.
- [X] T019 [US1] En la TV, aplicar la fila elegida: — **No hace falta**: sin tirones en la TV.
  - **Faltan datos, canales**: pedirlos en `ts`, **solo en la TV**. Se elige en `sourceUrl` de `src/app/screens/Player.tsx`, pasando `liveFormat: 'ts'` a `playUrl` si `platform.id` es `webos`. `playUrl` no cambia: la usa también Windows, donde `m3u8` dio más reserva.
  - **Faltan datos, películas y episodios**: en `src/platform/webos/player.ts`, pausar al quedarse sin datos y seguir al tener 3 s de reserva. Es una pausa interna, distinta de la del usuario:
    - No emite `paused`: la pantalla no la muestra como una pausa.
    - **No cancela la espera de `stalled`** (excepción a T016). Si a los 5 s no hay 3 s de reserva, sigue con lo que haya; si no hay nada, emite `stalled` y sale "Reconectando…", como hoy (FR-003).
    - Si el usuario pausa mientras dura, pasa a ser una pausa normal y se aplica T016.
  - **Imágenes perdidas**: quitar sombras y degradados de los controles en `src/styles/app.css`.
- [X] T020 [US1] Solo si T007 señala una tarea de la app: aplazarla mientras la pantalla sea el reproductor, también en pausa. Si es la actualización diaria del catálogo, no basta con mirarlo al lanzarla: `silentRefresh` (`src/main.tsx`) la lanza siempre al entrar en Inicio, y coincide con el vídeo si se abre antes de que termine. `downloadCatalog` (`src/core/catalog.ts`) recibe una espera opcional, que se cumple tras descargar las listas y antes de procesarlas, guardarlas y avisar; va antes de comprobar si la descarga sigue valiendo. `silentRefresh` le pasa una que termina al salir del reproductor, con `router.subscribe`, como ya hace `checkProfile` en `src/app/nav/account.ts`. La pantalla de carga no la usa. — **No hace falta**: T007 no señala ninguna tarea de la app.
- [X] T021 [US1] 👤 Repetir las pruebas y validar [quickstart.md](./quickstart.md) §4.2 en los dos dispositivos, con la versión de diagnóstico. Si una prueba pasa de 1 tirón, seguir 4.2.2; si el problema es de la app, volver a T018 o T019 con la siguiente corrección de la fila. Si se agotan las correcciones de la fila y no se ha demostrado que los tirones vengan del proveedor o de la conexión, anotar en [research.md](./research.md) (P-1 de D-16) cuántos quedan y qué se ha probado, y preguntar al usuario si se sigue investigando o se acepta. Si se acepta, SC-001 se anota en [plan.md](./plan.md) como no cumplido en ese dispositivo y se continúa con T022. — **Cerrada el 2026-12-16**: el usuario no ve tirones y da por buena la fluidez sin repetir los 30 minutos (no se ha aplicado ninguna corrección de D-03). No ha informado de las pruebas 4.2.4 a 4.2.6: se repiten en el recorrido final (T062).
- [X] T022 [US1] Eliminar el diagnóstico: `src/app/player/diag.ts`, la opción `--diag` de `tools/build.mjs` y `__DIAG__` en `src/globals.d.ts` y `src/app/screens/Player.tsx`. Comprobar que no queda ningún resto en `src/` ni en `tools/`, y que `npm test`, `npm run typecheck` y `npm run build` siguen en verde.

**Punto de control**: SC-001 cumplido, o demostrado que los tirones que quedan vienen del proveedor o de la conexión, o aceptados por el usuario y anotados en [plan.md](./plan.md).

---

## Fase 4: Historia 2 – Retomar un título desde su ficha (P1)

**Objetivo**: Seguir viendo abre la ficha, y al reproducir se elige entre retomar o empezar desde el principio.

**Prueba independiente**: dejar a medias una película y un capítulo, abrirlos desde Seguir viendo y reproducirlos con cada opción.

- [X] T023 [US2] Crear en `src/app/nav/open.ts` la función `askResume(positionSec, play)`, común a las dos fichas. Con menos de `MIN_POSITION_SEC` (10 s) llama a `play(0)` sin preguntar. Si no, abre el cuadro `detail.resumeAsk` con `{time}` en formato `clock` y los botones **Retomar** (seleccionado) y Desde el principio; Atrás cierra sin hacer nada. `play` se llama con el cuadro ya cerrado: así `router.push` guarda como foco el elemento de la ficha y no el botón del cuadro.
- [X] T024 [P] [US2] En `src/app/screens/Home.tsx`, abrir la ficha con `openItem` al elegir un título de Seguir viendo, tanto en la fila `continue` como en la entrada del menú lateral: `movie` con `itemId` o `series` con `seriesId`. Eliminar `resumeProgress`.
- [X] T025 [US2] En `src/app/screens/MovieDetail.tsx`, hacer que Reproducir use `askResume`, leyendo el minuto al pulsar (puede haber cambiado desde otro dispositivo). Continuar sigue retomando sin preguntar. Depende de T023.
- [X] T026 [US2] En `src/app/screens/SeriesDetail.tsx` (depende de T011 y T023):
  - OK en el episodio a medias usa `askResume`, leyendo el minuto al pulsar; los demás empiezan desde el principio sin preguntar.
  - El registro de la serie se obtiene con `getTitleProgress`.
  - **Mientras carga**: si la serie está en Seguir viendo, pedir el foco al montar con `spatial.requestFocus` en el primer botón de `detail-actions`, también al volver del reproductor. Al llegar los episodios, el efecto que ya existe lo pasa al capítulo guardado.
  - **Si no carga**, o no tiene temporadas ni episodios: pedir ese mismo foco, esté o no en Seguir viendo.
  - Cambiar `autofocus` no sirve en ninguno de los dos casos: `useZone` solo lo lee al montar, y al volver del reproductor manda el foco que guardó `router`.
  - Si el episodio guardado ya no existe, se abre por la primera temporada y algo queda seleccionado. Comprobarlo con el proveedor simulado ([quickstart.md](./quickstart.md) §3).
- [X] T027 [US2] En `src/app/screens/Player.tsx`, eliminar la petición en silencio de la ficha de la serie (`getSeriesDetail` al montar): servía para Seguir viendo y, tras T024, los episodios siempre llegan con su `detail`. Depende de T024.
- [X] T028 [US2] 👤 Validar [quickstart.md](./quickstart.md) §5 en la TV y en Windows. — Validado por el usuario en la TV (2026-12-16).

**Punto de control**: las dos historias P1 funcionan. Es la primera versión que merece la pena instalar.

---

## Fase 5: Historia 3 – Confirmar antes de salir del vídeo (P2)

**Objetivo**: al salir de una película o un episodio, el vídeo se pausa y la app pregunta, indicando el minuto.

**Prueba independiente**: salir de una película de todas las formas posibles, cancelar una vez y confirmar otra, y comprobar el minuto en la ficha.

- [X] T029 [US3] En `src/app/player/Controls.tsx`, cambiar el `router.back()` del botón "← Atrás" por una propiedad nueva `onExit`.
- [X] T030 [US3] Crear `requestExit()` en `src/app/screens/Player.tsx` según la tabla de [contracts/reproductor.md](./contracts/reproductor.md) §2, y usarla para las teclas `back` y `stop` y para `onExit`:
  - **Sin cuadro**: canal en directo, o vídeo que aún no ha empezado, aunque esté reconectando (marca de T017).
  - **Con cuadro** (ya empezado: en marcha, en pausa o reconectando): recordar si ya estaba en pausa, pausar y abrir `player.exitConfirm` con el minuto, que es la posición actual o, reconectando, el último minuto visto (`lastPos`). Botones **Parar** (seleccionado) y Cancelar.
  - **Parar**: guarda exactamente el minuto mostrado y vuelve. El guardado al cerrar la pantalla no debe sobrescribirlo.
  - **Cancelar o Atrás**: reanuda solo si no estaba ya en pausa.

  La cuenta atrás y la ventana de Audio y subtítulos no cambian: gestionan sus propias teclas. Depende de T012, T017 y T029.
- [X] T031 [US3] Coordinar el cuadro con la reconexión en `src/app/screens/Player.tsx`: los reintentos siguen con el cuadro abierto; si el vídeo vuelve, se pausa al momento y el cuadro sigue; si la reconexión falla (`fail`) o el proveedor rechaza la cuenta (`refuse`), se cierra con `closeDialog(id)` y sale el aviso de siempre. Cancelar durante la reconexión deja que siga.
- [X] T032 [US3] 👤 Validar [quickstart.md](./quickstart.md) §6 en los dos dispositivos y repetir 4.2.6: en la TV, 5 minutos con el cuadro abierto sin que salga "Reconectando…" ni se reanude solo. — Validado por el usuario en la TV (2026-12-16).

**Punto de control**: no se puede salir de una película o un capítulo sin querer.

---

## Fase 6: Historia 4 – Elegir audio y subtítulos con Aceptar, y que se recuerde (P2)

**Objetivo**: se aplica todo al pulsar Aceptar y la elección se mantiene al retomar y en toda la serie.

**Prueba independiente**: elegir audio y subtítulos en un capítulo, pulsar Aceptar, salir, retomar y pasar al siguiente, comprobando el idioma cada vez.

- [X] T033 [US4] 👤 Comprobar **P-2** (research D-16): que la TV cambia de audio y de subtítulos al empezar el vídeo, sin cortes. Añadir a `tools/spike/webos/spike.js` que en `loadedmetadata` active el segundo audio y los primeros subtítulos, y probarlo con una película que tenga varios. Comprobar también **P-5**: añadir un botón que pida `https://api.theintrodb.org/v4/media?tmdb_id=1396&season=1&episode=2&details=true` (Breaking Bad) con el `fetch` del servicio de la TV y escriba el código de respuesta o el error. Debe salir 200. La prueba se instala con el mismo identificador que la app y la sustituye: después hay que volver a instalar MyTv. Anotar el resultado en [research.md](./research.md) D-16. Si falla, en T038 se aplica al empezar la reproducción en lugar de al conocer las pistas. — Hecho el 2026-12-16; resultado en research D-16 y D-18.

### Pruebas (escribirlas primero y comprobar que FALLAN)

- [X] T034 [P] [US4] Añadir a `tests/unit/track-labels.test.ts` los casos de `languageCode`: `spa`, `es` y `es-ES` → `es`; `und`, texto vacío y `null` → `null`; un código que no está en la tabla se conserva en minúsculas. Crear `tests/unit/tracks.test.ts` con [data-model.md](./data-model.md):
  - §2, las 4 filas de "Al pulsar Aceptar". Incluir el ejemplo de research D-09: cambiar solo el audio no borra los subtítulos recordados que este capítulo no tiene.
  - §3, las 4 filas de la búsqueda. Incluir dos pistas del mismo idioma y pistas sin idioma. Sin elección o sin ninguna pista que corresponda → `undefined`; `'off'` → `null`.

### Implementación

- [X] T035 [US4] Separar en `src/core/i18n/index.ts` la función `languageCode(language): string | null` de `trackLabel`, que pasa a usarla. Las etiquetas no cambian.
- [X] T036 [US4] Crear `src/core/tracks.ts`, sin interfaz:
  - `describeTrack(tracks, id)` → `TrackChoice`. `lang`: "código unificado de 2 letras si se conoce ("es"); null si la pista no lo indica". `pos`: "desde 0: entre las de su idioma o, sin idioma, en la lista completa".
  - `findTrack(tracks, choice): string | null | undefined` (data-model §3). Tres resultados distintos: el identificador de la pista; `null`, quitar los subtítulos, igual que en `selectText`; `undefined`, se queda la de por defecto y no se toca nada.
  - `mergeChoice(...)` → el `TracksChoice` que se guarda al pulsar Aceptar (data-model §2). Una columna cuenta como cambiada si su marca es distinta de la que tenía al abrir la ventana.

  Dejar en verde T034. Depende de T011 y T035.
- [X] T037 [US4] Rehacer `src/app/player/TracksMenu.tsx` según [contracts/reproductor.md](./contracts/reproductor.md) §3, con sus estilos en `src/styles/app.css`:
  - Las marcas son propias de la ventana y marcar no cambia el vídeo. Si las pistas se actualizan con la ventana abierta, se conserva lo que el usuario haya marcado.
  - Tercera columna, a la derecha, con **Aceptar** (`common.accept`). ← y → recorren Audio, Subtítulos y Aceptar, saltando las columnas vacías. Al entrar en una columna se llega a su opción marcada; hoy se entra por la primera fila, y eso suma pulsaciones.
  - Al abrir se selecciona el audio marcado; sin audios, los subtítulos marcados; sin nada que elegir, Aceptar.
  - Aceptar entrega las dos marcas a la vez y cierra; Atrás cierra sin aplicar nada.
- [X] T038 [US4] Aplicar y recordar la elección en `src/app/screens/Player.tsx` (depende de T036 y T037):
  - **Elección en uso**: al abrir, la de `getTitleProgress`. Va en todo lo que se guarda, el minuto y el capítulo siguiente, y manda sobre la del registro (T011). Si no hay ninguna, se guarda sin `tracks`.
  - **Al cargar** (primer vídeo, capítulo siguiente y reconexión), con el aviso `tracks`: seleccionar las que correspondan con `findTrack`. Cada pista se pide una sola vez por carga. Como en la TV pueden llegar de una en una, se vuelve a buscar en cada aviso. Con `undefined` no se pide nada; con `null`, `selectText(null)`.
  - **Al pulsar Aceptar**: aplicar las dos, actualizar la elección en uso y llamar a `setTracks`, que no hace nada si el título aún no está en Seguir viendo: se guardará con el primer minuto.
  - **Canales en directo**: se aplica igual, vale también tras reconectar y se olvida al cambiar de canal. No se guarda.
  - **Al cerrar la ventana**: volver a llamar a `showControls` o `showBanner`. Hoy, si la ventana está abierta más de 5 s, los controles ya no se ocultan solos.
- [X] T039 [US4] 👤 Validar [quickstart.md](./quickstart.md) §7 en los dos dispositivos, contando las pulsaciones (SC-006). — Validado por el usuario en la TV (2026-12-16).

**Punto de control**: la elección se hace una vez por serie.

---

## Fase 7: Historia 5 – Quitar un título de Seguir viendo (P2)

**Objetivo**: botón "Dejar de ver" en la ficha, con confirmación.

**Prueba independiente**: dejar a medias una película y una serie, quitarlas desde su ficha y comprobar que ya no están en Seguir viendo en ninguno de los dos dispositivos.

- [X] T040 [US5] Añadir a `src/app/nav/open.ts` `askStopWatching(profileId, titleKey, title, onDone)`, común a las dos fichas: usa `confirm` de `src/app/components/Dialog.tsx` con `detail.stopConfirm` (`{titulo}`) y `detail.stopWatching`, con Cancelar seleccionado. Al confirmar llama a `removeProgress` y, con el cuadro ya cerrado, a `onDone`.
- [X] T041 [P] [US5] En `src/app/screens/MovieDetail.tsx`, mostrar "Dejar de ver" al final de los botones solo si la película está en Seguir viendo. Orden: Continuar · Reproducir · Favoritos · Dejar de ver. Al confirmar, repintar y pasar el foco a Reproducir con `spatial.focusZone`. Depende de T040.
- [X] T042 [P] [US5] En `src/app/screens/SeriesDetail.tsx`, mostrarlo detrás de Favoritos si la serie está en Seguir viendo, aunque el minuto sea 0. Al confirmar, desaparecen el botón y la marca "Pendiente", se mantiene la temporada y el foco pasa a Favoritos. Depende de T040.
- [X] T043 [US5] 👤 Validar [quickstart.md](./quickstart.md) §8, con los dos dispositivos. — Validado por el usuario (2026-12-16).

**Punto de control**: Seguir viendo se puede limpiar sin terminar los títulos.

---

## Fase 8: Historia 6 – Pasar al siguiente capítulo en los créditos (P2)

**Objetivo**: botón "Ver siguiente capítulo" antes del final de cada capítulo que tenga otro después.

**Prueba independiente**: ver el final de un capítulo con siguiente, pulsar el botón y comprobar que empieza el siguiente.

**Estado intermedio**: en esta fase el botón sale siempre a falta de 60 segundos. El momento exacto de los créditos llega con los datos de la historia 7 (T055).

### Pruebas (escribirlas primero y comprobar que FALLAN)

- [X] T044 [P] [US6] Crear `tests/unit/moments.test.ts` con los casos sin datos de [contracts/momentos.md](./contracts/momentos.md) §6: **M-07** (solo `nextFromSec`) y **M-08**. Además: sin episodio siguiente → `null`; vídeo de menos de 60 s → 0; y `buttonAt` antes, justo en el momento y después.

### Implementación

- [X] T045 [US6] Crear `src/core/moments.ts` con los tipos `RawMoments` y `Moments` y las funciones `resolveMoments(raw, durationSec, hasNext)` y `buttonAt(moments, positionSec, introSkipped)` del [contrato](./contracts/momentos.md) §5. De momento, solo la regla 4 de [data-model.md](./data-model.md) §4 sin datos (duración − 60, nunca menos de 0) y el botón `next`. Dejar en verde T044.
- [X] T046 [P] [US6] Dividir `src/app/player/Controls.tsx` en dos componentes, el bloque de arriba y el de abajo, para que el botón nuevo quede entre ellos en la página: el orden de las flechas sale de ahí (research D-14). En `src/styles/app.css`, colocar cada bloque en su borde y añadir el estilo del botón: abajo a la derecha, a 260 px del borde inferior y por encima del vídeo.
- [X] T047 [US6] En `src/app/screens/Player.tsx`, pintar el botón con `Buttons` entre los dos bloques y aplicar [contracts/reproductor.md](./contracts/reproductor.md) §4 (depende de T045 y T046):
  - **Cuándo**: lo que diga `buttonAt`, solo con el vídeo empezado y en marcha o en pausa, y sin la ventana de Audio y subtítulos. Duración: la del reproductor o, si no la da, la del proveedor.
  - **Controles ocultos**: el botón tiene el foco y OK lo pulsa, sin pausar ni mostrar los controles. Las demás teclas, como hoy.
  - **Controles a la vista**: la selección no se mueve al aparecer el botón; al ocultarse los controles, pasa al botón.
  - **Si el botón desaparece estando seleccionado** y los controles siguen a la vista, pedir el foco en ⏯ (`player-bottom`, columna 1).
- [X] T048 [US6] En `src/app/screens/Player.tsx`, dar por visto y pasar de capítulo según [data-model.md](./data-model.md) §5:
  - En `saveNow`, si la posición es igual o mayor que `nextFromSec`, llamar a `markFinished` con el siguiente, en cada guardado. Retroceder vuelve a guardar el capítulo actual sin código extra.
  - Además del guardado cada 10 s, llamar a `saveNow` en cuanto la posición pasa `nextFromSec`, hacia delante o hacia atrás. Así el capítulo se da por visto al aparecer el botón, aunque se apague la TV o se cierre la app justo después (FR-020a).
  - Al salir con el cuadro de la historia 3 decide el minuto mostrado.
  - Terminar el vídeo o pulsar el botón usa siempre `markFinished`, también si no se conoce la duración: hoy, en ese caso, solo se guardaría el minuto.
  - Al pulsar el botón, después empieza el siguiente desde el principio, sin cuadro ni cuenta atrás.
- [X] T049 [US6] 👤 Validar [quickstart.md](./quickstart.md) 9.1 a 9.7, 9.11, 9.12 y 9.14 en los dos dispositivos, con el botón siempre a falta de 60 segundos. Incluye **P-4**: si tapa los subtítulos, subirlo en `src/styles/app.css`. — Validado por el usuario (2026-12-16); con 60 s fijos sale después de empezar el final en Naruto, lo que cubre la historia 7.

**Punto de control**: se puede ver una serie seguida sin esperar al final de cada capítulo.

---

## Fase 9: Historia 7 – Saltar la introducción (P3)

**Objetivo**: botón "Saltar introducción" y momento exacto de los créditos, con los datos de TheIntroDB.

**Prueba independiente**: reproducir un capítulo con introducción conocida y saltarla; reproducir otro sin datos y comprobar que no sale nada.

- [X] T050 [US7] 👤 Leer en un navegador las condiciones de uso de <https://theintrodb.org> y anotar el resultado en [research.md](./research.md) D-04. Va la primera para no construir la historia si no permiten este uso. En ese caso se consulta al usuario, y la historia 6 se queda con los 60 segundos. — No revisadas: la web llega vacía sin navegador y el usuario decide seguir (2026-12-16); la descripción de la API permite consultarla sin clave.

### Pruebas (escribirlas primero y comprobar que FALLAN)

- [X] T051 [P] [US7] Añadir a `tests/unit/xtream-mapping.test.ts` el campo `tmdbId`: número o texto numérico → texto; ausente si falta, es 0 o no es un número; nunca en películas ni canales.
- [X] T052 [P] [US7] Completar `tests/unit/moments.test.ts` con **M-01** a **M-06** y **M-09** a **M-13** de [contracts/momentos.md](./contracts/momentos.md) §6. Además: dentro de la introducción y pasado `nextFromSec` gana `next`; 429, 5xx y texto que no es JSON dan `null` y no se recuerdan; un 404 sí; las respuestas con campos que faltan, son 0 o no son números.

### Implementación

- [X] T053 [P] [US7] Añadir `tmdbId?: string` a `CatalogItem` en `src/core/types.ts` y leerlo en `mapSeries` de `src/core/xtream.ts` ("solo series; de `tmdb_id` en get_series. Ausente si falta, es 0 o no es un número"). Dejar en verde T051.
- [X] T054 [P] [US7] Inyectar `__INTRO_URL__` en `tools/build.mjs`: `https://api.theintrodb.org/v4`, o `MYTV_INTRO_URL` si existe en la ventana de PowerShell. Al compilar con `--platform` y sin `--watch`, detenerse si esa variable no empieza por `https://`, como ya se hace con `MYTV_ACCOUNT_URL`: así no se empaqueta por descuido la dirección local. Declararla en `src/globals.d.ts` y definirla en `vitest.config.ts`.
- [X] T055 [US7] Completar `src/core/moments.ts` (depende de T053 y T054):
  - `getRawMoments(platform, tmdbId, season, episode)` según [contracts/momentos.md](./contracts/momentos.md) §1 a §3: los cuatro parámetros y nada más, de milisegundos a segundos, sin fallar nunca. Recuerda en memoria las respuestas y los 404, y comparte la consulta si se pide dos veces a la vez.
  - Las reglas 1 a 4 de [data-model.md](./data-model.md) §4 en `resolveMoments` y el botón `intro` en `buttonAt`.

  Dejar en verde T052.
- [X] T056 [P] [US7] Añadir a `tools/mock-xtream.mjs` la ruta `/v4/media`, que responde como TheIntroDB, y la opción `--duration` (duración real del vídeo, en segundos), descrita en su cabecera. En `tools/mock-data/catalog.json`, `tmdb_id` en las series, unas como número y otras como texto. Casos de [quickstart.md](./quickstart.md) §3: Agentes Especiales, introducción y créditos que encajan con `--duration`; La Comisaría, sin `tmdb_id`; Misterios de Medianoche, 404; La Casa del Faro, referencia con más de 60 s de diferencia; Galaxia Lejana, no responde nunca.
- [X] T057 [US7] Usar los datos en `src/app/screens/Player.tsx` (depende de T055):
  - Al empezar a cargar cada episodio, también el último, pedir los momentos con el `tmdbId` de la serie (`getItem('series', …)`), sin esperar la respuesta. Ignorarla si ya se está viendo otro episodio. Nunca en películas ni canales.
  - Mostrar "Saltar introducción" con el mismo botón de T047. Al pulsarlo, ir al final de la introducción.
  - Recordar que se acaba de saltar hasta que la posición salga del tramo, porque la TV puede caer un poco antes del punto pedido. Se olvida al cambiar de episodio.
- [X] T058 [US7] 👤 Pulsar Ajustes → Actualizar contenido en cada dispositivo y validar [quickstart.md](./quickstart.md) §9 completo. Incluye **P-3**: anotar en [research.md](./research.md) D-16 a cuánto queda cada salto del final real. Si no se cumple SC-009, proponer al usuario enviar también la duración (research D-06), que obliga a cambiar FR-024. — Validado por el usuario (2026-12-16), sin medidas concretas de los saltos.

**Punto de control**: las siete historias funcionan.

---

## Fase 10: Cierre

- [X] T059 [P] Actualizar `docs/instalacion-windows.md` y `docs/en/windows-installation.md` (Esc dentro de un vídeo pregunta antes de salir), y esos dos y `docs/instalacion-lg-webos.md`: al pasar a esta versión (en las guías, "la que pregunta antes de salir de un vídeo", porque el número se decide al publicar) hay que actualizar los dos dispositivos, porque uno con la versión anterior borra la elección de audio y subtítulos (research D-08), y pulsar Ajustes → Actualizar contenido para tener antes "Saltar introducción" (D-05).
- [X] T060 [P] Revisar FR-024 en `src/`: solo `src/core/moments.ts` usa `__INTRO_URL__`, y la dirección lleva únicamente `tmdb_id`, `season`, `episode` y `details`. Comprobar que nada nuevo escribe direcciones de reproducción en `console` ni en el registro de errores.
- [X] T061 Buscar en `src/`, `tests/` y `tools/` restos de lo eliminado (`resumeProgress`, `__DIAG__`, `diag`, importaciones sin usar) y quitarlos. Con `MYTV_INTRO_URL` sin definir, ejecutar `npm test`, `npm run typecheck`, `npm run build`, `npm run package:windows` y `npm run package:webos`.
- [X] T062 👤 Recorrido completo de [quickstart.md](./quickstart.md) §4 a §10 con la versión empaquetada en los dos dispositivos, marcando los 11 criterios de éxito. Incluye todo con el mando (10.1) y en inglés (10.2). Comprobar también que siguen igual los canales en directo, Favoritos, la búsqueda y el menú lateral. — Validado por el usuario (2026-12-16).
- [X] T063 Revisar el resultado contra los cinco principios de `.specify/memory/constitution.md`, completar [quickstart.md](./quickstart.md) §11 y anotar en [plan.md](./plan.md) cualquier desviación.

---

## Dependencias y orden

### Entre fases

```text
Fase 1 (diagnóstico) ─► 🚦 puerta ─► US1 ─┐
        └──────► Fase 2 (base) ───────────┴─► US2 ─► US3 ─► US4 ─► US5 ─► US6 ─► US7 ─► Cierre
```

| Historia | Depende de | Por qué |
|---|---|---|
| US1 | Diagnóstico (T007) | La corrección depende de la causa |
| US2 | Base y US1 | Usa el minuto y el registro del título. Si la red falla al empezar, conservar el minuto depende de T017 (prueba 5.9) |
| US3 | Base y US1 | Usa la marca "el vídeo ha empezado" (T017), y la pausa no debe provocar "Reconectando…" (T015, T016) |
| US4 | Base y US1 | Cada vídeo debe empezar con sus pistas por defecto (T015) |
| US5 | Base | Solo toca las fichas. Se puede hacer antes que US3 o US4 |
| US6 | Base y US1 | Necesita T015 y T017. El caso 6 de la historia (salir con el botón en pantalla) usa además el cuadro de US3 |
| US7 | US6 | Comparte el botón y `src/core/moments.ts` |

**Diferencia con el plan**: el plan pone la corrección de US1 antes que la base. Aquí la base va en la fase 2 para poder adelantarla durante las pruebas de T006. No dependen una de otra, así que se pueden hacer en cualquier orden.

### Dentro de cada historia

1. Comprobación previa con los aparatos, si la hay (T033, T050).
2. Pruebas automáticas, comprobando que fallan.
3. Lógica en `src/core/` y, después, pantallas.
4. Validación con los aparatos (👤) antes de pasar a la siguiente.

### Ficheros que tocan varias tareas (no hacerlas a la vez)

- `src/app/screens/Player.tsx`: T004, T017, T019, T022, T027, T030, T031, T038, T047, T048, T057. Es el motivo principal para hacer las historias en orden.
- `src/app/player/Controls.tsx`: T010, T029, T046.
- `src/app/nav/open.ts`: T023, T040.
- `src/app/screens/MovieDetail.tsx`: T025, T041. `src/app/screens/SeriesDetail.tsx`: T026, T042.
- `src/core/types.ts`: T011, T053.
- `src/platform/webos/player.ts`: T016, T019. `windows/mpv.js`: T014, T018.
- `src/core/moments.ts` y `tests/unit/moments.test.ts`: T044, T045, T052, T055.
- `src/styles/app.css`: T019, T037, T046, T049.
- `tools/build.mjs` y `src/globals.d.ts`: T002, T022, T054.

## Ejemplos de trabajo en paralelo

```text
Fase 1: T002 + T003
Base:   T008 + T009 (pruebas)  ·  T010 + T012 + T013, a la vez que T011
US1:    T014 + T015 + T016
US2:    T024 a la vez que T023; después, T025 y T026
US3:    nada: T029, T030 y T031 van seguidas
US4:    T034 a la vez que la prueba en la TV (T033)
US5:    T041 + T042, después de T040
US6:    T044 a la vez que T046
US7:    T051 + T052 (pruebas)  ·  T053 + T054 + T056
Cierre: T059 + T060
```

## Estrategia de implementación

### Primera versión útil (MVP)

- **Mínimo que se puede probar**: fases 1 y 3 (US1). Todo lo que se ve en la app mejora.
- **Mínimo que conviene instalar**: hasta la fase 4 (US1 + US2), las dos historias P1.

### Entrega por pasos

1. Fase 1, con la puerta superada, y la base mientras se hacen las pruebas de 30 minutos.
2. US1 → validar, y quitar el diagnóstico.
3. US2 → validar. **Primera versión para usar en casa.**
4. US3, US4, US5 y US6, validando cada una antes de seguir.
5. US7 → validar.
6. Cierre.

**Publicar queda fuera de estas tareas.** Se hace cuando lo decida el usuario, con [docs/publicar-version.md](../../docs/publicar-version.md), que también sube el número de versión. Conviene instalar antes la versión nueva en la TV: Windows se actualiza solo y, con la TV atrasada, se pierde la elección de audio y subtítulos (research D-08).

## Notas

- Guardar un commit al terminar cada tarea o grupo lógico.
- La versión de diagnóstico no se publica nunca (T022 la elimina).
- Si durante el trabajo surge algo que no está en la spec, se anota y no se construye (Principio III).
- T015, T017, T026, T038 y T048 corrigen además fallos que ya tiene la app y que aparecieron al revisar el código para esta lista. Sin corregirlos, las historias 3, 4 y 6 no cumplirían la spec.
