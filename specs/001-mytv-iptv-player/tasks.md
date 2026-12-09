---

description: "Lista de tareas para implementar MyTv – Reproductor IPTV para TV LG y Windows"
---

# Tasks: MyTv – Reproductor IPTV para TV LG y Windows

**Input**: Documentos de diseño en `/specs/001-mytv-iptv-player/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: el plan (Technical Context) y research R-15 piden **pruebas unitarias con Vitest para la lógica de `src/core/`**. Por eso cada historia incluye las pruebas de su lógica de `src/core/`, escritas **antes** de implementarla (deben fallar primero). La interfaz no lleva pruebas automáticas: se valida a mano con [quickstart.md](./quickstart.md) §4 (Principio IV).

**Organization**: tareas agrupadas por historia de usuario para poder implementar y probar cada una por separado.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: se puede hacer en paralelo (ficheros distintos, sin dependencias pendientes)
- **[Story]**: historia a la que pertenece (US1 … US7)
- Cada descripción incluye la ruta exacta del fichero

## Convenciones que aplican a TODAS las tareas

- **Chromium 53** (research R-02): nada de `<script type="module">`, CSS Grid, `gap` en flex ni `position: sticky`; no usar `AbortController`, `ResizeObserver` ni `structuredClone`.
- **Textos**: ningún texto visible escrito en el código; todos salen de `src/core/i18n/es.json` y `en.json` con las mismas claves (Principio II). Cada tarea de interfaz añade sus claves a los dos ficheros.
- **Errores**: el único camino para mostrar un error es `showError` (`src/app/components/ErrorDialog.tsx`), que es también el que lo registra (data-model, ErrorLogEntry). Los fallos silenciosos no llaman a `showError`. Excepción: los avisos de validación del formulario de acceso se muestran junto al campo, sin `showError` y sin registro (FR-033).
- **Privacidad** (FR-004, FR-035): las URLs llevan la contraseña; nunca se escriben en consola, registro, almacenamiento ni logs del servicio webOS.
- **Alcance** (Principio III): no añadir nada que no esté en la spec.

---

## Phase 1: Setup (infraestructura compartida)

**Purpose**: crear el proyecto, las herramientas de compilación y el esqueleto de empaquetado.

- [X] T001 Crear `package.json` en la raíz con `"name": "mytv"`, `"private": true`, `"version": "1.0.0"`; dependencia de ejecución `preact`; dependencias de desarrollo `esbuild`, `typescript`, `vitest`, `electron`, `electron-builder`, `@webos-tools/cli`; y los scripts de [quickstart.md §2](./quickstart.md): `test` (`vitest run`), `typecheck` (`tsc --noEmit`), `mock` (`node tools/mock-xtream.mjs`), `dev:windows` (compila en modo vigilancia con `node tools/build.mjs --platform windows --watch` y abre `electron windows/main.js`), `build` (`node tools/build.mjs`), `package:webos` (`node tools/build.mjs --platform webos && ares-package dist-webos webos/service -o out`), `install:webos` (`ares-install -d tv out/com.mytv.app_1.0.0_all.ipk`), `package:windows` (`node tools/build.mjs --platform windows && electron-builder --config windows/electron-builder.yml`)
- [X] T002 [P] Crear `tsconfig.json` en la raíz: `strict: true`, `noEmit: true`, `jsx: "react-jsx"`, `jsxImportSource: "preact"`, `lib: ["dom", "es2017"]`, `moduleResolution: "bundler"`, `include: ["src", "tests"]`
- [X] T003 [P] Crear `vitest.config.ts` en la raíz con `test.include: ["tests/unit/**/*.test.ts"]` y `environment: "node"` (las pruebas de `storage`/`errorlog` usan un `localStorage` simulado en memoria que cada prueba crea)
- [X] T004 [P] Ampliar `.gitignore` en la raíz (sin tocar las reglas existentes de `.env*` y `fixtures-local/`) con: `node_modules/`, `dist/`, `dist-webos/`, `dist-windows/`, `out/`, `windows/resources/mpv/*.exe`, `windows/resources/mpv/*.dll`
- [X] T005 Crear `tools/build.mjs`: esbuild compila `src/main.tsx` a un **script clásico IIFE** `app.js` con `target: "chrome53"`, `format: "iife"`, JSX de Preact, y `src/styles/app.css` a `app.css`; copia `src/index.html`. Opciones: `--platform webos` (salida en `dist-webos/`, copia además `webos/appinfo.json`, `webos/icon.png`, `webos/largeIcon.png`), `--platform windows` (salida en `dist-windows/`), sin opción (salida en `dist/`), `--watch` (recompila al cambiar). `NODE_ENV=production` elimina los `console.*` de depuración
- [X] T006 [P] Crear `src/index.html`: documento 1920×1080, `<link rel="stylesheet" href="app.css">`, `<div id="app"></div>` y `<script src="app.js"></script>` **clásico** (sin `type="module"`), `lang="es"`
- [X] T007 [P] Crear `webos/appinfo.json` según [contracts/platform-adapter.md §2.3](./contracts/platform-adapter.md) (`id: "com.mytv.app"`, `type: "web"`, `main: "index.html"`, `title: "MyTv"`, `version: "1.0.0"`, `vendor: "MyTv"`, `icon: "icon.png"`, `largeIcon: "largeIcon.png"`, `disableBackHistoryAPI: true`, `resolution: "1920x1080"`) y los iconos `webos/icon.png` (80×80) y `webos/largeIcon.png` (130×130)
- [X] T008 [P] Crear `windows/resources/mpv/README.md` en español: qué build de `mpv.exe` (Windows 64 bits) descargar, dónde copiarlo (`windows/resources/mpv/mpv.exe`) y que no se sube al repositorio (licencia GPL/LGPL, research R-05)
- [X] T009 Ejecutar `npm install` para generar `package-lock.json` y comprobar que `npx tsc --version`, `npx vitest --version` y `npx ares --version` responden

---

## Phase 2: Foundational (requisitos que bloquean todas las historias)

**Purpose**: spike en dispositivos reales (puede cambiar el diseño) y la base común: plataforma, almacenamiento, idiomas, registro de errores, navegación y servidor simulado.

**⚠️ CRITICAL**: ninguna historia puede empezar hasta terminar esta fase.

### 2A · Spike en dispositivos reales (research R-14)

> Las piezas nativas (servicio webOS, proceso principal de Electron, mpv) se escriben ya en su versión definitiva; solo las páginas de prueba de `tools/spike/` son temporales y se borran al final.

- [X] T010 [P] Crear `webos/service/package.json` (`"name": "com.mytv.app.service"`, `"main": "index.js"`) y `webos/service/services.json` (`id: "com.mytv.app.service"`, servicio `com.mytv.app.service` con método `fetch`)
- [X] T011 Implementar `webos/service/index.js` en **JavaScript CommonJS sin compilar compatible con Node.js 8** (sin `?.`, `??` ni módulos ES): registra el método `fetch` con suscripción; recibe `{ url, idleTimeoutMs, subscribe }`; descarga con `http`/`https` siguiendo como máximo 5 redirecciones; usa el *timeout* del socket (`idleTimeoutMs`, 30 000) como tiempo **sin recibir datos**; responde en orden `{event:"start", status}`, `{event:"chunk", seq, data}` con trozos de **≤ 256 KB de texto UTF-8** (sin partir caracteres multibyte), `{event:"end", bytes}`, o `{returnValue:false, errorCode:"timeout"|"unreachable"|"http", status}` (HTTP ≥ 400 → `http`). **No escribe la URL** en disco ni en el log del sistema ([contracts/platform-adapter.md §2.1](./contracts/platform-adapter.md))
- [X] T012 [P] Implementar `windows/mpv.js` (proceso principal): arranca `resources/mpv/mpv.exe` con exactamente los argumentos de [contracts/platform-adapter.md §3.2](./contracts/platform-adapter.md) (`--wid=<HWND> --idle=yes --config=no --input-ipc-server=\\.\pipe\mytv-mpv-<pid> --no-input-default-bindings --input-vo-keyboard=no --osc=no --osd-level=0 --hwdec=auto-safe --keep-open=yes --network-timeout=30 --ytdl=no`), conecta al *named pipe* con reintentos hasta que exista, envía comandos JSON IPC con `request_id` y resuelve sus respuestas, reenvía eventos (`property-change`, `end-file`, …) a un callback, y `stop()` cierra el proceso. Sin escribir URLs en consola
- [X] T013 Implementar `windows/main.js` (depende de T012): **ventana de vídeo** (padre, con marco, fondo negro, la de la barra de tareas; su HWND con `getNativeWindowHandle()` se pasa a mpv) y **ventana de interfaz** (hija, `transparent: true`, `frame: false`, mismos límites sincronizados en `move`, `resize`, `maximize`, `unmaximize`, `enter-full-screen`, `leave-full-screen`), `contextIsolation: true`, `nodeIntegration: false`, `preload: preload.js`; carga `dist-windows/index.html` (o, con `MYTV_SPIKE=1`, `tools/spike/windows/index.html`); manejadores IPC para `getText` (con `fetch` de Node y temporizador de **30 s que se reinicia con cada trozo recibido**; rechaza con `timeout` / `offline` / `unreachable` / `http`+status), `mpv:*`, `setVideoMode(on)` (fondo transparente u opaco de la ventana de interfaz) y `quit`; al cerrar cualquiera de las ventanas se cierra mpv y la app
- [X] T014 Implementar `windows/preload.js`: expone con `contextBridge` **solo** `window.mytvNative` con la forma exacta de `MytvNative` de [contracts/platform-adapter.md §3.1](./contracts/platform-adapter.md) (`getText`, `mpv.start/command/set/get/observe/onEvent/stop`, `setVideoMode`, `quit`)
- [X] T015 [P] Crear la página temporal `tools/spike/webos/` (`appinfo.json` con `id: "com.mytv.app"`, `index.html`, `spike.js` en JS sin compilar): campos para escribir servidor/usuario/contraseña (no se guardan); botón que llama a `luna://com.mytv.app.service/fetch` con `get_vod_streams`, reconstruye los trozos por `seq`, hace `JSON.parse` y muestra el número de títulos y el tiempo; un `<video>` que reproduce un canal `m3u8` y una película MKV (IDs escritos en la página) y lista `audioTracks` y `textTracks`
- [X] T016 [P] Crear la página temporal `tools/spike/windows/index.html`: botones semitransparentes encima del vídeo para cargar una URL escrita en un campo (`mpv.start` + `loadfile`), pausar, cambiar `aid`/`sid` y listar `track-list`; muestra las teclas recibidas y los clics, para comprobar foco y ratón sobre la ventana transparente
- [ ] T017 Ejecutar el spike con la cuenta real (credenciales solo en `.env.local`, nunca en el repositorio) siguiendo [quickstart.md §3](./quickstart.md); anotar el resultado de los tres puntos en `specs/001-mytv-iptv-player/research.md` (apartado R-14). Si el punto 3 falla, aplicar el plan B de R-05 y actualizar `research.md` y `specs/001-mytv-iptv-player/contracts/platform-adapter.md` §3 **antes de seguir**. Al terminar, borrar `tools/spike/`

### 2B · Base común

- [X] T018 [P] Crear `src/polyfills.ts` con solo lo que falta en Chrome 53 (research R-02): `Object.entries`, `Object.values`, `String.prototype.padStart`, `Promise.prototype.finally`, `Array.prototype.flat`; cada uno solo si no existe
- [X] T019 [P] Crear `src/core/storage.ts`: `getJson<T>(key, fallback)`, `setJson(key, value)`, `remove(key)` sobre `localStorage` con prefijo **`mytv.v1.`**; JSON corrupto o ausente → `fallback` sin lanzar; claves de cuenta con `accountKey(accountId, "progress" | "mylist")` = `mytv.v1.acc.<accountId>.<nombre>` (tabla de almacenamiento de [data-model.md](./data-model.md))
- [X] T020 [P] Escribir `tests/unit/storage.test.ts`: prefijo `mytv.v1.`, lectura de JSON corrupto devuelve el valor por defecto, claves por cuenta separadas
- [X] T021 [P] Crear `src/core/i18n/es.json` y `src/core/i18n/en.json` con las claves comunes: botones (Aceptar, Cancelar, Reintentar, Atrás, Cerrar), los 9 mensajes de error de [contracts/xtream-api.md §1](./contracts/xtream-api.md) y de la spec ("No hay conexión a internet", "El servidor del proveedor no responde", "No se puede conectar con el servidor. Revisa la dirección.", "Usuario o contraseña incorrectos", "Tu servicio caducó el {fecha}", "El proveedor ha rechazado tus credenciales", "No se puede reproducir este contenido", "Has alcanzado el número máximo de dispositivos conectados", el mensaje de conexión perdida) y los nombres de los tipos de error del registro; español de España en `es.json` y su traducción en `en.json`
- [X] T022 Crear `src/core/i18n/index.ts`: `t(key, params?)` con sustitución `{nombre}`; `getLanguage()` / `setLanguage(lang)` que lee y guarda `DevicePrefs.language` en `mytv.v1.prefs` (**`'es' | 'en'`, por defecto `'es'`**, FR-031) y avisa a los suscriptores para repintar; `formatDate(ms)` → `dd/mm/aaaa` en español y `mm/dd/yyyy` en inglés; `formatTime(ms)` → `HH:MM` ([contracts/ui-navigation.md §5](./contracts/ui-navigation.md))
- [X] T023 [P] Escribir `tests/unit/i18n.test.ts`: `es.json` y `en.json` tienen **exactamente las mismas claves** y ningún valor vacío; `t` sustituye parámetros; `formatDate` en los dos idiomas; idioma por defecto `'es'`
- [X] T024 Crear `src/core/errorlog.ts` según [data-model.md](./data-model.md) (ErrorLogEntry): `ErrorType` = `no_connection | server_timeout | server_unreachable | bad_credentials | account_expired | account_rejected | not_playable | connection_limit | playback_lost`; `addError({type, username, content, message}, password?)` guarda `{at, type, username (string | null), content (string | null, nombre del contenido, nunca una URL), message}` en `mytv.v1.errorlog`; **máximo 50: al añadir la 51.ª se elimina la más antigua**; saneado antes de guardar: sustituir la contraseña de la sesión activa por `***` y eliminar cualquier URL (`https?://…`) de `content` y `message`; `listErrors()` de la más reciente a la más antigua; `clearErrors()`. Un único registro por dispositivo (no depende de la cuenta)
- [X] T025 [P] Escribir `tests/unit/errorlog.test.ts`: límite de 50 (la 51.ª elimina la más antigua), orden de la más reciente a la más antigua, contraseña sustituida por `***`, URLs eliminadas, `username` y `content` opcionales (`null`), `clearErrors` vacía
- [X] T026 Crear `src/platform/types.ts` con las interfaces exactas `Platform`, `AppKey`, `Track`, `Player` y `PlayerEvent` de [contracts/platform-adapter.md §1](./contracts/platform-adapter.md), más `HttpError` con `kind: 'timeout' | 'offline' | 'unreachable' | 'http'` y `status?: number`
- [X] T027 [P] Implementar `src/platform/webos/http.ts`: `getText(url, onProgress)` llama a `luna://com.mytv.app.service/fetch` con `{url, idleTimeoutMs: 30000, subscribe: true}` mediante `webOS.service.request` (o `PalmServiceBridge`), concatena los `chunk` en orden de `seq` (si falta uno → `HttpError('unreachable')`), llama a `onProgress(bytes)` y resuelve en `end`; traduce `errorCode`; `isOnline()` = `navigator.onLine` (sin red → `offline` antes de llamar)
- [X] T028 [P] Implementar `src/platform/windows/http.ts`: `getText` delega en `window.mytvNative.getText(url, 30000)` y convierte el rechazo en `HttpError`; `isOnline()` = `navigator.onLine`
- [X] T029 [P] Implementar `src/platform/webos/keys.ts`: `mapKey` según [research.md R-13](./research.md) — flechas 37–40, OK 13, Atrás 461, Reproducir 415, Pausa 19, Detener 413 (→ `'back'`, [contracts/ui-navigation.md §1](./contracts/ui-navigation.md)), Avance 417, Retroceso 412, Canal+ 33, Canal− 34, Información 457; `exit()` = `window.close()` (o `webOS.platformBack()`)
- [X] T030 [P] Implementar `src/platform/windows/keys.ts`: flechas, Intro = `'ok'`, **Esc = `'back'`**, botón "atrás" del ratón (evento `mouseup` con `button === 3`) = `'back'`, Espacio = `'playPause'`; **Retroceso NO es Atrás**; `exit()` = `window.mytvNative.quit()`
- [X] T031 Crear `src/platform/index.ts` con `getPlatform()`: `window.mytvNative` → Windows, `window.PalmSystem` → webOS, y una plataforma de desarrollo para el navegador de escritorio (fetch directo y teclas de Windows) solo para trabajar con el servidor simulado; `createPlayer` delega en `src/platform/webos/player.ts` y `src/platform/windows/player.ts`, que en esta tarea se crean como esqueletos que cumplen la interfaz `Player` y se completan en US2/US4
- [X] T032 Crear `src/core/xtream.ts` (parte base): `apiUrl(server, username, password, action?, params?)` → `{S}/player_api.php?username={U}&password={P}&action=…` con `encodeURIComponent`; `requestJson(platform, url, onProgress?)` que clasifica fallos en `AppError` con `ErrorType`: `offline` → `no_connection`, `timeout` → `server_timeout`, `unreachable`/HTTP ≥ 400 que no sea 401/403/respuesta no JSON → `server_unreachable`, HTTP 401/403 → `bad_credentials`; `toNum(v)` (número o texto con `Number(...)`; vacío o no numérico → `null`) y `toStr(v)` ([contracts/xtream-api.md §1 y §6](./contracts/xtream-api.md)); sin reintentos automáticos
- [X] T033 [P] Escribir `tests/unit/xtream-client.test.ts`: `apiUrl` codifica usuario y contraseña; `toNum("8")`, `toNum(8)`, `toNum("")`, `toNum("abc")`; clasificación de cada `HttpError` y de una respuesta no JSON con una plataforma simulada
- [X] T034 Implementar `src/app/nav/spatial.ts` (~150 líneas, research R-12): registro de **zonas** enfocables por pantalla (fila, rejilla, botones, menú) que trabajan sobre **índices**, no sobre el DOM completo; las flechas mueven el foco dentro de la zona y en el borde saltan a la zona vecina en esa dirección; los diálogos atrapan el foco; el elemento enfocado lleva la clase `is-focused` y se desplaza a la vista; recordar el último índice de cada zona; soporte de ratón (pasar por encima enfoca, clic = OK) para Windows
- [X] T035 Implementar `src/app/nav/keys.ts`: un único `keydown` global que pasa el evento por `platform.mapKey` y entrega la `AppKey` al diálogo abierto, si lo hay, o a la pantalla actual; mientras un campo de texto tiene el foco, las letras, Retroceso e Izquierda/Derecha editan el texto y solo Arriba/Abajo y Atrás/Esc salen del campo ([contracts/ui-navigation.md §1](./contracts/ui-navigation.md))
- [X] T036 Implementar `src/app/nav/router.ts`: pila de pantallas (`push`, `replace`, `back`, `resetTo`) con parámetros; al volver con Atrás se restaura la pantalla anterior **y el foco en el elemento desde el que se entró** (US2-6); Atrás en la pantalla de inicio llama a `platform.exit()` en webOS y no hace nada en Windows
- [X] T036b Crear `src/app/components/BackButton.tsx`: botón "← Atrás" arriba a la izquierda, enfocable y con clic, que equivale a la tecla Atrás (`router.back()`); el contenedor de pantallas de `src/app/nav/router.ts` lo pinta **solo en Windows** y en todas las pantallas salvo Inicio, Acceso, Carga y Reproductor (este lleva el suyo en `Controls`, T075); registrado como zona de `spatial.ts` (FR-030, [contracts/ui-navigation.md §1 y §3](./contracts/ui-navigation.md))
- [X] T037 [P] Crear `src/styles/app.css` base: variables CSS de colores y tamaños para 1920×1080, solo **flexbox** (sin Grid, sin `gap`, sin `sticky`; separación con márgenes), marco de foco `.is-focused` de **alto contraste siempre visible** (FR-029), tipografía legible a distancia, estilos de diálogo, botón, campo de texto e imagen genérica
- [X] T038 [P] Crear `src/app/components/Dialog.tsx`: diálogo modal que atrapa el foco con botones; variante `Confirm` con **"Cancelar" como foco inicial** y el botón de la acción ([contracts/ui-navigation.md §3](./contracts/ui-navigation.md))
- [X] T039 Crear `src/app/components/ErrorDialog.tsx` con `showError({type, messageKey, params, content?, onRetry?})`: muestra el texto traducido con "Aceptar" y, si hay `onRetry`, "Reintentar"; **es el único camino para mostrar errores y el que llama a `addError`** con el usuario de la sesión (o `null`) y la contraseña activa para el saneado (depende de T024, T038)
- [X] T040 [P] Crear `src/app/components/TextInput.tsx`: campo enfocable con etiqueta traducida; en webOS, al enfocarlo con OK se abre el teclado virtual del sistema (research R-12); tipo `password` opcional; respeta las reglas de teclado de T035
- [X] T041 Crear `src/main.tsx`: carga `polyfills`, obtiene la plataforma, aplica el idioma guardado, instala `nav/keys.ts` y monta con Preact el contenedor de pantallas de `router.ts` y la capa de diálogos en `#app`; pantalla inicial provisional: Acceso (US1 completa el arranque)
- [X] T042 [P] Crear `tools/mock-xtream.mjs` (Node, sin dependencias, puerto **8787**) y `tools/mock-data/catalog.json`: implementa `player_api.php` (estado de cuenta, las 6 acciones de catálogo, `get_vod_info`, `get_series_info`, `get_short_epg` con títulos en **Base64**) según [contracts/xtream-api.md](./contracts/xtream-api.md); datos de ejemplo con títulos acentuados ("Acción…", "Camión…", "Película…"), una categoría vacía, títulos sin carátula ni sinopsis, una serie con 2 temporadas, canales con y sin guía, y valores numéricos a veces como texto; **vuelve a leer `catalog.json` en cada petición** (para añadir o retirar títulos a mano, quickstart 6 y 45); `--titles N` genera N títulos sintéticos; `--media <fichero>` sirve un vídeo local en las URLs de reproducción (si no, 404); usuarios especiales de [quickstart.md §2](./quickstart.md): `demo/demo`, `demo/incorrecta` (auth 0), `caducada` (caducó el 01/12/2026), `porcaducar` (caduca en 5 días), `limite` (`active_cons = max_connections`, reproducción 403), `lento` (no responde nunca), `roto` (reproducción 404)

**Checkpoint**: spike superado (o plan B aplicado), `npm test` y `npm run typecheck` pasan, y `npm run dev:windows` abre una pantalla vacía navegable.

---

## Phase 3: User Story 1 – Acceder con mi cuenta y cargar el catálogo (Priority: P1) 🎯 MVP

**Goal**: pantalla de acceso, comprobación de la cuenta, descarga del catálogo, inicio con Películas / Series / Canales en directo por categorías, entrada directa con sesión guardada, "Actualizar contenido" y registro de errores desde el acceso.

**Independent Test**: abrir la app recién instalada, entrar con `demo/demo` contra el servidor simulado y ver los tres apartados con sus categorías y títulos; cerrar y abrir: entra directa. Ver [quickstart.md §4](./quickstart.md) filas 1–8.

### Tests for User Story 1 ⚠️

> Escribir primero y comprobar que fallan.

- [X] T043 [P] [US1] Escribir `tests/unit/server-url.test.ts`: `" proveedor.tv:8080/ "` → `http://proveedor.tv:8080`; conserva `https://`; quita barras finales y `player_api.php`/`get.php` pegados (con o sin parámetros); texto sin host → error "Revisa la dirección del servidor"
- [X] T044 [P] [US1] Escribir `tests/unit/xtream-mapping.test.ts`: clasificación de la cuenta (tabla de [contracts/xtream-api.md §1](./contracts/xtream-api.md): `auth=0` / cuerpo vacío / `[]` → `bad_credentials`; `status="Expired"` o `exp_date` pasado → `account_expired` con la fecha; `Banned`/`Disabled`/otro → `account_rejected`; `exp_date` nulo → sin caducidad); `liveFormat` = `'m3u8'` si está en `allowed_output_formats`, si no `'ts'`; mapeo de categorías y de canales/películas/series (respuesta que no es array → lista vacía; sin id o sin `name` → descartado; `stream_icon`/`cover` vacío → `null`; números como texto)
- [X] T045 [P] [US1] Escribir `tests/unit/catalog.test.ts`: `normalizeText("Acción")` = `"accion"`; categorías en el orden del proveedor; categorías vacías ocultas; título con `category_id` inexistente o nulo → categoría "Sin categoría" al final; películas/series por `addedAt` descendente y, sin fecha, alfabético (`localeCompare` en español); canales por `num`; `needsRefresh(fetchedAt, ahora)` verdadero a partir de 24 h; la instantánea solo se sustituye si las 6 descargas terminan bien

### Implementation for User Story 1

- [X] T046 [P] [US1] Implementar `src/core/server-url.ts` con `normalizeServer(input)` siguiendo los 4 pasos de [data-model.md](./data-model.md) (Account → Validación): quitar espacios exteriores; anteponer `http://` si no empieza por `http://` o `https://`; quitar barras finales y cualquier ruta `player_api.php` o `get.php`; "Debe quedar una URL válida con host; si no, 'Revisa la dirección del servidor'"
- [X] T047 [US1] Ampliar `src/core/xtream.ts` con `getAccountInfo(platform, server, user, pass)` → `{ status: 'active'|'expired'|'rejected'|'bad_credentials', expiresAt (ms | null, de exp_date en segundos), maxConnections, activeCons, liveFormat }` y las funciones de catálogo `getCategories(kind)`, `getLiveStreams()`, `getVodStreams()`, `getSeries()` que devuelven `Category` (`id`, `kind`, `name`, `order` = posición en la respuesta) y `CatalogItem` con los campos de la tabla de [data-model.md](./data-model.md) por tipo (`id`, `kind`, `name`, `search`, `categoryId`, `image`, `addedAt` de `added`/`last_modified`, `rating`, `ext` = `container_extension`, `num`, `epgId` = `epg_channel_id`)
- [X] T048 [P] [US1] Implementar `src/core/catalog-store.ts`: envoltorio propio de IndexedDB (~40 líneas, sin librerías) sobre la base `mytv`, almacén `catalog`, clave `accountId`: `loadSnapshot(accountId)`, `saveSnapshot(snapshot)`, `deleteSnapshot(accountId)`
- [X] T049 [US1] Implementar `src/core/session.ts`: `accountId = encodeURIComponent(normalizedServer + "|" + username)`; `Session` en `mytv.v1.session` con los campos de [data-model.md](./data-model.md) (`accountId`, `server`, `username`, `password` — solo aquí —, `expiresAt` ms | null, `status` `'active' | 'expired' | 'rejected'`, `maxConnections`, `liveFormat` `'m3u8' | 'ts'`); `AccountRecord[]` **sin contraseña** en `mytv.v1.accounts` (`id`, `server`, `username`, `lastLoginAt`); `login(platform, server, user, pass)`: valida que usuario y contraseña no estén vacíos (recortando espacios exteriores), normaliza el servidor, llama a `getAccountInfo` y, si es `active`, guarda sesión y cuenta; si no, lanza `AppError` (`bad_credentials`, `account_expired` con fecha, `account_rejected`); `getSession()`
- [X] T050 [US1] Implementar `src/core/catalog.ts`: `normalizeText` (minúsculas + `normalize('NFD')` + quitar diacríticos); `downloadCatalog(platform, session, onStep)` lanza las **6 peticiones en paralelo** y llama a `onStep(terminadas, 6)` con cada una; construye `CatalogSnapshot` (`accountId`, `fetchedAt`, `categories`, `live`, `movies`, `series`) y lo guarda **solo si las 6 terminan bien** (si alguna falla se conserva la anterior); ordenación (FR-011, FR-012); categoría "Sin categoría"/"Uncategorized" traducida al final; ocultar categorías vacías; índice en memoria por `kind:id`; `needsRefresh` (> 24 h, FR-013); `getCatalog()` con la instantánea cargada
- [X] T051 [P] [US1] Crear `src/app/components/Card.tsx`: tarjeta enfocable con imagen (carga diferida con `IntersectionObserver`; si falta o falla → imagen genérica), nombre, **tipo** (Película / Serie / Canal, traducido) y **nombre de la categoría del proveedor** (FR-010)
- [X] T052 [P] [US1] Crear `src/app/components/Row.tsx`: fila con título y tarjetas en horizontal **virtualizada** (solo pinta las tarjetas a ± 1 pantalla del foco), registrada como zona de `spatial.ts`; acción opcional "Ver todo" al final
- [X] T053 [P] [US1] Crear `src/app/components/ProgressBar.tsx`: barra de progreso horizontal (valor 0–1), usada en la carga y, más adelante, en Seguir viendo
- [X] T054 [US1] Añadir a `src/core/i18n/es.json` y `en.json` las claves de US1: pantalla de acceso (Servidor, Usuario, Contraseña, Entrar, Registro de errores), carga ("Cargando contenido…"), pestañas (Películas, Series, Canales en directo, Ajustes), tipos (Película, Serie, Canal), "Sin categoría", Ajustes ("Actualizar contenido"), registro de errores (título, campos, "Borrar registro", "No hay errores registrados", confirmación), "Revisa la dirección del servidor", "Escribe el usuario y la contraseña"
- [X] T055 [US1] Crear `src/app/screens/Login.tsx`: campos Servidor, Usuario y Contraseña (solo esos tres, FR-001) y botón Entrar; antes de llamar a `login`, si `normalizeServer` falla o el usuario o la contraseña están vacíos, se muestra el aviso debajo del campo afectado ("Revisa la dirección del servidor" / "Escribe el usuario y la contraseña"), el foco va a ese campo y **no** se llama a `showError`; al fallar, `showError` con el tipo correspondiente (con "Reintentar" en `no_connection`, `server_timeout` y `server_unreachable`) y **se conserva lo escrito en Servidor y Usuario** (US1-3); enlace "Registro de errores" que abre `ErrorLog` y, al volver con Atrás, mantiene lo escrito (US1-6); al acceder, `router.replace` a `Loading`
- [X] T056 [US1] Crear `src/app/screens/Loading.tsx`: llama a `downloadCatalog`, muestra `ProgressBar` que avanza con cada una de las 6 descargas terminadas y, al acabar, `router.resetTo('Home')`; si falla, `showError` con "Reintentar" (y "Aceptar" vuelve a la pantalla de origen: Acceso o Ajustes)
- [X] T057 [US1] Crear `src/app/screens/ErrorLog.tsx`: lista de `listErrors()` de la más reciente a la más antigua con fecha y hora (`formatDate` + `formatTime`), tipo traducido, usuario, contenido y mensaje; botón "Borrar registro" con `Confirm` → `clearErrors()`; vacía → "No hay errores registrados" (FR-034); navegable con el mando (lista con foco y desplazamiento)
- [X] T058 [US1] Crear `src/app/screens/Section.tsx` con parámetro `kind` (`'movie' | 'series' | 'live'`): una `Row` por categoría con títulos, en el orden del proveedor, sin categorías vacías (US2-1); filas virtualizadas en vertical (solo se pintan las filas visibles)
- [X] T059 [US1] Crear `src/app/screens/Home.tsx`: barra superior de pestañas enfocable [Películas | Series | Canales en directo | Ajustes] (US2 añade Todo y US3 Buscar) que muestra `Section` con el tipo elegido; Atrás aquí aplica la regla de salida de `router.ts`
- [X] T060 [US1] Crear `src/app/screens/Settings.tsx` con el botón "Actualizar contenido" (US1-5, FR-013): vuelve a descargar el catálogo mostrando `Loading` y, al terminar, vuelve a Ajustes con el catálogo nuevo; si falla, `showError` y se conserva el catálogo anterior
- [X] T061 [US1] Completar el arranque en `src/main.tsx`: sin sesión → `Login`; con sesión → cargar la instantánea desde IndexedDB e ir a `Home` (objetivo < 10 s, SC-002); si no hay instantánea → `Loading`; si `needsRefresh` → actualizar **en segundo plano y en silencio** (sin `showError` ni registro, FR-033) y repintar al terminar; la excepción de cuenta rechazada o caducada la añade T099
- [ ] T062 [US1] Validar con el servidor simulado (`npm run mock`) en `npm run dev:windows` las filas 1–8 de `specs/001-mytv-iptv-player/quickstart.md` §4 y corregir lo que falle

**Checkpoint**: US1 funciona sola: acceso, catálogo por tipo y categoría, sesión recordada, actualización manual y registro de errores desde el acceso.

---

## Phase 4: User Story 2 – Explorar el catálogo y reproducir con el mando (Priority: P1) 🎯 MVP

**Goal**: vista Todo, categoría completa, fichas de película y serie, reproductor (webOS `<video>` y Windows mpv) con controles, siguiente episodio, reconexión y errores de reproducción.

**Independent Test**: solo con el mando (o teclado), entrar en Películas, elegir una categoría, abrir una película, reproducirla y volver con Atrás; repetir con un episodio y con un canal. Ver [quickstart.md §4](./quickstart.md) filas 9–21.

### Tests for User Story 2 ⚠️

- [X] T063 [P] [US2] Escribir `tests/unit/xtream-detail.test.ts`: mapeo de `get_vod_info` a `MovieDetail` (`plot`, `year` de `releasedate`/`year`, `rating`, `cover` de `movie_image`/`cover_big`, `duration`, `genre`; campos ausentes → ausentes) y de `get_series_info` a `SeriesDetail` con `seasons` y episodios **ordenados por `episode_num`** (`Episode`: `id`, `seriesId`, `season`, `number`, `title`, `durationSec` number | null, `ext`); URLs de reproducción de [contracts/xtream-api.md §5](./contracts/xtream-api.md) para canal (`m3u8`/`ts`), película y episodio; `nextEpisode`: siguiente de la misma temporada, si es el último el primero de la temporada siguiente, si no hay → `null`
- [X] T064 [P] [US2] Ampliar `tests/unit/catalog.test.ts` con las filas resumen: películas y series recientes (por `addedAt` descendente, alfabético sin fecha) y canales en el orden del proveedor

### Implementation for User Story 2

- [X] T065 [US2] Ampliar `src/core/xtream.ts` con `getMovieDetail(id)`, `getSeriesDetail(id)` (tipos `MovieDetail`, `SeriesDetail`, `Season`, `Episode` de [data-model.md](./data-model.md)), `playUrl(session, item)` para canal/película/episodio (nunca se guarda en ningún sitio) y `nextEpisode(seriesDetail, episode)`
- [X] T066 [US2] Ampliar `src/core/catalog.ts` con `recentMovies(limit)`, `recentSeries(limit)` y `liveSummary(limit)` para las filas resumen de Todo (FR-011), con `limit` = 30
- [X] T067 [P] [US2] Crear `src/app/components/Grid.tsx`: rejilla de tarjetas **virtualizada** por filas (solo pinta las filas visibles ± 1 pantalla) con navegación por índices en `spatial.ts`
- [X] T068 [US2] Crear `src/app/screens/Category.tsx` (parámetros `kind`, `categoryId`): título de la categoría y `Grid` con todos sus títulos en el orden de FR-012; en `Section.tsx` el título de cada fila abre esta pantalla
- [X] T069 [US2] Añadir a `src/app/screens/Home.tsx` la pestaña **Todo** (primera y por defecto) con, en este orden, "Películas añadidas recientemente", "Series añadidas recientemente" y "Canales en directo", cada una con "Ver todo" que cambia a su pestaña (US2-2); dejar el hueco previsto para "Seguir viendo" y "Mi lista" arriba (US6)
- [X] T070 [US2] Hacer que OK en una tarjeta abra: película → `MovieDetail`; serie → `SeriesDetail`; canal → `Player` en directo, en `src/app/components/Card.tsx` (callback) y en las pantallas `Home.tsx`, `Section.tsx` y `Category.tsx`
- [X] T071 [P] [US2] Crear `src/app/screens/MovieDetail.tsx`: carátula, título, sinopsis, año y valoración **solo si existen** (sin huecos), tipo y categoría, botón "Reproducir" con foco inicial; si `getMovieDetail` falla, se muestra con los datos del catálogo y "Reproducir" sigue disponible, **sin registrar error** (salvo `auth = 0`, que trata T099) ([contracts/xtream-api.md §3](./contracts/xtream-api.md))
- [X] T072 [P] [US2] Crear `src/app/screens/SeriesDetail.tsx`: misma cabecera que la película, selector de temporadas y lista de episodios (número, título, duración) de la temporada elegida; OK en un episodio → `Player` (US2-5)
- [X] T073 [P] [US2] Implementar en `src/platform/webos/player.ts` la parte de reproducción de `Player` con `<video>` dentro de `host` ([contracts/platform-adapter.md §2.2](./contracts/platform-adapter.md)): `load` asigna `src` y aplica `startSec` en `loadedmetadata`; `play`, `pause`, `seek`, `currentSec`, `durationSec` (`null` en directo); eventos `playing`, `paused`, `time` (~1 s), `ended`, `stalled` (`waiting`/`stalled` sostenido **> 5 s** o `MEDIA_ERR_NETWORK`), `error` (`MEDIA_ERR_DECODE` / `MEDIA_ERR_SRC_NOT_SUPPORTED`); `destroy` quita el elemento y vacía `src`; pistas devuelven `[]` hasta US4
- [X] T074 [P] [US2] Implementar en `src/platform/windows/player.ts` la parte de reproducción de `Player` sobre `window.mytvNative.mpv` según la tabla de [contracts/platform-adapter.md §3.2](./contracts/platform-adapter.md): `mpv.start()` al crear, `loadfile <url> replace` con `start=<startSec>`, `set pause`, `seek <s> absolute`, `observe time-pos`/`duration`/`eof-reached`/`paused-for-cache`; `ended` con `eof-reached = true`; `stalled` con `paused-for-cache` > 5 s o `end-file` con error de red; `error` con `end-file` de error sin causa de red; `setVideoMode(true)` al crear y `setVideoMode(false)` + `mpv.stop()` en `destroy`; pistas devuelven `[]` hasta US4
- [X] T075 [P] [US2] Crear `src/app/player/Controls.tsx` ([contracts/ui-navigation.md §4](./contracts/ui-navigation.md)): botón "← Atrás", barra de progreso con tiempo actual / total (clic en la barra = ir a ese punto en Windows), botones retroceder 10 s, reproducir/pausa y avanzar 10 s; aparecen con cualquier tecla o movimiento del ratón y se ocultan tras **5 s**; hueco para el botón "Audio y subtítulos" (US4)
- [X] T076 [P] [US2] Crear `src/app/player/NextEpisode.tsx`: superposición "Siguiente episodio en 10 s" con cuenta atrás de 10 a 0 y "Atrás para cancelar"; a 0 llama a `onNext`, con Atrás a `onCancel`
- [X] T077 [P] [US2] Crear `src/app/player/Reconnecting.tsx`: superposición "Reconectando…" visible mientras dura el reintento
- [X] T078 [US2] Crear `src/app/screens/Player.tsx` con la máquina de estados de [data-model.md](./data-model.md) (Estado del reproductor) — `loading → playing ⇄ paused`, `reconnecting`, `countdown`, `failed`: crea el `Player` con `platform.createPlayer`, carga `playUrl`; teclas ([contracts/ui-navigation.md §1](./contracts/ui-navigation.md)): OK/Espacio/Reproducir/Pausa, Avance/Retroceso = ±30 s, Izquierda/Derecha con controles ocultos = ±10 s (US2-8), Atrás/Detener detienen y vuelven a la pantalla de origen (US2-7); fin de película o último episodio → volver (US2-10); fin de episodio con siguiente → `NextEpisode` → carga el siguiente o vuelve con Atrás (US2-9); `stalled` → "Reconectando…" y reintento **cada 5 s** desde la misma posición (en directo, sin posición) **durante 60 s**; si se recupera, no se registra nada; a los 60 s → `showError(playback_lost)` y volver; `error` → consulta una vez `getAccountInfo` (research R-08): `active_cons >= max_connections` → `showError(connection_limit)`, si no → `showError(not_playable)` con el nombre del contenido (nunca la URL), y volver; si la consulta no responde → flujo de reconexión (la rama de cuenta caducada/rechazada se añade en US5)
- [X] T079 [US2] Añadir a `src/core/i18n/es.json` y `en.json` las claves de US2: Todo, filas resumen, "Ver todo", Reproducir, Temporada, Episodio, duración, controles, "Siguiente episodio en {s} s", "Atrás para cancelar", "Reconectando…"
- [ ] T080 [US2] Validar con el servidor simulado (incluido `--media` con un vídeo local y `--titles 50000`) las filas 9–21 de `specs/001-mytv-iptv-player/quickstart.md` §4 en Windows y en la TV (`npm run package:webos` + `npm run install:webos`), y corregir lo que falle

**Checkpoint**: US1 + US2 = MVP: entrar, explorar, abrir fichas y reproducir en las dos plataformas.

---

## Phase 5: User Story 3 – Buscar contenido (Priority: P2)

**Goal**: buscador general (películas y series) y búsqueda dentro de un apartado o de una categoría, sin acentos ni mayúsculas.

**Independent Test**: buscar "camion" desde el buscador general y ver un título con "Camión"; repetir dentro de una categoría y ver solo resultados de ella. Ver [quickstart.md §4](./quickstart.md) filas 22–27.

### Tests for User Story 3 ⚠️

- [X] T081 [P] [US3] Escribir `tests/unit/search.test.ts`: "accion" encuentra "Acción", "CAMION" encuentra "Camión"; el ámbito general solo devuelve películas y series (nunca canales) agrupadas por tipo; ámbito de apartado (`movie`, `series` o `live`) y de categoría (`categoryId`) solo devuelven ese ámbito; texto vacío → sin resultados; 50 000 títulos en < 2 s en la máquina de pruebas

### Implementation for User Story 3

- [X] T082 [US3] Añadir `search(query, scope)` a `src/core/catalog.ts` (research R-11): normaliza la consulta con `normalizeText` y recorre linealmente con `indexOf` el campo `search`; `scope` = `{ kinds: ('movie'|'series'|'live')[], categoryId?: string }`; el buscador general usa `kinds: ['movie','series']` (FR-016)
- [X] T083 [US3] Crear `src/app/screens/Search.tsx` (parámetro `scope` y título del ámbito): `TextInput` con el teclado del sistema en webOS (US3-6); resultados que se actualizan **300 ms después de la última tecla** (FR-019), agrupados por tipo en `Row` (general) o en `Grid` (apartado/categoría); sin coincidencias → "No se han encontrado resultados" (US3-5); OK en un resultado sigue la regla de T070
- [X] T084 [US3] Añadir los accesos al buscador: pestaña "Buscar" (general) en `src/app/screens/Home.tsx`; "Buscar en Películas/Series/Canales en directo" al principio de `src/app/screens/Section.tsx`; "Buscar en esta categoría" en `src/app/screens/Category.tsx`
- [X] T085 [US3] Añadir a `src/core/i18n/es.json` y `en.json` las claves de US3: Buscar, "Buscar en {ámbito}", "Buscar en esta categoría", "No se han encontrado resultados", indicación del campo
- [ ] T086 [US3] Validar las filas 22–27 de `specs/001-mytv-iptv-player/quickstart.md` §4 (en la TV, el teclado en pantalla y SC-003 < 1 min) y corregir lo que falle

**Checkpoint**: la búsqueda funciona sola, sobre el catálogo de US1.

---

## Phase 6: User Story 4 – Elegir subtítulos e idioma del audio (Priority: P2)

**Goal**: menú "Audio y subtítulos" en el reproductor con las pistas disponibles, "Desactivados" y casos sin pistas.

**Independent Test**: reproducir un contenido con varias pistas de audio y subtítulos, cambiar el audio y activar subtítulos con el mando sin que el vídeo vuelva al principio. Ver [quickstart.md §4](./quickstart.md) filas 28–30.

### Tests for User Story 4 ⚠️

- [X] T087 [P] [US4] Escribir `tests/unit/track-labels.test.ts`: `trackLabel(language, index)` → nombre del idioma en el idioma de la app ("eng"/"en" → "Inglés" en español, "English" en inglés; "spa"/"es" → "Español"); sin idioma o desconocido → "Pista 1", "Pista 2"… traducido ([contracts/platform-adapter.md §1](./contracts/platform-adapter.md))

### Implementation for User Story 4

- [X] T088 [US4] Añadir `trackLabel` a `src/core/i18n/index.ts` y los nombres de idiomas habituales (códigos ISO 639-1 y 639-2) más las claves "Audio", "Subtítulos", "Audio y subtítulos", "Desactivados", "No hay subtítulos disponibles", "Pista {n}" a `src/core/i18n/es.json` y `en.json`
- [X] T089 [P] [US4] Completar en `src/platform/webos/player.ts` las pistas: `audioTracks()` desde `video.audioTracks`, `selectAudio(id)` activa esa pista y desactiva el resto; `textTracks()` desde `video.textTracks`, `selectText(id)` pone `mode = 'showing'` en la elegida y `'disabled'` en el resto, `selectText(null)` desactiva todas; evento `tracks` al cambiar las listas; sin volver al principio (FR-022)
- [X] T090 [P] [US4] Completar en `src/platform/windows/player.ts` las pistas: `observe track-list` filtrando `type` = `audio` / `sub`; `selectAudio(id)` = `set aid <id>`, `selectText(id)` = `set sid <id>`, `selectText(null)` = `set sid no`; evento `tracks` al cambiar `track-list`
- [X] T091 [US4] Crear `src/app/player/TracksMenu.tsx` ([contracts/ui-navigation.md §4](./contracts/ui-navigation.md)): dos columnas, Audio y Subtítulos, con la pista activa marcada; Subtítulos empieza por "Desactivados"; sin subtítulos → "No hay subtítulos disponibles"; un único audio → solo ese, marcado (US4-5); el foco inicial está en la pista activa para cambiar con **≤ 4 pulsaciones** (SC-006); Atrás cierra el menú sin parar el vídeo
- [X] T092 [US4] Integrar el menú en `src/app/player/Controls.tsx` (botón "Audio y subtítulos") y en `src/app/screens/Player.tsx` (abre/cierra el menú, refresca las listas con el evento `tracks`, mantiene la posición)
- [ ] T093 [US4] Validar las filas 28–30 de `specs/001-mytv-iptv-player/quickstart.md` §4 en Windows y en la TV; si en la TV no aparecen subtítulos incrustados en MKV (riesgo de research R-06), anotarlo para avisar al usuario y corregir el resto

**Checkpoint**: audio y subtítulos funcionan sobre el reproductor de US2.

---

## Phase 7: User Story 5 – Gestionar la cuenta: caducidad, actualización y cierre de sesión (Priority: P2)

**Goal**: Ajustes con datos de la cuenta, idioma, registro de errores y cierre de sesión; aviso de caducidad; vuelta al acceso si la cuenta caduca o se rechaza.

**Independent Test**: abrir Ajustes y ver usuario, servidor y caducidad; cerrar sesión y volver al acceso; entrar con `caducada` y ver el mensaje. Ver [quickstart.md §4](./quickstart.md) filas 31–39.

### Tests for User Story 5 ⚠️

- [X] T094 [P] [US5] Escribir `tests/unit/session.test.ts`: `accountId` igual para la misma pareja servidor + usuario y distinto si cambia uno; `shouldWarnExpiry(expiresAt, ahora)` verdadero solo si `expiresAt - ahora ≤ 7 días` y `> 0`; `dismissExpiryWarning()` no escribe nada en `localStorage`; `logout()` borra `mytv.v1.session` (y con ella la contraseña) pero conserva `mytv.v1.accounts`, `mytv.v1.prefs`, `mytv.v1.errorlog` y `mytv.v1.acc.<accountId>.*`; `invalidateSession('expired' | 'rejected')` conserva los mismos datos; ningún `AccountRecord` guarda contraseña

### Implementation for User Story 5

- [X] T095 [US5] Ampliar `src/core/session.ts` con `checkAccount(platform)` (estado actual con `getAccountInfo`; si `expiresAt` local ya pasó, `expired` sin consultar), `shouldWarnExpiry`, `dismissExpiryWarning()` (marca en una variable en memoria del módulo que el aviso se cerró en esta apertura; no se guarda), `logout()` e `invalidateSession(reason)` según las transiciones de estado de [data-model.md](./data-model.md) (se conservan Mi lista, Seguir viendo, idioma y registro)
- [X] T096 [P] [US5] Crear `src/app/components/Banner.tsx`: aviso de caducidad con la fecha (`formatDate`) y botón "Cerrar" enfocable (FR-006)
- [X] T097 [US5] Crear en `src/app/nav/router.ts` (o un módulo pequeño junto a él) `handleAccountInvalid(reason, expiresAt)`: `showError` con "Tu servicio caducó el {fecha}" (`account_expired`) o "El proveedor ha rechazado tus credenciales" (`account_rejected`), `invalidateSession` y, al aceptar, `router.resetTo('Login')` (US5-3, FR-007)
- [X] T098 [US5] Completar el arranque con sesión en `src/main.tsx`: tras mostrar Inicio, `checkAccount` en paralelo; caducada/rechazada → `handleAccountInvalid`; sin red → `showError(no_connection)` con "Reintentar" sin cerrar la app (edge case); servidor sin respuesta → `showError(server_timeout)` con "Reintentar"; si `shouldWarnExpiry` → `Banner` en `Home.tsx`
- [X] T099 [US5] Añadir la rama de cuenta caducada/rechazada a la consulta R-08 de `src/app/screens/Player.tsx` (`auth = 0`, `status` ≠ `Active` o `exp_date` pasado → detener la reproducción y `handleAccountInvalid`) y tratar cualquier respuesta de la API con `auth = 0` durante la sesión como `account_rejected` en `src/core/xtream.ts`, que llega a `handleAccountInvalid` desde la ficha (T071), la actualización manual (T060) y **también la automática en segundo plano** (T061); cualquier otro fallo de la ficha o de la actualización automática sigue siendo silencioso (FR-033)
- [X] T100 [US5] Completar `src/app/screens/Settings.tsx`: usuario, servidor y fecha de caducidad (o "Sin caducidad"); "Actualizar contenido" (ya existente); selector de idioma Español / English que llama a `setLanguage` y repinta **todas** las pantallas al momento (US5-8); "Registro de errores" → `ErrorLog`; "Cerrar sesión" con `Confirm` → `logout()` y `router.resetTo('Login')` con los campos vacíos (US5-5)
- [X] T101 [US5] Añadir a `src/core/i18n/es.json` y `en.json` las claves de US5: Ajustes (Cuenta, Usuario, Servidor, Caduca el, Sin caducidad, Idioma, Español, English, Cerrar sesión, confirmación de cierre), aviso "Tu servicio caduca el {fecha}"
- [X] T102 [US5] Revisar `src/app/` y `src/core/` en busca de textos visibles escritos en el código (no traducidos) y moverlos a `src/core/i18n/es.json` / `en.json`; poner `document.documentElement.lang` según el idioma en `src/core/i18n/index.ts` (SC-008)
- [ ] T103 [US5] Validar las filas 31–39 de `specs/001-mytv-iptv-player/quickstart.md` §4 con los usuarios `porcaducar` y `caducada` del servidor simulado y corregir lo que falle (la fila 34 sobre Mi lista y Seguir viendo se completa tras US6)

**Checkpoint**: gestión de la cuenta, idioma y registro de errores completos.

---

## Phase 8: User Story 6 – Seguir viendo y Mi lista (Priority: P3)

**Goal**: progreso de visionado por cuenta con continuación y episodio siguiente; Mi lista por cuenta para películas, series y canales; filas en Todo.

**Independent Test**: ver 10 minutos de una película, salir y continuarla desde "Seguir viendo"; añadir un título a Mi lista, cerrar y abrir la app y verlo. Ver [quickstart.md §4](./quickstart.md) filas 40–45.

### Tests for User Story 6 ⚠️

- [X] T104 [P] [US6] Escribir `tests/unit/progress.test.ts` con las reglas de [data-model.md](./data-model.md) (WatchProgress): no se guarda si `positionSec < 10`; `positionSec / durationSec > 0,95` → se elimina y, si es un episodio con siguiente, se crea la entrada del siguiente con `positionSec = 0` y `updatedAt = ahora`; una sola entrada por `seriesId`; orden por `updatedAt` descendente; datos separados por cuenta; `prune` elimina las películas/series que ya no existen
- [X] T105 [P] [US6] Escribir `tests/unit/mylist.test.ts`: único por (`kind`, `itemId`); añadir dos veces no duplica; quitar; orden del más reciente al más antiguo; separado por cuenta (otra cuenta empieza vacía y la primera conserva los suyos, FR-027); `prune` elimina los que ya no existen

### Implementation for User Story 6

- [X] T106 [P] [US6] Implementar `src/core/progress.ts` en `mytv.v1.acc.<accountId>.progress` con `WatchProgress` de [data-model.md](./data-model.md) (`key` = `movie:<id>` o `episode:<id>`, `kind` `'movie' | 'episode'`, `itemId`, `seriesId` string | null, `season`/`episode` number | null, `title`, `image` string | null, `ext`, `positionSec`, `durationSec`, `updatedAt` ms): `saveProgress`, `getProgress(key)`, `listProgress()` (por `updatedAt` descendente), `markFinished(entry, next?)`, `prune(catalog)`; los canales no tienen progreso
- [X] T107 [P] [US6] Implementar `src/core/mylist.ts` en `mytv.v1.acc.<accountId>.mylist` con `MyListItem` (`kind` `'movie' | 'series' | 'live'`, `itemId`, `addedAt` ms): `has`, `toggle`, `list()` (del más reciente al más antiguo), `prune(catalog)`
- [X] T108 [US6] Llamar a `progress.prune` y `mylist.prune` en `src/core/catalog.ts` cada vez que se guarda una instantánea nueva (actualización manual y automática), sin errores si faltan títulos (US6-6)
- [X] T109 [US6] En `src/app/screens/Player.tsx`, para películas y episodios: guardar el progreso **cada 10 s** y al salir del reproductor; al terminar o superar el 95 % llamar a `markFinished` con el episodio siguiente (`nextEpisode`); al abrir con progreso guardado, `load` con `startSec = positionSec` (SC-007)
- [X] T110 [US6] En `src/app/screens/Home.tsx` (pestaña Todo), añadir arriba las filas "Seguir viendo" (tarjetas con `ProgressBar` del avance; OK reproduce desde el punto guardado) y "Mi lista", **solo si tienen algún elemento** (FR-011); se refrescan al volver a Inicio
- [X] T111 [US6] En `src/app/screens/MovieDetail.tsx` y `src/app/screens/SeriesDetail.tsx`, añadir el botón "Añadir a Mi lista" / "Quitar de Mi lista" (US6-4) y, si hay progreso, "Continuar" (película) o el episodio pendiente marcado (serie)
- [X] T112 [US6] Crear `src/app/components/ChannelPanel.tsx` y `src/app/screens/ChannelGuide.tsx` (base): en los listados de canales (`Section.tsx` y `Category.tsx` con `kind = 'live'`), un panel superior muestra el último canal enfocado (logotipo, nombre, categoría) con el botón "Programación" (se llega con Arriba desde la primera fila), que abre `ChannelGuide` con nombre, logotipo, categoría, "Ver" (→ `Player` en directo) y "Añadir a Mi lista" / "Quitar de Mi lista" ([contracts/ui-navigation.md §2](./contracts/ui-navigation.md): en canales, Mi lista se gestiona desde su guía); US7 añade la programación
- [X] T113 [US6] Añadir a `src/core/i18n/es.json` y `en.json` las claves de US6: "Seguir viendo", "Mi lista", "Añadir a Mi lista", "Quitar de Mi lista", "Continuar", "Programación", "Ver"
- [ ] T114 [US6] Validar las filas 40–45 de `specs/001-mytv-iptv-player/quickstart.md` §4 y la fila 34 pendiente de US5 (Mi lista y Seguir viendo por cuenta), y corregir lo que falle

**Checkpoint**: Seguir viendo y Mi lista funcionan y se conservan por cuenta.

---

## Phase 9: User Story 7 – Guía de TV de los canales en directo (Priority: P3)

**Goal**: programa actual y siguiente en los listados y en el reproductor, programación de las próximas horas y cambio de canal con Arriba/Abajo o Canal±.

**Independent Test**: en Canales en directo, un canal con guía muestra el programa actual y el siguiente con su hora; en reproducción, Arriba/Abajo cambia de canal dentro de la categoría. Ver [quickstart.md §4](./quickstart.md) filas 46–50.

### Tests for User Story 7 ⚠️

- [X] T115 [P] [US7] Escribir `tests/unit/epg.test.ts`: decodificación de títulos **Base64 UTF-8** (con acentos); `start`/`end` en ms desde `start_timestamp`/`stop_timestamp` en segundos; "actual" = `start ≤ ahora < end`; "siguiente" = el primero con `start ≥ end` del actual; lista vacía o fallo → sin programas (sin lanzar); caché de **15 minutos** por canal; `nextChannel(lista, actual, +1/-1)` con vuelta al principio y al final (US7-5)

### Implementation for User Story 7

- [X] T116 [US7] Implementar `src/core/epg.ts`: `getShortEpg(platform, session, streamId)` con `action=get_short_epg&stream_id={id}&limit=10` ([contracts/xtream-api.md §4](./contracts/xtream-api.md)) → `EpgProgram[]` (`channelId`, `title` decodificado, `start`, `end` en ms); caché en memoria 15 min por canal; `currentAndNext(programs, ahora)`; los fallos **nunca** llaman a `showError` ni se registran (FR-033); y `nextChannel(channels, currentId, dir)` sobre los canales de la misma categoría en el orden del listado
- [X] T117 [P] [US7] Crear `src/app/player/LiveInfo.tsx`: nombre del canal, programa actual (hora inicio–fin) y siguiente, o "Sin información de programación"; opcionalmente el botón "Audio y subtítulos"
- [X] T118 [US7] Mostrar `LiveInfo` en `src/app/components/ChannelPanel.tsx` para el canal enfocado (carga la guía con una espera de 300 ms tras mover el foco para no saturar al proveedor) (US7-1, US7-3)
- [X] T119 [US7] Añadir a `src/app/screens/ChannelGuide.tsx` la lista de programas de las próximas horas con su hora de inicio (US7-2), o "Sin información de programación" (el canal se puede ver igualmente, US7-3)
- [X] T120 [US7] En `src/app/screens/Player.tsx`, para directo: al entrar o cambiar de canal, `LiveInfo` como banner durante **4 s**; OK o Información lo vuelve a mostrar con el botón "Audio y subtítulos" (US7-4); Arriba/Abajo, Canal+/Canal− en la TV y flechas Arriba/Abajo en Windows pasan al canal siguiente/anterior de la misma categoría con `nextChannel` (con vuelta al principio/final) recargando en el mismo reproductor (`loadfile` en mpv) (FR-021b, US7-5)
- [X] T121 [US7] Añadir a `src/core/i18n/es.json` y `en.json` las claves de US7: "Ahora", "A continuación", "Sin información de programación", "Programación de {canal}"
- [ ] T122 [US7] Validar las filas 46–50 de `specs/001-mytv-iptv-player/quickstart.md` §4 en la TV (con Canal±) y en Windows, y corregir lo que falle

**Checkpoint**: todas las historias funcionan por separado y juntas.

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: empaquetado, guías de instalación, auditorías de compatibilidad, privacidad e idioma, y validación completa.

- [X] T123 [P] Crear `windows/electron-builder.yml`: `appId: com.mytv.app`, `productName: MyTv`, instalador **NSIS de un clic** con nombre `MyTv-Setup-${version}.exe` en `out/`, ficheros `windows/main.js`, `windows/preload.js`, `windows/mpv.js` y `dist-windows/`, y `extraResources` con `windows/resources/mpv/` → `resources/mpv/`; sin firma de código (research R-16); comprobar `npm run package:windows`
- [X] T124 [P] Comprobar `npm run package:webos`: el `.ipk` `out/com.mytv.app_1.0.0_all.ipk` incluye la app de `dist-webos/` y el servicio `webos/service/`; ajustar `tools/build.mjs` y los scripts de `package.json` si hace falta; instalar con `npm run install:webos` y abrir en la TV
- [X] T125 [P] Crear `docs/instalacion-windows.md` en español para alguien sin conocimientos técnicos: descargar `MyTv-Setup-1.0.0.exe`, ejecutarlo, aviso de SmartScreen ("Más información" → "Ejecutar de todas formas"), abrir MyTv, desinstalar; objetivo < 5 min (FR-032, SC-009)
- [X] T126 [P] Completar el paso 5 de `docs/instalacion-lg-webos.md` con el nombre real del archivo (`com.mytv.app_1.0.0_all.ipk`) y los comandos exactos, y quitar la nota "Estado de esta guía" del principio (FR-032)
- [X] T127 Auditoría de compatibilidad con Chromium 53 en `src/styles/app.css` y `dist-webos/app.js`: sin `display: grid`, `gap` ni `position: sticky`; sin `type="module"`; sin `AbortController`, `ResizeObserver` ni `structuredClone`; la sintaxis de `app.js` compilado corresponde a `chrome53` (research R-02)
- [X] T128 Auditoría de privacidad (FR-004, FR-035, Principio V) en `src/`, `webos/service/index.js` y `windows/`: ningún `console.*` ni log escribe URLs o la contraseña; las URLs de reproducción no se guardan en ningún almacenamiento; no hay credenciales en el repositorio (`git grep` del usuario y servidor de `.env.local`); el registro de errores no contiene URLs
- [ ] T129 Prueba de rendimiento con `npm run mock -- --titles 50000` en la TV: moverse por filas y categorías < 0,5 s por pulsación (SC-010), búsqueda < 2 s (SC-004), arranque con sesión < 10 s (SC-002); si no se cumple, ajustar la virtualización en `src/app/components/Row.tsx` y `src/app/components/Grid.tsx`
- [ ] T130 Validación completa de `specs/001-mytv-iptv-player/quickstart.md` §4 (filas 1–52) en la TV con el mando y en Windows con teclado y con ratón, con la cuenta real y el servidor simulado, y revisión final contra la tabla "Constitution Check" de `specs/001-mytv-iptv-player/plan.md` (sin funcionalidad fuera de la spec)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sin dependencias.
- **Foundational (Phase 2)**: depende de Setup. **2A (spike) va primero**: si el spike obliga al plan B de R-05, cambian `windows/*.js`, `src/platform/windows/*` y el contrato antes de seguir. Bloquea todas las historias.
- **US1 (Phase 3)**: depende de Foundational.
- **US2 (Phase 4)**: depende de US1 (necesita catálogo, `Home`, `Section`, `Card`, `Row`).
- **US3 (Phase 5)**: depende de US1 (catálogo y `Home`/`Section`); se integra con `Category` de US2 (T084), y puede empezar en paralelo a US2 dejando ese acceso para el final.
- **US4 (Phase 6)**: depende de US2 (reproductor).
- **US5 (Phase 7)**: depende de US1 (sesión, `Settings`, `ErrorLog`); T099 depende de US2 (`Player.tsx`).
- **US6 (Phase 8)**: depende de US2 (reproductor, fichas, vista Todo).
- **US7 (Phase 9)**: depende de US2 (reproductor en directo) y de T112 de US6 (`ChannelPanel`/`ChannelGuide` base).
- **Polish (Phase 10)**: depende de todas las historias.

### User Story Dependencies (orden recomendado, plan.md)

```text
Setup → Foundational (spike → base) → US1 → US2  ══ MVP
                                        ├─▶ US3
                                        ├─▶ US4 (tras US2)
                                        ├─▶ US5 (T099 tras US2)
                                        └─▶ US6 (tras US2) → US7
                                                              └─▶ Polish
```

### Within Each User Story

- Las pruebas de `src/core/` se escriben primero y deben fallar.
- `src/core/` (lógica) antes que `src/platform/` y `src/app/` (interfaz).
- Componentes antes que pantallas; pantallas antes que la integración en `main.tsx`/`Player.tsx`.
- Claves de i18n en la misma historia que las pantallas que las usan.
- La historia termina con su validación en quickstart.md.

### Parallel Opportunities

- Setup: T002, T003, T004, T006, T007, T008 a la vez.
- Spike: T010 y T012 a la vez; T015 y T016 a la vez (tras T011 y T014).
- Base: T018, T019, T020, T021, T023, T025 a la vez; T027–T030 a la vez (tras T026); T037, T038, T040 y T042 a la vez.
- US1: T043–T045 (pruebas), luego T046, T048, T051, T052, T053 a la vez.
- US2: T063–T064; T067, T071, T072, T073, T074, T075, T076, T077 a la vez (tras T065).
- US4: T089 y T090 a la vez.
- US6: T104–T105; T106 y T107 a la vez.
- Polish: T123–T126 a la vez.
- Con más de una persona: tras el MVP, US3, US4 y US5 pueden ir en paralelo (tocan ficheros distintos salvo `Player.tsx`, que comparten US4 T092 y US5 T099: hacerlas en serie).

---

## Parallel Example: User Story 1

```text
# Pruebas de US1 a la vez:
Task: "Escribir tests/unit/server-url.test.ts"
Task: "Escribir tests/unit/xtream-mapping.test.ts"
Task: "Escribir tests/unit/catalog.test.ts"

# Piezas independientes de US1 a la vez:
Task: "Implementar src/core/server-url.ts"
Task: "Implementar src/core/catalog-store.ts"
Task: "Crear src/app/components/Card.tsx"
Task: "Crear src/app/components/Row.tsx"
Task: "Crear src/app/components/ProgressBar.tsx"
```

## Parallel Example: User Story 2

```text
# Tras T065 (fichas y URLs en xtream.ts):
Task: "Implementar la reproducción en src/platform/webos/player.ts"
Task: "Implementar la reproducción en src/platform/windows/player.ts"
Task: "Crear src/app/screens/MovieDetail.tsx"
Task: "Crear src/app/screens/SeriesDetail.tsx"
Task: "Crear src/app/player/Controls.tsx"
Task: "Crear src/app/player/NextEpisode.tsx"
Task: "Crear src/app/player/Reconnecting.tsx"
```

---

## Implementation Strategy

### MVP First (US1 + US2)

1. Phase 1: Setup.
2. Phase 2: Foundational — **primero el spike** en la TV y en Windows; no seguir si falla sin aplicar el plan B.
3. Phase 3: US1 → validar filas 1–8 de quickstart.md.
4. Phase 4: US2 → validar filas 9–21.
5. **PARAR Y VALIDAR**: el MVP (entrar, explorar, reproducir) funciona en las dos plataformas.

### Incremental Delivery

1. Setup + Foundational → base lista.
2. US1 + US2 → MVP instalable en la TV y en Windows.
3. US3 (búsqueda) → validar → entregar.
4. US4 (audio y subtítulos) → validar → entregar.
5. US5 (cuenta, idioma, registro) → validar → entregar.
6. US6 (Seguir viendo, Mi lista) → validar → entregar.
7. US7 (guía de TV) → validar → entregar.
8. Polish: instaladores, guías y validación completa.

---

## Notes

- [P] = ficheros distintos y sin dependencias pendientes.
- [USn] relaciona la tarea con su historia para la trazabilidad.
- Hacer commit tras cada tarea o grupo lógico.
- Parar en cada checkpoint para validar la historia por separado.
- Nunca escribir credenciales reales en el código ni en los tests: usar el servidor simulado o `.env.local` (ignorado por git).
