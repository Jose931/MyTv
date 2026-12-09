# Investigación (Fase 0): MyTv – Reproductor IPTV para TV LG y Windows

**Fecha**: 2026-12-09 | **Plan**: [plan.md](./plan.md) | **Spec**: [spec.md](./spec.md)

Cada apartado sigue el formato *Decisión / Motivo / Alternativas descartadas*. Ninguna incógnita
del Contexto Técnico queda abierta. Las decisiones con riesgo se confirman en el **spike inicial**
(R-14), que es la primera tarea de implementación.

---

## R-01 · Una sola base de código web para las dos plataformas

- **Decisión**: la interfaz completa es una app web (HTML + CSS + TypeScript) que se empaqueta dos
  veces: como app web de webOS (`.ipk`) y como app de escritorio de Windows con **Electron**. Lo
  que cambia entre plataformas (peticiones HTTP, reproductor, teclas, salir de la app) queda detrás
  de una única interfaz `Platform` ([contracts/platform-adapter.md](./contracts/platform-adapter.md)).
- **Motivo**: webOS solo admite apps web (o nativas con SDK restringido). Reutilizar la misma web
  en Windows evita escribir y mantener dos apps (Principio I).
- **Alternativas descartadas**:
  - *Tauri* en Windows: app más ligera, pero añade Rust y su toolchain al proyecto solo para
    Windows. Electron es solo JavaScript, como el resto.
  - *PWA en el navegador* en Windows: no permite integrar un reproductor capaz de MKV/AC3/subtítulos
    incrustados (ver R-05) ni se "instala" como app de escritorio de forma fiable.
  - *App nativa de Windows (WinUI/.NET)*: segunda interfaz completa que mantener.

## R-02 · Versión mínima de webOS y objetivo de compilación

- **Decisión**: se soporta **webOS 4.0 o posterior (TV de 2018 en adelante)**, confirmado con el
  usuario. El navegador interno de webOS 4 es **Chromium 53**, así que el código se compila con
  objetivo `chrome53`, en **un único script clásico** (IIFE), sin módulos ES.
- **Reglas de compatibilidad** (se aplican a todo `src/`):
  - JS: esbuild baja la sintaxis (async/await, spread, `?.`, `??`). Las APIs que faltan en
    Chrome 53 se cubren con un `polyfills.ts` mínimo y propio: `Object.entries/values`,
    `String.prototype.padStart`, `Promise.prototype.finally`, `Array.prototype.flat`.
    No se usan `AbortController` (en webOS las peticiones van por el servicio JS, R-04),
    `ResizeObserver` ni `structuredClone`.
  - CSS: solo **flexbox** (sin CSS Grid, sin `gap` en flex, sin `position: sticky`); variables CSS
    sí (Chrome 49+).
  - `<script type="module">` está prohibido: Chrome 53 no lo soporta y, además, webOS bloquea los
    módulos cargados desde `file://`.
- **Motivo**: cubre casi todas las LG en uso con muy poca transformación del código.
- **Alternativas descartadas**: webOS 3.x (Chromium 38) obligaría a ES5 completo, Babel y quitar
  variables CSS; el usuario confirmó que no hace falta.

## R-03 · Herramientas de compilación: esbuild sin bundler adicional

- **Decisión**: **esbuild** compila `src/` (TypeScript + JSX) a `dist/app.js` (IIFE, `chrome53`) y
  `dist/app.css`. Un script `tools/build.mjs` copia `index.html`, iconos y los ficheros específicos
  de cada plataforma. `tsc --noEmit` solo comprueba tipos.
- **Motivo**: una sola dependencia rápida hace todo lo necesario; el resultado (un script clásico)
  es justo lo que webOS 4 necesita.
- **Alternativas descartadas**: *Vite*: genera módulos ES por defecto y para Chrome 53 necesitaría
  `@vitejs/plugin-legacy` (Babel + SystemJS); más piezas para el mismo resultado.

## R-04 · Peticiones al proveedor en webOS: servicio JS dentro del paquete (CORS)

- **Hallazgo**: las apps web instaladas de webOS (origen `file://`) **sí aplican CORS** a
  `fetch`/`XMLHttpRequest`. LG lo confirma en su FAQ y en su foro: la única vía documentada es que
  el servidor envíe `Access-Control-Allow-Origin` o usar una app alojada en un servidor. No podemos
  exigir eso a cualquier proveedor Xtream. Las etiquetas `<img>` y `<video>` **no** se ven
  afectadas (no usan CORS sin el atributo `crossorigin`).
- **Decisión**: el paquete `.ipk` incluye un **servicio JS de webOS** (Node.js en la propia TV,
  `com.mytv.app.service`) con un único método, `fetch`, que descarga una URL y devuelve el cuerpo
  a la app **en trozos de 256 KB** mediante una suscripción Luna. Así no depende del límite de
  tamaño de los mensajes Luna (no documentado) y sirve para catálogos de decenas de MB. El
  servicio se escribe en JavaScript CommonJS sencillo (sin compilar) para funcionar con el Node.js
  de webOS 4 (8.x).
- **Motivo**: es la única opción que funciona con cualquier proveedor sin un servidor propio en
  medio (que además vería las credenciales, contra FR-004 y el Principio V).
- **Alternativas descartadas**:
  - *`fetch` directo*: falla con los proveedores que no envían cabeceras CORS.
  - *Propiedad no documentada `useCORSWhitelist` en `appinfo.json`*: exige un fichero firmado con
    un esquema desconocido; no está documentada.
  - *App alojada (hosted web app)*: necesita un servidor web propio y sigue sujeta a CORS.
  - *Proxy propio en internet*: las credenciales saldrían hacia un tercero (prohibido por FR-004).
- **Riesgo a confirmar en el spike (R-14)**: que el servicio arranca, mantiene la suscripción viva
  durante una descarga de ~30 MB y que el tiempo total es razonable (SC-001).

## R-05 · Reproductor en Windows: mpv controlado por JSON IPC

- **Hallazgo**: el `<video>` de Chromium/Electron no decodifica AC3/E-AC3/DTS (frecuentes en las
  películas de los proveedores), no reproduce MPEG-TS ni HLS sin librerías extra, no expone los
  subtítulos incrustados en MKV y la selección de pistas de audio está tras una bandera
  experimental. Eso incumpliría FR-020 y FR-022 en la mayoría de películas y series.
- **Decisión**: en Windows se reproduce con **mpv** (`mpv.exe` incluido en el instalador),
  controlado desde el proceso principal de Electron mediante su **JSON IPC** por *named pipe*.
  - Se arranca un proceso mpv al entrar en el reproductor y se cierra al salir (sin estado
    compartido entre reproducciones). El zapping de canales usa `loadfile` en el mismo proceso.
  - mpv dibuja el vídeo dentro de una ventana "de vídeo" de Electron (opción `--wid`) y la
    interfaz de MyTv va en una **segunda ventana transparente, hija de la anterior**, siempre
    encima y con los mismos límites. Así los controles, menús, cuenta atrás, "Reconectando…" y la
    guía de TV son el **mismo HTML** que en la TV.
  - mpv arranca sin configuración del usuario, sin atajos propios, sin OSC ni OSD
    (`--config=no --no-input-default-bindings --input-vo-keyboard=no --osc=no --osd-level=0`):
    todas las teclas y clics los gestiona la interfaz de MyTv.
  - mpv dibuja él mismo los subtítulos (incluidos PGS/ASS), cambia pistas con las propiedades
    `aid`/`sid` y avisa del final con `eof-reached`/`end-file`.
- **Motivo**: mpv reproduce prácticamente cualquier cosa que entregue un proveedor Xtream, con
  pistas de audio y subtítulos, y controlarlo por IPC no requiere módulos nativos que compilar.
- **Alternativas descartadas**:
  - *Proxy local con ffmpeg (remux a fMP4 para `<video>`)*: la búsqueda en el tiempo obliga a
    relanzar ffmpeg y los subtítulos incrustados no se pueden entregar en tiempo real sin
    re-codificar el vídeo. Más código propio y peor resultado.
  - *`electron-mpv-video` (libmpv renderizado en Chromium)*: proyecto muy joven (7 estrellas, sin
    versiones publicadas), exige compilar un módulo nativo y no expone pistas de audio/subtítulos.
  - *libmpv con render por software a `<canvas>`*: copiar 1080p a 60 fps es demasiado costoso en
    PCs modestos.
  - *mpv en su propia ventana con su OSD*: obligaría a duplicar los menús en ASS dentro de mpv y a
    reimplementar el ratón; queda como **plan B** si el spike demuestra que la ventana transparente
    no es fiable.
- **Riesgo a confirmar en el spike (R-14)**: apilado de las dos ventanas (foco, mover y
  redimensionar, pantalla completa) en Windows 10/11.
- **Licencia**: mpv se distribuye bajo GPL/LGPL; para uso personal no hay problema. Si algún día se
  distribuye públicamente, habrá que revisarlo (fuera de alcance de la v1).

## R-06 · Reproductor en webOS: `<video>` nativo

- **Decisión**: en la TV se usa el elemento `<video>` del navegador de webOS, que usa el
  reproductor por hardware del televisor (HLS, MPEG-TS, MP4, MKV, H.264/HEVC, AAC/AC3 según el
  modelo).
  - Canales en directo: se pide el formato **`m3u8`** si el proveedor lo ofrece
    (`allowed_output_formats`); si no, `ts`.
  - Pistas de audio: `video.audioTracks` (disponible desde webOS 3.0), activando una y
    desactivando el resto.
  - Subtítulos: `video.textTracks` con los que exponga el reproductor (HLS con WebVTT y, según
    modelo, los incrustados).
- **Hallazgo y limitación**: LG solo garantiza oficialmente subtítulos WebVTT; varios
  desarrolladores informan de que los **subtítulos incrustados en MKV no siempre aparecen** en
  `textTracks`. Cuando el reproductor no los expone, la app muestra "No hay subtítulos
  disponibles" (US4-5) sin fallar. Esto encaja con la suposición de la spec ("la app solo ofrece los
  que vengan en el propio contenido"), pero **el usuario debe saberlo**: en la TV puede haber
  películas con subtítulos que solo se vean en Windows.
- **Alternativas descartadas**: extraer subtítulos del MKV a WebVTT exigiría descargar el fichero
  entero o un servidor de transcodificación (fuera de alcance).

## R-07 · API Xtream Codes utilizada

- **Decisión**: se usa solo `player_api.php` (JSON) y las URLs de reproducción estándar; no se
  descarga la lista M3U ni el XMLTV completo. Detalle en
  [contracts/xtream-api.md](./contracts/xtream-api.md).
  - Acceso y estado de la cuenta: `player_api.php?username=&password=` → `user_info`
    (`auth`, `status`, `exp_date`, `max_connections`, `active_cons`, `allowed_output_formats`) y
    `server_info`.
  - Catálogo: `get_live_categories`, `get_vod_categories`, `get_series_categories`,
    `get_live_streams`, `get_vod_streams`, `get_series` (6 peticiones; las 3 de categorías y las 3
    de contenido se lanzan en paralelo).
  - Ficha: `get_vod_info&vod_id=` y `get_series_info&series_id=` (bajo demanda, al abrir la ficha).
  - Guía de TV: `get_short_epg&stream_id=&limit=10` bajo demanda, al seleccionar un canal (los
    títulos vienen en Base64). Se guarda en memoria 15 minutos. Esto cubre "actual + siguiente" y
    "próximas horas" sin descargar un XMLTV de decenas de MB.
- **Motivo**: es lo mínimo que cubre la spec y es el formato que entrega cualquier panel Xtream.
- **Alternativas descartadas**: `get.php` (M3U, sin categorías de series ni fichas) y `xmltv.php`
  (enorme para una TV).

## R-08 · Distinguir errores de reproducción (sin acceso a códigos HTTP del vídeo)

- **Decisión**: cuando una reproducción falla, la app consulta una vez el estado de la cuenta
  (`player_api.php`) y decide el mensaje:
  1. `auth = 0` o `status` distinto de `Active`, o `exp_date` pasado → cuenta caducada/rechazada
     (US5-3, vuelta a la pantalla de acceso).
  2. `active_cons >= max_connections` → "Has alcanzado el número máximo de dispositivos
     conectados".
  3. Si no → "No se puede reproducir este contenido".
  Si la consulta tampoco responde → flujo de reconexión (R-09).
- **Motivo**: ni `<video>` ni mpv exponen el código HTTP de forma fiable; una consulta tras el
  fallo es simple y cubre todos los casos de la spec.

## R-09 · Tiempos de espera y reconexión

- **Decisión**:
  - **Servidor (30 s)**: es un tiempo **sin recibir datos**, no un tiempo total. En el servicio
    webOS se usa el *timeout* del socket; en Electron, un temporizador que se reinicia con cada
    trozo recibido. Una descarga larga que sigue recibiendo datos no se corta (edge case de la spec).
  - **Reproducción (60 s)**: si el vídeo se detiene por error de red o se queda sin datos más de
    5 s, se muestra "Reconectando…" y se reintenta cada 5 s (`load` en webOS, `loadfile ... start=`
    en mpv) desde la misma posición en películas y episodios. A los 60 s sin éxito: mensaje, entrada
    en el registro y vuelta a la pantalla anterior. Una reconexión con éxito **no** se registra
    (FR-033).
- **Motivo**: cumple SC-012 tal cual y es igual en las dos plataformas.

## R-10 · Almacenamiento local

- **Decisión**:
  - **IndexedDB** (envoltorio propio de ~40 líneas) para el **catálogo** de cada cuenta: tres
    listas compactas (canales, películas, series) y sus categorías. Puede ocupar decenas de MB.
  - **localStorage** para lo pequeño: sesión, preferencias, Seguir viendo, Mi lista y registro de
    errores, con claves con prefijo y versión (`mytv.v1.*`). Ver
    [data-model.md](./data-model.md).
  - Las dos plataformas usan el mismo código: Electron ofrece localStorage e IndexedDB en su
    carpeta de datos de usuario.
- **Motivo**: localStorage (~5 MB) no basta para 50.000 títulos; IndexedDB está en Chrome 53 y en
  Electron. Lo pequeño en localStorage es síncrono y más simple.
- **Contraseña**: se guarda solo en el dispositivo (FR-004) y se borra al cerrar sesión (FR-008).
  No se añade cifrado extra: en la TV no hay almacén seguro accesible para una app web y en
  Windows la carpeta de datos ya es del usuario. Coherente con el Principio I; se puede revisar en
  una spec futura.
- **Alternativas descartadas**: SQLite (no existe en webOS web), `idb-keyval` (dependencia para
  40 líneas).

## R-11 · Rendimiento con 50.000 títulos

- **Decisión**:
  - Al abrir la app con sesión guardada se carga el catálogo **desde IndexedDB**, no de internet
    (SC-002 < 10 s). La actualización automática (> 24 h) se hace después, en segundo plano.
  - Cada título guarda su **título normalizado** (minúsculas, sin acentos con
    `normalize('NFD')` + quitar diacríticos) calculado al descargar. La búsqueda es un recorrido
    lineal con `indexOf` sobre ese campo, con 300 ms de espera tras la última tecla (50.000
    cadenas cortas < 50 ms en una TV; SC-004 < 2 s).
  - Las listas son **virtualizadas**: solo se pintan las filas visibles y las tarjetas cercanas al
    elemento con el foco (± 1 pantalla). La navegación por teclado trabaja sobre índices, no sobre
    el DOM completo (SC-010 < 0,5 s por pulsación).
  - Las carátulas se cargan con `loading` diferido (`IntersectionObserver`, Chrome 51+) y una imagen
    genérica si fallan.
- **Alternativas descartadas**: índices de búsqueda (árboles, n-gramas): no hacen falta para este
  volumen.

## R-12 · Interfaz: Preact + navegación espacial propia

- **Decisión**: **Preact** (≈ 4 KB, compatible con navegadores antiguos) para los componentes, y un
  módulo propio de **navegación espacial** (~150 líneas): cada pantalla declara zonas enfocables
  (filas, rejillas, botones, menús); las flechas mueven el foco dentro de la zona y, en el borde,
  saltan a la zona vecina en esa dirección. Los diálogos atrapan el foco. El elemento enfocado
  siempre lleva un marco visible y se desplaza a la vista (FR-029, SC-005).
- **Teclado en pantalla (US3-6)**: en webOS, al enfocar un `<input>` aparece el **teclado virtual
  del sistema**; no se programa uno propio.
- **Motivo**: escribir ~15 pantallas con DOM a mano sería más código y más frágil; Preact es la
  opción de componentes más pequeña que funciona en Chrome 53.
- **Alternativas descartadas**: React (más pesado); Lit (Web Components no existen en Chrome 53 sin
  polyfills); `@noriginmedia/norigin-spatial-navigation` (diseñada para React y pensada para DOM
  completo, choca con la virtualización); Enact (framework de LG: más grande y solo sirve en webOS).

## R-13 · Teclas por plataforma

- **Decisión** (detalle en [contracts/ui-navigation.md](./contracts/ui-navigation.md)):
  - **webOS**: flechas (37–40), OK (13), Atrás (461), Reproducir (415), Pausa (19),
    Detener (413), Avance (417), Retroceso (412), Canal+ (33), Canal− (34), Información (457).
    `appinfo.json` lleva `"disableBackHistoryAPI": true` para recibir Atrás como tecla. En la
    pantalla de inicio, Atrás sale de la app (comportamiento estándar de webOS).
  - **Windows**: flechas, Intro = OK, **Esc = Atrás** (también el botón "atrás" del ratón),
    Espacio = reproducir/pausa, y ratón en todos los elementos. Retroceso (Backspace) no es Atrás
    para no interferir al escribir.
- **Motivo**: cubre FR-029, FR-030 y FR-021b sin teclas inventadas.

## R-14 · Spike inicial (primera tarea de implementación)

- **Decisión**: antes de construir pantallas se hace una prueba mínima en los dispositivos reales
  con la cuenta del usuario (credenciales en `.env.local`, nunca en el repositorio):
  1. webOS: el servicio JS descarga `get_vod_streams` completo en trozos y la app lo reconstruye.
  2. webOS: `<video>` reproduce un canal (`m3u8`), una película MKV y lista `audioTracks` y
     `textTracks`.
  3. Windows: Electron + mpv con la ventana transparente encima; mover, redimensionar, pantalla
     completa, foco de teclado y clic sobre los controles.
  Si (3) falla, se aplica el plan B de R-05 y se actualiza este documento antes de seguir.
- **Motivo**: son las tres piezas que no se pueden verificar sin hardware real y que, si fallan,
  cambian el diseño.

## R-15 · Pruebas

- **Decisión**:
  - **Vitest** para pruebas unitarias de la lógica sin interfaz (`src/core/`): mapeo de la API
    Xtream, normalización del servidor, ordenación, búsqueda sin acentos, reglas de Seguir viendo
    (95 %, episodio siguiente), Mi lista por cuenta, registro de errores (50 entradas, sin
    contraseña) y paridad de claves ES/EN.
  - **Servidor Xtream simulado** (`tools/mock-xtream.mjs`, Node sin dependencias): sirve datos
    de ejemplo, puede generar un catálogo de 50.000 títulos y simula los errores de la spec
    (credenciales incorrectas, cuenta caducada, límite de conexiones, servidor que no responde).
    Permite desarrollar y verificar sin la cuenta real.
  - **Verificación final manual** con [quickstart.md](./quickstart.md), escenario por escenario,
    usando solo la app (Principio IV).
- **Alternativas descartadas**: pruebas E2E automatizadas (Playwright): no pueden manejar la TV ni
  mpv, y la constitución exige verificar usando la app.

## R-16 · Distribución

- **Decisión**:
  - **webOS**: `ares-package` genera `com.mytv.app_<versión>_all.ipk` (app + servicio); la guía
    [docs/instalacion-lg-webos.md](../../docs/instalacion-lg-webos.md) se completa con ese nombre.
  - **Windows**: **electron-builder** genera un instalador NSIS de un clic (`MyTv-Setup-<versión>.exe`)
    con `mpv.exe` en los recursos. Sin firma de código: la guía
    `docs/instalacion-windows.md` explica el aviso de SmartScreen ("Más información" →
    "Ejecutar de todas formas").
- **Motivo**: son las herramientas estándar de cada plataforma; SC-009 (< 5 min en Windows).
- **Alternativas descartadas**: firma de código (coste y trámites, innecesario para uso personal);
  versión portable (.zip) sin accesos directos (menos cómoda para alguien no técnico).
