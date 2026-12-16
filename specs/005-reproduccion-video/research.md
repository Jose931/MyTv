# Investigación: mejoras en la reproducción y en Seguir viendo

**Feature**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md) · **Fecha**: 2026-12-16

Decisiones técnicas de la Fase 0. Cada una indica qué se elige, por qué y qué se descartó.

Parte del estado actual del proyecto:

- La pantalla del reproductor es la misma en los dos dispositivos ([Player.tsx](../../src/app/screens/Player.tsx)). Por debajo, la TV usa el `<video>` del sistema ([webos/player.ts](../../src/platform/webos/player.ts)) y Windows usa mpv ([windows/player.ts](../../src/platform/windows/player.ts)).
- Seguir viendo guarda un registro por película y por serie, sincronizado entre dispositivos ([progress.ts](../../src/core/progress.ts), spec 004).

No queda ningún punto marcado como "NEEDS CLARIFICATION". La causa de los tirones solo se puede confirmar con los dos aparatos delante: es la primera tarea de la implementación ([D-01](#d-01--cómo-se-averigua-la-causa-de-los-tirones)), y cada resultado posible ya tiene su corrección decidida ([D-03](#d-03--qué-se-corrige-según-la-causa)).

---

## Lo que se ha medido para este plan (2026-12-16)

Con la cuenta de pruebas de `.env.local`, en modo lectura y desde el ordenador de desarrollo.

### Series que se pueden identificar

| Dato | Resultado |
|---|---|
| Series del proveedor | 8 956 |
| Con identificador de TMDB (`tmdb_id`) en la lista de series | 8 717 (97 %) |
| Ese identificador en la ficha de la serie (`get_series_info`) | No viene: hay que tomarlo de la lista |

### Cobertura de TheIntroDB (temporada 1, capítulo 2 de cada serie)

| Muestra | Con introducción | Con créditos | Sin datos |
|---|---|---|---|
| 35 series conocidas | 21 (60 %) | 29 (83 %) | 6 |
| 60 series al azar del proveedor | 13 (22 %) | 20 (33 %) | 33 |

- Las 6 conocidas sin datos son casi todas españolas: Aquí no hay quien viva, La que se avecina, El internado, Vis a vis y Merlí.
- La mitad de las respuestas llegó en 0,1 s o menos. La más lenta tardó 2,4 s.

**Conclusión**: la historia 7 es viable y se construye. Como avisaba la spec, en muchas series no saldrá el botón.

### Esperas por falta de datos

Mismo mpv y mismas opciones que la app, sin ventana ni sonido:

| Contenido | Duración | Esperas | Reserva de vídeo descargado (mínima / mediana) |
|---|---|---|---|
| Canal 4K a 50 imágenes por segundo, formato `m3u8` (el que usa la app) | 150 s | 0 | 8,6 s / 22 s |
| El mismo canal, formato `ts` | 150 s | 0 | 2 s / 15 s |
| Película 1080p | 90 s | 0 | 3,9 s / 324 s |

Es una muestra corta y en un solo momento del día, así que no descarta nada por sí sola. Sí orienta: en Windows, una película acumula minutos de reserva enseguida. Si aun así da tirones, lo más probable es que el problema esté en **cómo se dibuja**, no en la conexión.

### Comportamiento de mpv (pruebas locales, sin red)

| Prueba | Resultado |
|---|---|
| Avisos de posición a la interfaz | 25 por segundo en un vídeo de 25 imágenes, 50 en uno de 50. El [contrato](../001-mytv-iptv-player/contracts/platform-adapter.md) dice uno por segundo |
| Pista de audio elegida a mano | **Se arrastra al vídeo siguiente**, aunque allí sea otro idioma |
| Cargar un vídeo después de que otro llegue al final | **Se queda en pausa en el segundo 0**, con la misma secuencia de órdenes que usa hoy la app |

---

## D-01 · Cómo se averigua la causa de los tirones

- **Decisión**: una compilación de diagnóstico (`node tools/build.mjs --platform webos|windows --diag`) que, durante la reproducción, muestra en una esquina los tirones contados y su tipo. Se usa a la vez que la prueba inicial del SC-001 (30 minutos de película y 30 de canal en cada dispositivo), antes de cambiar nada.
- **Qué cuenta como tirón**: durante la reproducción, el vídeo avanza menos de la mitad de lo que avanza el reloj a lo largo de 250 ms o más.
- **Qué apunta en cada uno**:

  | Dato | TV | Windows |
  |---|---|---|
  | Faltaban datos | evento `waiting` y reserva (`buffered`) | `paused-for-cache` y `demuxer-cache-duration` |
  | Imágenes perdidas | `getVideoPlaybackQuality()` | `frame-drop-count`, `decoder-frame-drop-count`, `mistimed-frame-count` |
  | Tarea de la app en los 2 s anteriores | guardar, sincronizar, actualizar el catálogo, mostrar u ocultar controles | igual |
  | Descodificación | — | `hwdec-current` |

- **Motivo**: los tirones no tienen un patrón claro. Sin separar "no llegan datos" de "no se dibuja a tiempo" se corregiría a ciegas.
- **Es temporal**: el módulo (`src/app/player/diag.ts`) y la opción `--diag` se eliminan al cerrar la historia 1. Nunca van en una versión publicada (Principio III).
- **Ojo**: la cuenta solo admite **una conexión a la vez**. Durante las pruebas no se puede ver nada en el otro dispositivo.
- **Alternativas descartadas**: un registro en la consola (en la TV obliga a conectar herramientas de desarrollo); aplicar todas las correcciones a la vez (no se sabría cuál sirve y alguna puede empeorar el arranque).

## D-02 · Correcciones que se hacen en cualquier caso

Son fallos comprobados en el código o en las pruebas, sea cual sea la causa principal:

| # | Problema | Corrección |
|---|---|---|
| 1 | En Windows, mpv avisa de la posición en cada imagen. Cada aviso cruza tres procesos y repinta la pantalla del reproductor | [windows/mpv.js](../../windows/mpv.js) solo reenvía `time-pos` cuando cambia el segundo. Un salto también cambia el segundo, así que se ve al momento |
| 2 | En la TV, el sistema puede avisar de "sin datos" con el vídeo **en pausa**. A los 5 s, la app entra en "Reconectando…" y el vídeo se reanuda solo | En pausa no se arma esa espera, y pausar la cancela. Hace falta para el cuadro de salir (D-12). Se aplica igual en Windows |
| 3 | En Windows, el capítulo siguiente se carga en pausa tras la cuenta atrás | `loadfile` lleva `pause=no` como opción del propio vídeo. Probado en local |
| 4 | Entre pedir un vídeo y que empiece, la posición puede ser aún la del anterior | Hasta el primer aviso de "reproduciendo" no se guarda el minuto ni se muestran botones |

El punto 1 cumple FR-002 por sí mismo. Puede que además sea la causa en Windows, pero no está demostrado.

## D-03 · Qué se corrige según la causa

Se aplica **solo** la fila que confirme D-01. Después se repite la medición.

| Lo que muestra el diagnóstico | Corrección en Windows | Corrección en la TV |
|---|---|---|
| **Faltan datos**: la reserva llega a 0 | `--cache-pause-wait=3`: si se queda sin datos, espera a tener 3 s en vez de 1 y evita tirones encadenados. Si no basta, `--cache-pause-initial=yes`, con un arranque como máximo 2 s más lento (FR-003) | Probar el canal en `ts` en lugar de `m3u8`. En películas, pausar al quedarse sin datos y seguir al tener 3 s |
| **Se pierden imágenes** con reserva de sobra | Por orden: solo el punto 1 de D-02; `--profile=fast`; `--video-sync=display-resample`; revisar `--hwdec` si descodifica por software | Reducir lo que la app pinta sobre el vídeo (sombras y degradados de los controles) |
| **Coincide con una tarea de la app** | Aplazarla o repartirla. La actualización diaria del catálogo, que es la más pesada, se lanza al entrar en Inicio y coincide si se abre un vídeo antes de que termine: lo descargado no se procesa ni se guarda hasta salir del reproductor | Igual |
| **El vídeo se corta siempre en el mismo punto**, también en otro reproductor | No es de la app (SC-001). Se anota y no se toca | Igual |

- **En la TV hay menos margen**: LG no documenta [ninguna opción para ampliar la reserva](https://webostv.developer.lge.com/develop/guides/mediaoption-parameter) del reproductor del sistema.
- **Los valores por defecto** de mpv (espera de 1 s, sin espera inicial, hasta 150 MB de reserva) se han leído del propio `mpv.exe` incluido.
- **Se mantiene `m3u8`** para los canales mientras el diagnóstico no diga lo contrario: en la medición tuvo más reserva que `ts`.

## D-04 · De dónde salen la introducción y los créditos: TheIntroDB

- **Decisión**: una consulta por capítulo a [TheIntroDB](https://theintrodb.org) al empezar a reproducirlo, sin clave y en segundo plano. Detalle en [contracts/momentos.md](./contracts/momentos.md).
- **Motivo**: es gratuita, no pide registro para leer y cubre buena parte de las series conocidas.
- **Límites** ([descripción de la API](https://theintrodb.org/openapi.yaml)): 30 consultas cada 10 s y 5 000 al día por conexión a internet. Un capítulo es una consulta.
- **Se pide con `platform.getText`**, que ya existe en los dos dispositivos. No hay que tocar el servicio de la TV ni Electron.
- **Se recuerda en memoria** hasta cerrar la app. No se guarda en el dispositivo: la respuesta es rápida y los datos mejoran con el tiempo.
- **Privacidad (FR-024)**: solo viajan el identificador de la serie, la temporada y el número. Como en cualquier página web, TheIntroDB ve la dirección IP de casa.
- **Pendiente de confirmar**: no se han encontrado sus condiciones de uso. Su web no las muestra sin abrirla en un navegador. Se leen antes de construir la historia 7 (T050).
- **Alternativas descartadas**: detectar la introducción analizando el audio (mucho cálculo y hay que descargar varios capítulos enteros); pasar las consultas por el servicio de cuentas (más código y gasto de su cupo, sin ventaja).

**Margen sin datos (2026-12-16)**: en Naruto el final empieza antes de los 60 s y TheIntroDB no lo tiene bien marcado (T1, capítulos 1 a 3). El usuario decide dejar los 60 segundos.

## D-05 · Cómo se identifica la serie: solo con el identificador del proveedor

- **Decisión**: se usa el `tmdb_id` de la lista de series. Si una serie no lo trae, se actúa como si no hubiera datos.
- **Motivo**: TheIntroDB **no permite buscar por nombre**. Identificar la serie por su nombre exigiría una segunda base de datos solo para traducir nombres a identificadores, y como mucho ayudaría al 3 % de las series. No compensa (Principio I). La spec lo admitía al principio; FR-023a ya recoge esta decisión.
- **Consecuencia**: no hay que comparar nombres ni quitar añadidos como "1080p" o "Latino".
- **Si se cambia a un proveedor que no dé `tmdb_id`**: no saldrá "Saltar introducción", y "Ver siguiente capítulo" saldrá a falta de 60 segundos. Entonces tendría sentido añadir la búsqueda por nombre.
- **El catálogo ya descargado no tiene el dato**: se añade en la siguiente actualización, que es automática cada 24 horas o manual en Ajustes → Actualizar contenido.

## D-06 · Cuándo se descartan los datos

- **Decisión**: se pide `details=true`, que añade la duración del vídeo con el que se tomaron los datos. Se aplican estas reglas, en orden:

  1. Si esa duración y la del vídeo se diferencian en **más de 60 segundos**, se descarta todo.
  2. La introducción vale si empieza en la primera mitad, termina después de empezar y no pasa del final. Si hay varias, la primera que valga. Un inicio vacío significa "desde el principio".
  3. Los créditos valen si empiezan en la segunda mitad y antes del final. Si hay varios, los primeros que valgan.

- **Motivo, con casos reales**:
  - **La casa de papel**: el capítulo del proveedor dura 70 minutos y el de la base de datos, 42. Sin la regla 1, "Ver siguiente capítulo" saldría a mitad del capítulo.
  - **Vikingos** y **Stranger Things** tienen un segmento de créditos mal puesto al principio. La regla 3 lo ignora y se queda con el bueno.
  - En las otras 7 series conocidas en las que se pudieron comparar las dos duraciones, la diferencia fue de entre 13 y 38 s.
- **La duración que se compara es la del vídeo que se está viendo**: la del proveedor falta en muchos capítulos o está redondeada. No se envía a TheIntroDB, porque FR-024 no la incluye entre lo que se puede enviar.
- **Sin duración conocida** no se puede comparar: se aplican solo las reglas que no la necesitan.
- **Alternativa descartada por ahora**: enviar la duración para que la base de datos elija la versión correcta. Daría datos en casos como La casa de papel, pero obliga a cambiar FR-024. Se puede proponer si el SC-009 no se cumple.

## D-07 · Cuándo salen los botones y cuándo se da por visto

- **Decisión**: una función sin interfaz decide el botón a partir de la posición, la duración, los momentos y si hay capítulo siguiente ([data-model.md](./data-model.md) §4). La pantalla solo lo pinta.
- **El momento de "siguiente"** es el inicio de los créditos o, si no se conoce, la duración menos 60 s. A partir de ahí:
  - Se muestra el botón.
  - Cada vez que la app guarda, da el capítulo por visto y deja el siguiente sin empezar. Además de cada 10 s, guarda en cuanto el botón aparece o desaparece. Así también se cumple al apagar la TV o cerrar la app, cuando no hay tiempo de hacer nada.
- **Si se retrocede**, el siguiente guardado vuelve a apuntar el capítulo actual con su minuto. Funciona sin código extra porque cada serie tiene un solo registro.
- **Al saltar la introducción**, la TV puede caer un poco antes del punto pedido, todavía dentro de ella. El botón no reaparece hasta que el vídeo haya salido del tramo.
- **Si coinciden los dos botones** (capítulos muy cortos), gana "Ver siguiente capítulo".

## D-08 · Dónde se recuerda la elección de audio y subtítulos

- **Decisión**: dentro del propio registro de Seguir viendo, en un campo nuevo `tracks`.
- **Motivo**: cumple FR-013 y FR-015 sin código aparte. Pertenece al perfil, se sincroniza, vale para toda la serie y se borra con el registro.
- **El servicio de cuentas no cambia**: guarda el contenido de cada registro tal cual, sin mirarlo. No hay que publicarlo de nuevo.
- **Al pasar de capítulo**, el registro del siguiente hereda `tracks`.
- **Al pulsar Aceptar** se guarda al momento si el título ya está en Seguir viendo. Si aún no está (menos de 10 segundos vistos), se guarda con el primer minuto.
- **Límite conocido**: si un dispositivo sigue con la versión anterior de la app y ve ese título, guarda el registro sin la elección y se pierde. Se evita actualizando los dos.
- **Alternativa descartada**: una lista nueva en el servicio. Obliga a cambiar la base de datos y a borrar en dos sitios.

## D-09 · Cómo se reconoce la pista elegida en otro vídeo

- **Decisión**: se guardan el idioma y la posición, con las reglas de la spec ([data-model.md](./data-model.md) §3).
- **El idioma se unifica** (`spa`, `es` y `es-ES` son el mismo) con la tabla que ya se usa para los nombres. Así, lo elegido en Windows vale en la TV.
- **Una columna que el usuario no ha tocado conserva lo recordado**. Ejemplo: en la serie se eligieron subtítulos en español, este capítulo no los tiene, y el usuario abre la ventana solo para cambiar el audio. Aceptar no borra "español" (FR-014).

## D-10 · Cómo se aplica la elección al empezar

- **Decisión**: al conocerse las pistas del vídeo, la app selecciona las que correspondan. Cada pista se pide una sola vez por carga, para no repetir la orden si la TV no la acepta.
- **Windows**: cada `loadfile` lleva `aid=auto,sid=auto`. Corrige que la pista del capítulo anterior se arrastre al siguiente.
- **Tras una reconexión** se vuelve a aplicar. Hoy se pierde.
- **Canales en directo**: la elección vale mientras se ve ese canal, también tras reconectar. Al cambiar de canal se olvida (FR-015).

## D-11 · Ventana de Audio y subtítulos

- **Decisión**: se mantienen las dos columnas y se añade **Aceptar como tercera columna, a la derecha**.
- **Motivo**: SC-006 permite 6 pulsaciones (7 si se cambian los dos). Debajo de las listas, con 10 subtítulos habría que bajar por todos. A la derecha, la distancia no depende de cuántos haya:

  | Cambio | Pulsaciones | Total |
  |---|---|---|
  | El audio por el siguiente de la lista | ↓ OK → → OK | 5 |
  | Los subtítulos por los siguientes | → ↓ OK → OK | 5 |
  | Los dos | ↓ OK → ↓ OK → OK | 7 |

- Si no hay nada que elegir, la ventana se abre con Aceptar seleccionado.

## D-12 · Cuadro al salir del vídeo

- **Decisión**: el cuadro normal de la app ([Dialog.tsx](../../src/app/components/Dialog.tsx)), con el vídeo en pausa. Tabla completa de casos en [contracts/reproductor.md](./contracts/reproductor.md) §2.
- **El minuto que se guarda es el que se mostró**, aunque la pausa tarde un instante.
- **Durante "Reconectando…"** los reintentos siguen. Si el vídeo vuelve con el cuadro abierto, se pausa al momento.
- **Cambio en el diálogo**: `showDialog` devuelve su identificador, para poder cerrarlo si la reconexión falla.

## D-13 · Mensaje para retomar

- **Decisión**: el mismo tipo de cuadro, abierto desde la ficha con una función común para películas y series. El minuto se lee en el momento de pulsar, así que incluye lo que haya llegado de otro dispositivo.
- **Seguir viendo abre la ficha** con la función que ya usan las demás tarjetas (`openItem`). Se elimina `resumeProgress`, que reproducía directamente.
- **Ya funcionaba y se conserva**: la ficha de la serie se abre por la temporada y el capítulo guardados.
- **Fallo que se corrige**: mientras carga la ficha de una serie a medias, o si no se puede cargar, hoy no hay nada seleccionado y el mando no responde. Pasará a seleccionarse el primer botón (SC-011).

## D-14 · Los botones sobre el vídeo

- **Posición**: abajo a la derecha, a 260 px del borde inferior de la pantalla de 1080. Queda por encima de la barra de progreso y de tres líneas de subtítulos, y no se mueve cuando aparecen los controles.
- **Orden con las flechas**: botones de arriba → botón nuevo → botones de abajo. Para eso, los controles se dividen en dos bloques y el botón va entre ellos.
- **Selección**: con los controles ocultos, el botón la recibe al aparecer. Con los controles a la vista, no se toca; al ocultarse, pasa al botón.

## D-15 · Pruebas

- **Automáticas** (Vitest): reglas de los momentos, botón según la posición, reconocimiento de pistas, registro con `tracks`, "Dejar de ver" y paridad de textos.
- **A mano en local**: el proveedor simulado (`npm run mock`) añade `tmdb_id` a sus series y responde también como TheIntroDB, con casos que no se pueden provocar con la real: sin datos, duración que no encaja y sin respuesta. Para usarlo, la dirección se cambia al compilar con `MYTV_INTRO_URL`. Sin esa variable, siempre es la real.
- **Validación final**: con la app y el proveedor real ([quickstart.md](./quickstart.md)).

## D-16 · Comprobaciones pendientes en los aparatos

| # | Qué se comprueba | Cuándo | Si falla |
|---|---|---|---|
| P-1 | Causa de los tirones en cada dispositivo (D-01). **Resultado (2026-12-16)**: el usuario no ve tirones en Windows ni en la TV; no se aplica ninguna corrección de D-03 | Primera tarea | Ver D-03 |
| P-2 | La TV cambia de audio y de subtítulos al empezar el vídeo, sin cortes | Antes de la historia 4 | Aplicarlo al empezar la reproducción, no al conocer las pistas |
| P-3 | 5 capítulos con introducción: a cuánto queda el salto del final real | Al terminar la historia 7 | Proponer al usuario enviar también la duración (D-06) |
| P-4 | El botón no tapa los subtítulos en ninguno de los dos | Historia 6 | Subirlo |
| P-5 | La TV puede consultar TheIntroDB con su servicio. Su certificado es de Let's Encrypt, y una TV antigua puede no reconocerlo | Antes de la historia 4, en la misma prueba que P-2 | Avisar al usuario antes de construir la historia 7: "Saltar introducción" solo saldría en Windows |

**P-2, resultado en la app (2026-12-16)**: en la TV el audio cambia y se recuerda bien. Los subtítulos incrustados los pinta la TV sin anunciarlos en `textTracks` (riesgo R-06 de la spec 001), y **al cambiar de audio dejan de verse**. Como la elección de audio se aplica al empezar, se perderían en cada reproducción. Se prueba con la app de prueba si el servicio `com.webos.media` (`setSubtitleEnable` y `selectTrack`, sin documentar por LG) los devuelve.

**P-5, resultado (2026-12-16)**: la TV consulta TheIntroDB con su servicio y recibe HTTP 200.

**`com.webos.media` desde la app (2026-12-16)**: el vídeo tiene `mediaId`; `setSubtitleEnable` y `selectTrack` (`type: 'text'`) se aceptan sin permisos añadidos; `subscribe` no da la lista de pistas. El usuario confirma que se ven. Ver D-18.

## D-17 · Cambiar de pista en marcha pierde la conexión (Windows)

Visto el 2026-12-16 durante la prueba inicial, con la app de hoy, en una película en la que el vídeo tarda unos 9 s en empezar.

**Qué pasa** (registro del propio mpv):

1. Se cambia el audio o los subtítulos con el vídeo en marcha. mpv tiene que volver a pedir los datos y se queda sin reserva unos 7 s. Con el vídeo en pausa no ocurre.
2. A los 5 s (`STALL_MS`), la app entra en "Reconectando…".
3. mpv se recupera solo 2 s después, pero el reproductor de Windows no lo avisa: solo emite `playing` con `playback-restart` o al cambiar `pause`. La app sigue creyendo que está reconectando.
4. Cada 5 s vuelve a cargar el vídeo y corta el intento anterior. Como cargar tarda más de 5 s, ninguno llega a empezar, y a los 60 s se da por perdida la conexión.

**Son dos fallos**, ninguno recogido en D-02:

- El paso 3: al terminar `paused-for-cache` después de un `stalled`, hay que emitir `playing`.
- El paso 4: un reintento no debe cortar una carga que todavía puede llegar. Afecta a cualquier corte de red en un contenido que tarde más de 5 s en abrirse, también sin cambiar de pista.

**Corregido el 2026-12-16**, antes de terminar la prueba inicial porque lo decidió el usuario (no cambia los tirones ni el tiempo de arranque):

- El reproductor de Windows emite `playing` cuando vuelven los datos después de un `stalled` (y `paused` a continuación si estaba en pausa).
- La app reintenta a los 5, 20, 35 y 50 s, en lugar de cada 5 s. Sustituye al intervalo de R-09 (spec 001). El límite de 60 s no cambia. Vale también para la TV.

Si la recuperación de mpv tarda más de 5 s, sigue saliendo "Reconectando…" un momento.

**Historia 4** (decidido el 2026-12-16): aplicar la elección recordada al empezar (D-10) provocaría la misma espera. Tras pedir una pista, el reproductor de Windows espera 15 s en lugar de 5 antes de avisar de un corte; solo para la espera que empiece en los 5 s siguientes al cambio. Vale también para Aceptar. Además, mientras carga un vídeo no da las pistas del anterior, para no elegir sobre una lista que no es la suya.

## D-18 · Subtítulos incrustados en la TV

- **Problema**: la TV pinta los subtítulos incrustados sin anunciarlos en `textTracks`, y al cambiar de audio deja de pintarlos (riesgo R-06 de la spec 001).
- **Decisión** (2026-12-16): usar el servicio multimedia de webOS, `com.webos.media`, desde la app. La lista llega en `sourceInfo.programInfo[0].subtitleTrackInfo` si se hace `subscribe` **mientras carga** (en cuanto el vídeo tiene `mediaId`; después ya no se repite). Se eligen con `setSubtitleEnable` y, 500 ms después, `selectTrack` (`type: 'text'`, `index`). Código en [subtitles.ts](../../src/platform/webos/subtitles.ts).
- **Identificador provisional** (visto en la TV el 2026-12-16): en el primer vídeo tras abrir la app, `mediaId` vale `<invalid mediaId>` unos segundos; apuntarse a él no da error ni datos. Se ignora y se sigue mirando hasta que llegue la lista.
- **Sin elección** se marca el primero, que es el que pinta la TV. Al cambiar de audio se vuelven a mandar.
- **Riesgo**: LG no documenta este servicio. Si una TV o una versión no contesta, la app queda como antes ("No hay subtítulos disponibles").
- **No cambia** nada en `service/` ni en `webos/`: no hacen falta permisos nuevos.
