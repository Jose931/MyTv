---

description: "Lista de tareas de la feature 002: instalador de escritorio y actualización automática al iniciar"
---

# Tasks: MyTv – Instalador de escritorio y actualización automática al iniciar

**Input**: Documentos de diseño en `specs/002-desktop-installer-autoupdate/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/update-bridge.md](./contracts/update-bridge.md), [contracts/installer-release.md](./contracts/installer-release.md), [quickstart.md](./quickstart.md)

**Tests**: la spec no pide TDD. Solo se incluyen las pruebas que fija el plan (U-11): Vitest para `src/core/update.ts` y la prueba de paridad ES/EN que ya existe. El resto se valida a mano con [quickstart.md](./quickstart.md).

**Organization**: las tareas se agrupan por historia de usuario para poder implementarlas y probarlas por separado.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: se puede hacer en paralelo (ficheros distintos, sin dependencias pendientes)
- **[Story]**: historia de usuario a la que pertenece (US1, US2, US3, US4)
- Cada descripción indica la ruta exacta del fichero

## Path Conventions

Proyecto único (el de la spec 001), rutas desde la raíz del repositorio:

- Interfaz (Preact + TypeScript): `src/`
- Proceso principal de Electron y empaquetado: `windows/`, `windows/build/`
- Herramientas: `tools/`
- Pruebas: `tests/unit/`
- Guías: `docs/`
- **No se toca nada de `webos/`** (la TV está fuera de alcance).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: dependencias nuevas, icono y versión de la app disponibles para el resto de fases.

- [X] T001 Añadir `electron-updater` a `dependencies` y `rcedit` a `devDependencies` con `npm install electron-updater` y `npm install -D rcedit`; comprobar que quedan en `package.json` y `package-lock.json` y que `"name": "mytv"` y `"version": "1.0.0"` no cambian (U-01, U-08)
- [X] T002 Añadir a `package.json` una clave `"//": "No cambiar \"name\": decide la carpeta de datos %APPDATA%\\mytv. Cambiarlo perdería los datos del usuario en la siguiente actualización (spec 002, data-model §4)."` (plan, Riesgos conocidos; U-07)
- [X] T003 [P] Crear `tools/make-ico.mjs` (Node, sin dependencias): lee `assets/logo/mytv-icon-{16,32,48,64,128,256}.png` y escribe `windows/build/icon.ico` metiendo cada PNG tal cual como una entrada (cabecera `ICONDIR`, 6 `ICONDIRENTRY` con el tamaño leído de la cabecera IHDR, donde 256 se escribe como 0, y después los bytes de cada PNG). Si existe `assets/logo/mytv-icon.ico`, lo copia a `windows/build/icon.ico` en lugar de generarlo. Comentario de cabecera en español con el uso: `node tools/make-ico.mjs` (U-08, FR-029). Si el spike (T020, punto 1) muestra que NSIS o `rcedit` no aceptan las entradas PNG pequeñas, guardar las de 16 a 128 px como mapa de bits de 32 bits con transparencia y anotarlo en U-08
- [X] T004 Ejecutar `node tools/make-ico.mjs`, comprobar que `windows/build/icon.ico` tiene 6 entradas (16, 32, 48, 64, 128, 256) y se ve bien en el Explorador de Windows, y añadirlo al repositorio (el `.ico` se versiona) (depende de T003)
- [X] T005 [P] Crear `tools/after-pack.cjs`: hook `afterPack` de electron-builder que, si `context.electronPlatformName === 'win32'`, ejecuta `rcedit` sobre `path.join(context.appOutDir, 'MyTv.exe')` con `icon: windows/build/icon.ico` (ruta absoluta desde la raíz), `file-version` y `product-version` = `context.packager.appInfo.version`, y `version-string` con `ProductName: 'MyTv'`, `FileDescription: 'MyTv'`, `OriginalFilename: 'MyTv.exe'`. Aceptar las dos formas de exportación de `rcedit` (`require('rcedit')` como función o `require('rcedit').rcedit`). Comentario de cabecera en español explicando que sustituye a `signAndEditExecutable`, desactivado porque winCodeSign no se descomprime sin administrador (U-08, FR-003, FR-004)
- [X] T006 [P] En `tools/build.mjs`, leer `version` de `package.json` y añadir `__APP_VERSION__: JSON.stringify(version)` al `define` de `common` (todas las plataformas, para que el build de webOS siga compilando) (U-09)
- [X] T007 [P] Crear `src/globals.d.ts` con `declare const __APP_VERSION__: string;` y añadir `define: { __APP_VERSION__: JSON.stringify('0.0.0-test') }` a `vitest.config.ts` para que las pruebas que importen código que la use no fallen (U-09)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: tipos, textos y navegación compartidos por US1, US2 y US3.

**⚠️ CRITICAL**: no empezar ninguna historia hasta terminar esta fase.

- [X] T008 [P] En `src/platform/types.ts`, añadir y exportar exactamente los tipos de [contracts/update-bridge.md](./contracts/update-bridge.md) §1: `UpdateCheck = { status: 'none' } | { status: 'available'; version: string }`, `UpdateResult = 'installing' | 'cancelled' | 'failed'`, interfaz `Updater { check(): Promise<UpdateCheck>; download(onProgress: (percent: number) => void): Promise<UpdateResult>; cancel(): void; onInstallFailed(cb: () => void): () => void }` (este último cubre la regla "si `quitAndInstall` lanza error → `update:failed`" de §3), con comentarios JSDoc del contrato ("Nunca falla: cualquier error, falta de red o más de 10 s → { status: 'none' }"), y el campo opcional `updates?: Updater` en `Platform` (en webOS queda `undefined`)
- [X] T009 [P] En `src/platform/windows/http.ts`, ampliar la interfaz `MytvNative` con `updates?: { check(): Promise<UpdateCheck>; download(onProgress: (percent: number) => void): Promise<UpdateResult>; cancel(): void; onFailed(cb: () => void): () => void }` importando los tipos de `src/platform/types.ts`
- [X] T010 [P] Añadir las claves nuevas a `src/core/i18n/es.json` y `src/core/i18n/en.json` con estos textos exactos: `update.title` = "Actualizando a la versión {version}…" / "Updating to version {version}…"; `update.installing` = "Instalando…" / "Installing…"; `update.skip` = "Omitir" / "Skip"; `update.failed` = "No se ha podido actualizar. Se abrirá la versión actual." / "The update could not be completed. The current version will open."; `settings.version` = "Versión {version}" / "Version {version}". Ejecutar `npm test -- i18n` para comprobar la paridad (FR-020, FR-021, Principio II)
- [X] T011 [P] En `src/app/nav/router.ts`, añadir `'Updating'` al tipo `ScreenName`; en `src/app/App.tsx`, añadir `'Updating'` a `NO_BACK_BUTTON` (la pantalla no tiene "← Atrás", contrato §5). El `case 'Updating'` del `switch` se añade en T030

**Checkpoint**: `npm run typecheck` y `npm test` pasan; ya se pueden empezar las historias.

---

## Phase 3: User Story 1 - Instalar MyTv en Windows y abrirla desde el escritorio (Priority: P1) 🎯 MVP

**Goal**: instalador asistido (idioma ES/EN, carpeta elegible sin administrador, casilla "Abrir MyTv"), accesos directos y ventana con el logo, versión en Ajustes y desinstalador que pregunta si borrar los datos.

**Independent Test**: en un Windows sin MyTv, ejecutar `out/MyTv-Setup-1.0.0.exe`, seguir el asistente y abrir la app desde el icono del escritorio ([quickstart.md](./quickstart.md) §4.1 y §4.5).

### Implementation for User Story 1

- [X] T012 [US1] En `windows/electron-builder.yml`, bloque `win`: añadir `icon: windows/build/icon.ico` y mantener `signAndEditExecutable: false`; a nivel raíz añadir `afterPack: tools/after-pack.cjs`. Actualizar el comentario de cabecera: ya no es "NSIS de un clic" sino asistente (U-05, U-08)
- [X] T013 [US1] En `windows/electron-builder.yml`, sustituir el bloque `nsis` por: `oneClick: false`, `perMachine: false`, `allowToChangeInstallationDirectory: true`, `allowElevation: false`, `multiLanguageInstaller: true`, `installerLanguages: [es_ES, en_US]`, `language: "3082"`, `runAfterFinish: true`, `createDesktopShortcut: always`, `createStartMenuShortcut: true`, `shortcutName: MyTv`, `deleteAppDataOnUninstall: false`, `installerIcon: windows/build/icon.ico`, `uninstallerIcon: windows/build/icon.ico`, `include: windows/build/installer.nsh` y conservar `artifactName: MyTv-Setup-${version}.${ext}`. Mantener `appId: com.mytv.app` y `productName: MyTv` sin cambios (U-05, FR-002, FR-003, FR-005, FR-025) **Nota del spike**: se añadió también `displayLanguageSelector: true` (sin él no hay selector de idioma); ver research.md U-12.
- [X] T014 [US1] Crear `windows/build/installer.nsh` con los `LangString` de [contracts/installer-release.md](./contracts/installer-release.md) §1 para `${LANG_SPANISH}` y `${LANG_ENGLISH}`, con estos textos exactos: `mytvOpen` = "Abrir MyTv" / "Open MyTv"; `mytvDirNotWritable` = "No se puede instalar en esta carpeta sin permisos de administrador. Elige otra carpeta." / "MyTv cannot be installed in this folder without administrator permissions. Please choose another folder."; `mytvDeleteData` = "¿Borrar también tus datos (cuenta, Mi lista, Seguir viendo y preferencias)?" / "Also delete your data (account, My list, Continue watching and preferences)?". Guardar el fichero en UTF-8 con BOM para que NSIS muestre bien los acentos. Comentarios en español **Nota del spike**: el español de electron-builder es `${LANG_SPANISHINTERNATIONAL}` y los `LangString` van en `customHeader`; ver research.md U-12.
- [X] T015 [US1] En `windows/build/installer.nsh`, añadir la macro `preInit` que fija español (`3082`) como idioma preseleccionado del selector aunque Windows esté en inglés, y `!define MUI_FINISHPAGE_RUN_TEXT "$(mytvOpen)"` para la casilla final, marcada por defecto (U-05, FR-005, FR-025)
- [X] T016 [US1] En `windows/build/installer.nsh`, añadir la macro `customPageAfterChangeDir` (U-06): tras la página de carpeta, intentar crear `$INSTDIR` y un fichero de prueba dentro (`ClearErrors` / `CreateDirectory` / `FileOpen ... w`); si hay error, `MessageBox MB_OK|MB_ICONEXCLAMATION "$(mytvDirNotWritable)"` y `Abort` para volver a la página de carpeta; si no, borrar el fichero de prueba (Edge Case "carpeta protegida") **Nota del spike**: se implementó como página que se salta o avisa (sin `SendMessage`), más `customInstallMode`; ver research.md U-12, cambios 4 y 5.
- [X] T017 [US1] En `windows/build/installer.nsh`, añadir la macro `customUnInstall` (U-07, FR-027): solo si `${ifNot} ${isUpdated}`, mostrar `MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "$(mytvDeleteData)" /SD IDNO IDNO mytvKeepData`; con "Sí", `RMDir /r "$APPDATA\mytv"` y `RMDir /r "$LOCALAPPDATA\mytv-updater"`; etiqueta `mytvKeepData:` al final. Las actualizaciones (`--updated`) y el modo silencioso nunca preguntan ni borran
- [X] T018 [P] [US1] En `windows/main.js`, `createWindows()`: si `!app.isPackaged`, pasar `icon: path.join(__dirname, '..', 'assets', 'logo', 'mytv-icon-256.png')` a `new BaseWindow` de `videoWin` (en la app empaquetada el icono sale de `MyTv.exe`) (U-08, FR-004)
- [X] T019 [P] [US1] En `src/app/screens/Settings.tsx`, mostrar `t('settings.version', { version: __APP_VERSION__ })` (ej. "Versión 1.0.0") solo si `platform.id === 'windows'`, como línea informativa al final de la pantalla con el estilo `settings-label` existente; sin foco ni botón (U-09, FR-021)
- [X] T020 [US1] Spike del instalador ([research.md](./research.md) U-12, puntos 1–6): `npm run package:windows`, instalar `out/MyTv-Setup-1.0.0.exe` en Windows y comprobar: (1) logo nítido a 16 y 32 px en `.exe`, accesos, barra de tareas, instalador y desinstalador; (2) asistente en español por defecto aunque Windows esté en inglés, con opción de inglés; (3) casilla final "Abrir MyTv" / "Open MyTv"; (4) elegir `C:\Program Files` muestra `mytvDirNotWritable` y vuelve a la página de carpeta; (5) la carpeta de datos es `%APPDATA%\mytv` y la pregunta del desinstalador la borra o la conserva; (6) instalar encima de una 1.0.0 de un clic (generada desde `master`) funciona y conserva los datos. Anotar resultados y cualquier alternativa adoptada en `specs/002-desktop-installer-autoupdate/research.md` (sección U-12) y corregir `windows/build/installer.nsh` / `windows/electron-builder.yml` si algo falla (depende de T004, T005, T012–T017)

**Checkpoint**: MyTv se instala con el asistente, se abre desde el escritorio con el logo, muestra "Versión 1.0.0" en Ajustes y se desinstala preguntando por los datos. US1 es entregable por sí sola.

---

## Phase 4: User Story 2 - Actualizar automáticamente a la versión nueva al abrir la app (Priority: P1)

**Goal**: al abrir la app se comprueba la última versión publicada; si es más nueva se muestra "Actualizando a la versión X…" con progreso y "Omitir", se instala en silencio y la app se reabre sola.

**Independent Test**: con la 1.0.0 instalada y la 1.1.0 servida por el feed (o publicada), abrir la app y ver "Versión 1.1.0" en Ajustes tras el reinicio automático ([quickstart.md](./quickstart.md) §4.2 y §4.3).

> **Nota**: T020 (spike) debe estar hecho antes de escribir la lógica de esta fase. El punto 7 del spike se cubre en T029.

### Tests for User Story 2

- [X] T021 [P] [US2] Crear `tests/unit/update.test.ts` (Vitest) con un `Updater` simulado que cubra la decisión de `src/core/update.ts`: `check` → `none` da `{ kind: 'continue' }`; sin `updates` (webOS / navegador) da `continue` sin llamar a nada; `available` da la orden de mostrar `Updating` con la `version`; resultado `'installing'` → `{ kind: 'installing' }`; `'cancelled'` → `{ kind: 'continue' }` (sin aviso, FR-024); `'failed'` → `{ kind: 'continue-with-notice' }` (FR-017); un `check` que rechaza (aunque el contrato dice que nunca falla) → `continue`. Deben fallar antes de T022

### Implementation for User Story 2

- [X] T022 [US2] Crear `src/core/update.ts` (sin interfaz ni imports de `src/app/`): exportar `BootUpdateOutcome` exactamente como en [contracts/update-bridge.md](./contracts/update-bridge.md) §4 (`{ kind: 'continue' } | { kind: 'continue-with-notice' } | { kind: 'installing' }`), `checkForUpdate(updates?: Updater): Promise<UpdateCheck>` (devuelve `{ status: 'none' }` si no hay `updates` o si `check()` rechaza) y `outcomeFor(result: UpdateResult): BootUpdateOutcome`. Hacer pasar T021 (depende de T021)
- [X] T023 [P] [US2] Crear `src/platform/windows/updates.ts` con `createWindowsUpdater(): Updater | undefined` que devuelve `undefined` si `!window.mytvNative?.updates` y, si existe, delega `check`, `download`, `cancel` y `onInstallFailed` (→ `native.updates.onFailed`) en el puente
- [X] T024 [US2] En `src/platform/index.ts`, `windowsPlatform()`: añadir `updates: createWindowsUpdater()`. `webosPlatform()` y `browserDevPlatform()` no cambian (`updates` queda `undefined`) (depende de T023)
- [X] T025 [P] [US2] En `windows/preload.js`, añadir `updates` a `mytvNative` según [contracts/update-bridge.md](./contracts/update-bridge.md) §2: `check()` → `ipcRenderer.invoke('update:check')`; `download(onProgress)` → se suscribe a `update:progress` (llama `onProgress(percent)`), hace `ipcRenderer.invoke('update:download')` y se da de baja al resolver; `cancel()` → `ipcRenderer.send('update:cancel')`; `onFailed(cb)` → escucha `update:failed` y devuelve la función de baja. No exponer URLs ni rutas
- [X] T026 [US2] En `windows/main.js`, añadir una sola instancia (U-04, FR-019): `if (!app.requestSingleInstanceLock()) { app.quit(); }` antes de `app.whenReady()`, y `app.on('second-instance', ...)` que restaura (`restore()` si está minimizada), muestra y enfoca `videoWin` y pasa el foco a `uiWin`. Una segunda apertura nunca crea ventanas ni lanza otra actualización
- [X] T027 [US2] En `windows/main.js`, configurar `electron-updater` (U-01): `const { autoUpdater, CancellationToken } = require('electron-updater')`; `autoUpdater.autoDownload = false`, `autoInstallOnAppQuit = false`, `allowDowngrade = false`, `allowPrerelease = false`, `disableDifferentialDownload = true`, `logger = null`. Si `process.env.MYTV_UPDATE_FEED` está definida **y** `new URL(valor).hostname` es `localhost` o `127.0.0.1` (si no, se ignora en silencio y se usa GitHub, FR-014): `autoUpdater.setFeedURL({ provider: 'generic', url: process.env.MYTV_UPDATE_FEED })` y, si `!app.isPackaged`, `autoUpdater.forceDevUpdateConfig = true` (solo pruebas, U-11). El proveedor GitHub se toma del `app-update.yml` que genera electron-builder a partir de `publish` (T041)
- [X] T028 [US2] En `windows/main.js`, manejador `ipcMain.handle('update:check')`: si `!app.isPackaged` y no hay `MYTV_UPDATE_FEED` → `{ status: 'none' }`; si no, `await autoUpdater.checkForUpdates()` y devolver `{ status: 'available', version: result.updateInfo.version }` solo si `result && result.isUpdateAvailable` (electron-updater ≥ 6; en versiones anteriores comparar con `app.getVersion()` usando el `semver` que trae electron-updater), y `{ status: 'none' }` en otro caso o ante cualquier excepción, sin avisos (FR-008, FR-009, FR-011). El límite de 10 s y `net.isOnline()` se añaden en T035
- [X] T029 [US2] En `windows/main.js`, manejador `ipcMain.handle('update:download')`: crear `new CancellationToken()` en una variable del módulo, reenviar `download-progress` como `uiWin.webContents.send('update:progress', Math.round(p.percent))`, `await autoUpdater.downloadUpdate(token)`; si termina bien, responder `'installing'` y, con `setTimeout` de ~1000 ms, llamar a `autoUpdater.quitAndInstall(true, true)` (silencioso y reabrir, FR-012, FR-026). Manejador `ipcMain.on('update:cancel')` → `token.cancel()`; si la descarga se cancela, responder `'cancelled'` (FR-024). Ante cualquier otro error responder `'failed'` (el tratamiento completo está en US3). Quitar el oyente de progreso al terminar. Validar con el spike U-12 punto 7: una instalación en carpeta elegida se actualiza en esa misma carpeta, sin ventanas, y se reabre
- [X] T030 [US2] Crear `src/app/screens/Updating.tsx` (contrato §5) con props `version: string` y `onFinished: (r: UpdateResult) => void`: título `t('update.title', { version })`, `ProgressBar` (de `src/app/components/ProgressBar.tsx`) con el porcentaje recibido en `download`, y botón `t('update.skip')` con `Buttons` que llama a `platform.updates.cancel()`. Al montar llama a `platform.updates.download(setPercent)` y, al resolver, a `onFinished(result)`. En `'installing'` sustituye el botón por el texto `t('update.installing')` (ya no se puede cancelar). El foco empieza en "Omitir"; Intro o clic lo pulsan; la tecla Atrás/Esc se intercepta en la zona de la pantalla (`src/app/nav/useZone.ts`) y equivale a "Omitir" en vez de llamar a `router.back()`. Añadir `case 'Updating': return <Updating version={p.version} onFinished={p.onFinished} />;` en `src/app/App.tsx`
- [X] T031 [P] [US2] Añadir a `src/styles/app.css` los estilos de la pantalla `Updating` (clases `updating`, `updating-title`, `updating-progress`): contenido centrado en la pantalla de 1920×1080, título grande, barra ancha, reutilizando colores y tipografía existentes
- [X] T032 [US2] Reestructurar `boot()` en `src/main.tsx` (contrato §4, U-03): extraer el arranque actual (Login / Loading / Home + `runAccountCheck` + `silentRefresh`) a `continueBoot(session, snapshot)`; lanzar `checkForUpdate(platform.updates)` **en paralelo** con `loadSnapshot(session.accountId)` (si no hay sesión, solo la comprobación) con `Promise.all`; si `check.status === 'available'` → `router.resetTo('Updating', { version, onFinished })` donde `onFinished` aplica `outcomeFor(result)`: `continue` → `continueBoot(...)`, `installing` → no hace nada más; si no → `continueBoot(...)` directamente. La comprobación solo se hace aquí (FR-015) (depende de T022, T024, T030)

**Checkpoint**: con el feed local (sin opciones) la 1.0.0 se actualiza sola a la 1.1.0, se conservan sesión, Mi lista, Seguir viendo e idioma, y "Omitir" abre la 1.0.0 sin aviso y vuelve a intentarlo en el siguiente inicio. Sin versión nueva no aparece nada.

---

## Phase 5: User Story 3 - Seguir usando la versión actual si la actualización no es posible (Priority: P1)

**Goal**: sin red, con el feed lento o caído, con la descarga cortada o dañada, la app arranca con la versión instalada; solo un fallo de descarga o instalación muestra el aviso.

**Independent Test**: con una versión nueva en el feed, desconectar internet o usar `--cut`, abrir la app y comprobar que arranca con la versión anterior y los datos intactos ([quickstart.md](./quickstart.md) §4.4).

### Implementation for User Story 3

- [X] T033 [P] [US3] Crear `tools/update-server.mjs` (Node, sin dependencias), herramienta de pruebas como `tools/mock-xtream.mjs`: `node tools/update-server.mjs <carpeta> [--slow] [--cut]` sirve los ficheros de `<carpeta>` (`latest.yml`, `MyTv-Setup-*.exe`) en `http://localhost:8790/` con `Content-Length`; `--slow` envía el instalador a ~200 KB/s (tiempo para pulsar "Omitir"); `--cut` envía la mitad de los bytes y destruye la conexión. Mensajes de consola y comentario de cabecera en español (U-11)
- [X] T034 [P] [US3] Añadir a `package.json` el script `"update-feed": "node tools/update-server.mjs"` para lanzar el feed de pruebas
- [X] T035 [US3] En `windows/main.js`, manejador `update:check`: si `!net.isOnline()` → `{ status: 'none' }` al momento; hacer competir `autoUpdater.checkForUpdates()` con un temporizador de **10 000 ms** (`Promise.race`); si gana el temporizador → `{ status: 'none' }`. Cualquier error (sin red, feed caído, *Release* sin `latest.yml`, versión igual o menor) → `{ status: 'none' }` sin avisos (FR-016, FR-009, Edge Cases)
- [X] T036 [US3] En `windows/main.js`, manejador `update:download`: distinguir cancelación (`CancellationError` o `token.cancelled`) → `'cancelled'` de cualquier otro error (descarga cortada, SHA-512 que no coincide, error de red) → `'failed'`, sin instalar nunca una descarga incompleta (FR-013, FR-017). Envolver `autoUpdater.quitAndInstall(true, true)` en `try/catch` y, si lanza, `uiWin.webContents.send('update:failed')`; escuchar también el evento `error` de `autoUpdater` durante la instalación con el mismo efecto (FR-017)
- [X] T037 [US3] En `windows/main.js`, `closeAll()`: si hay una descarga en curso, llamar a `token.cancel()` antes de `app.quit()`, para que cerrar la ventana a mitad de descarga no deje nada instalado a medias y la versión actual siga funcionando (US3 escenario 4)
- [X] T050 [US3] Spike U-12 punto 8: provocar un fallo del instalador silencioso durante una actualización (depende de T029 y T036). Anotar el resultado en `specs/002-desktop-installer-autoupdate/research.md` (U-12). Si la 1.0.0 queda rota, confirmar que instalar encima a mano la recupera conservando sesión, Mi lista, Seguir viendo y preferencias (FR-007, Edge Case "la instalación silenciosa falla a mitad")
- [X] T038 [US3] En `src/main.tsx`, completar `onFinished`: con `{ kind: 'continue-with-notice' }` hacer `continueBoot(...)` y después `showDialog({ message: t('update.failed'), buttons: [{ label: t('common.accept') }], initialFocus: 0 })` (de `src/app/components/Dialog.tsx`); con `'cancelled'` no se muestra aviso (FR-017, FR-024, FR-020)
- [X] T039 [US3] En `src/app/screens/Updating.tsx`, al montar suscribirse a `platform.updates.onInstallFailed(() => onFinished('failed'))` y darse de baja al desmontar, para que un error de `quitAndInstall` acabe en el arranque normal con aviso (FR-017)

**Checkpoint**: sin red o con el feed parado la app arranca en ≤ 10 s sin errores; con `--cut` o un `sha512` alterado aparece "No se ha podido actualizar. Se abrirá la versión actual." y abre la 1.0.0; una versión `0.9.0` en el feed no hace nada.

---

## Phase 6: User Story 4 - Publicar una versión nueva (Priority: P2)

**Goal**: el responsable publica una versión desde su ordenador con un comando y una guía, sin que el token llegue nunca al repositorio.

**Independent Test**: siguiendo `docs/publicar-version.md`, publicar la 1.0.0 (o la 1.1.0) y ver en la página *Releases* de `Jose931/MyTv` el instalador y `latest.yml` ([quickstart.md](./quickstart.md) §5).

### Implementation for User Story 4

- [X] T041 [US4] En `windows/electron-builder.yml`, añadir `publish: { provider: github, owner: Jose931, repo: MyTv, releaseType: release }` (U-10). Sin token en el fichero
- [X] T042 [US4] En `package.json`, cambiar `package:windows` a `node tools/build.mjs --platform windows && electron-builder --config windows/electron-builder.yml --publish never` (nunca publica por accidente) y añadir `"publish:windows": "node tools/build.mjs --platform windows && electron-builder --config windows/electron-builder.yml --publish always"` (U-10, FR-022)
- [X] T043 [P] [US4] Crear `docs/publicar-version.md` en español para el responsable (FR-022, FR-028): (1) crear un token de GitHub de grano fino con permiso *Contents: Read and write* solo sobre `Jose931/MyTv` y guardarlo como variable de entorno de usuario de Windows `GH_TOKEN` (con `setx GH_TOKEN ...` o la configuración de Windows), nunca en el repositorio ni en `.env*`; (2) `npm version <x.y.z>` (mayor que la anterior) y `git push --follow-tags`; (3) `npm run publish:windows`; (4) comprobar en *Releases* `v<x.y.z>` que están `MyTv-Setup-<x.y.z>.exe`, su `.blockmap` y `latest.yml`, publicada como definitiva; (5) avisos: GitHub puede tardar unos minutos en mostrar la *Release*, no cambiar `name` de `package.json`, la primera versión publicada (1.0.0) es la base y una instalación de un clic anterior hay que sustituirla a mano una vez; (6) qué hacer si la publicación falla
- [X] T044 [US4] Comprobar que `GH_TOKEN` no aparece en el repositorio (`git grep -n "ghp_\|github_pat_"` vacío) y que `.gitignore` sigue excluyendo `.env` y `.env.*` (FR-028, Principio V)

**Checkpoint**: `npm run package:windows` genera el instalador sin publicar y `npm run publish:windows` (con `GH_TOKEN`) crea la *Release* con sus tres ficheros.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: guía de usuario, validación completa y revisión contra la constitución.

- [X] T045 [P] Actualizar `docs/instalacion-windows.md` (FR-023): descargar `MyTv-Setup-<versión>.exe` desde la página *Releases* del repositorio (en lugar de un nombre fijo `1.0.0`); aviso de SmartScreen (Más información → Ejecutar de todas formas); pasos del asistente nuevo (idioma, carpeta, Instalar, casilla "Abrir MyTv"); cómo funciona la actualización automática al abrir y el botón "Omitir"; qué pasa sin conexión; desinstalar desde *Aplicaciones instaladas* y la pregunta de borrar datos; dónde ver la versión en Ajustes; y que, si tras actualizar la app no se reabre, basta con volver a abrirla; y que, si aun así MyTv no se abre, hay que descargar el instalador de la última versión e instalarlo encima (se conservan los datos)
- [X] T051 [P] Crear `docs/en/windows-installation.md`, traducción al inglés de `docs/instalacion-windows.md` (mismo contenido que en T045), y enlazar cada guía con la otra al principio (Principio II, FR-023) (depende de T045)
- [X] T046 Ejecutar `npm run typecheck`, `npm test` y `node tools/build.mjs --platform webos` (la TV debe seguir compilando sin cambios funcionales) y corregir lo que falle
- [X] T047 Validar con [quickstart.md](./quickstart.md) §3 y §4 (instalar, actualizar con éxito, Omitir, fallos, desinstalar) usando el feed local de `tools/update-server.mjs`, marcando ✅/❌ cada paso y cronometrando SC-001, SC-002 y SC-003; anotar desviaciones en `specs/002-desktop-installer-autoupdate/research.md`
- [ ] T048 Validar con [quickstart.md](./quickstart.md) §5 la publicación real en GitHub: publicar la 1.0.0, instalarla desde *Releases*, publicar la 1.1.0 y comprobar que la 1.0.0 se actualiza sola sin `MYTV_UPDATE_FEED` (US4 escenario 2) — **NO realizada (2026-12-11)**: necesita el `GH_TOKEN` del responsable y publicar de verdad en `Jose931/MyTv`, algo que no se hace desde aquí sin su permiso. Todo lo previo queda listo y probado en local; ver U-13 en research.md
- [X] T049 Revisión final contra la constitución con [quickstart.md](./quickstart.md) §6: solo dos dependencias nuevas, textos ES/EN completos, nada fuera de la spec (sin cambios en `webos/`), validación hecha usando solo la app y Windows, sin claves en el repositorio

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sin dependencias. T004 depende de T003.
- **Foundational (Phase 2)**: depende de Setup (T007 para la constante de versión). Bloquea todas las historias.
- **US1 (Phase 3)**: depende de Foundational. T020 (spike) depende de T004, T005 y T012–T017.
- **US2 (Phase 4)**: depende de Foundational y, en la práctica, del spike T020 (el plan pide hacerlo antes de escribir la lógica). Para probarla de punta a punta hacen falta dos instaladores, así que usa el empaquetado de US1.
- **US3 (Phase 5)**: amplía los manejadores de `windows/main.js`, `src/main.tsx` y `Updating.tsx` de US2: empezar cuando US2 esté terminada. T033 y T034 se pueden hacer en cualquier momento. T050 (spike del fallo de instalación) depende de T029 y T036.
- **US4 (Phase 6)**: depende solo de Foundational y del instalador de US1. T041 es necesario para que la app instalada consulte GitHub (sin él solo funciona con `MYTV_UPDATE_FEED`), así que hazlo antes de T048.
- **Polish (Phase 7)**: depende de todas las historias.

### User Story Dependencies

- **US1 (P1)**: independiente tras Foundational. Es el MVP.
- **US2 (P1)**: independiente en código; para probarla necesita un instalador (US1) y un feed (T033) o una *Release* (US4).
- **US3 (P1)**: se construye sobre US2 (mismos manejadores y pantalla).
- **US4 (P2)**: independiente en código; su validación final (US4 escenario 2) usa US2.

### Within Each User Story

- `windows/build/installer.nsh` (T014 → T015 → T016 → T017) y `windows/electron-builder.yml` (T012 → T013) son ficheros únicos: sus tareas van en orden.
- `windows/main.js`: T026 → T027 → T028 → T029 → T035 → T036 → T037 (mismo fichero, en orden).
- Prueba T021 antes que `src/core/update.ts` (T022).
- `src/main.tsx`: T032 antes de T038.

### Parallel Opportunities

- Setup: T003, T005, T006 y T007 en paralelo.
- Foundational: T008, T009, T010 y T011 en paralelo.
- US1: T018 y T019 en paralelo con el trabajo de `installer.nsh` / `electron-builder.yml`.
- US2: T021, T023, T025 y T031 en paralelo (ficheros distintos). T022 va después de T021.
- US3: T033 y T034 en paralelo con los cambios de `windows/main.js`.
- US4: T043 en paralelo con T041 y T042.
- Polish: T045 en paralelo con T046; T051 (guía en inglés) en paralelo con T046 una vez hecha T045.

---

## Parallel Example: User Story 2

```bash
# Prueba, puente, adaptador y estilos, en paralelo:
Task: "Crear tests/unit/update.test.ts con un Updater simulado"
Task: "Añadir mytvNative.updates en windows/preload.js"
Task: "Crear createWindowsUpdater en src/platform/windows/updates.ts"
Task: "Añadir estilos de la pantalla Updating en src/styles/app.css"

# Después de la prueba (debe fallar antes):
Task: "Crear src/core/update.ts con BootUpdateOutcome, checkForUpdate y outcomeFor"
```

## Parallel Example: User Story 1

```bash
Task: "Icono en BaseWindow en desarrollo en windows/main.js"
Task: "Versión en Ajustes solo en Windows en src/app/screens/Settings.tsx"
Task: "LangString y macros en windows/build/installer.nsh"   # este fichero, en orden T014→T017
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1: Setup (dependencias, `icon.ico`, `after-pack.cjs`, `__APP_VERSION__`).
2. Phase 2: Foundational (tipos, claves i18n, nombre de pantalla).
3. Phase 3: US1, terminando con el spike T020.
4. **PARAR Y VALIDAR**: [quickstart.md](./quickstart.md) §4.1 y §4.5.
5. Ya se puede repartir el instalador a mano.

### Incremental Delivery

1. Setup + Foundational → base lista.
2. US1 → instalador asistido con logo (MVP).
3. US2 → actualización con éxito y "Omitir", probada con el feed local (T033 se puede adelantar).
4. US3 → fallos y tiempo límite: la actualización ya es segura para entregarla.
5. US4 → publicación real en GitHub y validación de punta a punta.
6. Polish → guía de instalación y validación completa.

### Notas

- [P] = ficheros distintos, sin dependencias pendientes.
- La etiqueta [Story] relaciona cada tarea con su historia.
- Hacer commit tras cada tarea o grupo lógico.
- No cambiar `"name"` ni `"version"` de `package.json` salvo con `npm version` durante la publicación.
- Nunca guardar `GH_TOKEN` en ningún fichero del repositorio.
