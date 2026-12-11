# Research: Instalador de escritorio y actualización automática al iniciar

**Feature**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md) · **Fecha**: 2026-12-09

Decisiones técnicas de la Fase 0. Cada una indica qué se elige, por qué y qué se descartó. Parte
del estado actual del proyecto (spec 001): app Electron 33 en [windows/](../../windows/), instalador
NSIS de un clic generado con electron-builder 25 ([windows/electron-builder.yml](../../windows/electron-builder.yml)),
`package.json` en versión 1.0.0 y ninguna versión publicada todavía en GitHub (no hay etiquetas).

---

## U-01 · Motor de actualización: `electron-updater` con el proveedor GitHub

- **Decisión**: usar `electron-updater` (librería complementaria de electron-builder) apuntando a
  las *Releases* del repositorio público `Jose931/MyTv`. Configuración:
  - `autoDownload = false` y `autoInstallOnAppQuit = false`: la app decide cuándo descargar e
    instalar (necesario para la pantalla de progreso y el botón "Omitir").
  - `allowDowngrade = false` y `allowPrerelease = false` (son los valores por defecto): nunca se
    vuelve atrás (Edge Case) y se ignoran borradores y versiones de prueba (fuera de alcance).
  - `disableDifferentialDownload = true`: se descarga siempre el instalador completo. La descarga
    por bloques ahorra megas, pero no siempre emite eventos de progreso fiables y añade un modo de
    fallo más. El progreso es un requisito (FR-010).
  - Comprobación de integridad incluida: `latest.yml` lleva el SHA-512 del instalador y la
    librería rechaza una descarga que no coincide (FR-013).
  - Instalación con `quitAndInstall(isSilent = true, isForceRunAfter = true)`: el instalador se
    ejecuta en modo silencioso (`/S`, sin ventanas: FR-012, Clarification 2) y vuelve a abrir la
    app al terminar. En una actualización, el instalador NSIS reutiliza la carpeta registrada en la
    instalación anterior (FR-026).
  - Sin credenciales: el repositorio es público. El proveedor GitHub lee el feed público de
    *Releases* y descarga `latest.yml` y el instalador como ficheros públicos (FR-014). No se usa
    la API REST, así que no le afecta el límite de 60 peticiones por hora sin autenticar.
- **Motivo**: es la pieza estándar que acompaña a electron-builder, que ya usa el proyecto. Genera
  y entiende el mismo `latest.yml` que electron-builder publica. Resuelve con poco código la
  comparación de versiones, la verificación, la descarga con progreso y cancelación, y la
  instalación silenciosa con reinicio.
- **Alternativas descartadas**:
  - *Actualizador propio* (consultar la API de GitHub, descargar el `.exe` y lanzarlo con `/S`):
    hay que reescribir la comparación semver, la verificación SHA-512, la cancelación y el
    reinicio. Más código y más errores, y la API REST tiene límite de peticiones.
  - *Squirrel.Windows / `update-electron-app`*: obliga a cambiar el instalador a Squirrel, que no
    ofrece el asistente con elección de carpeta (Clarification 3).
  - *Microsoft Store / MSIX*: exige cuenta de desarrollador y firma. Desproporcionado (Principio I).

## U-02 · La pantalla de actualización vive dentro de la interfaz actual

- **Decisión**: el proceso principal de Electron hace la comprobación, la descarga y la
  instalación. La **pantalla "Actualizando a la versión X…"** es una pantalla más de la app
  Preact (`Updating`) que recibe el progreso por el puente `window.mytvNative.updates`
  ([contracts/update-bridge.md](./contracts/update-bridge.md)).
- **Motivo**: reutiliza el i18n (el idioma elegido está en el `localStorage` de la interfaz, que el
  proceso principal no lee), los estilos, `ProgressBar`, `Buttons` y la navegación con teclado y
  ratón. Así se cumplen FR-020 y SC-006 sin duplicar textos.
- **Alternativa descartada**: una ventana propia del actualizador con su propio HTML. Duplica
  textos y estilos y no conoce el idioma elegido.

## U-03 · Flujo al arrancar y tiempos

- **Decisión**:
  1. Al arrancar, `boot()` ([src/main.tsx](../../src/main.tsx)) pide `updates.check()` **a la vez**
     que carga el catálogo local, para no sumar tiempos (SC-003).
  2. El proceso principal responde `none` al momento si no hay conexión (`net.isOnline()`), si la
     app no está empaquetada (desarrollo) o si la consulta tarda más de **10 s** (FR-016).
     Cualquier error en esta fase (sin red, feed caído, versión sin `latest.yml`) también responde
     `none`, sin avisos (FR-009, FR-016).
  3. Si responde `available`, la interfaz muestra `Updating` y pide `download()`. Durante la
     descarga recibe el porcentaje. "Omitir" llama a `cancel()`, que cancela con el
     `CancellationToken` de electron-updater (FR-024).
  4. Si la descarga termina y verifica bien, el proceso principal llama a `quitAndInstall` y la app
     se cierra (FR-012).
  5. Si falla la descarga, la verificación o el arranque del instalador, la interfaz sigue con el
     arranque normal (`Home` o `Login`) y muestra el aviso "No se ha podido actualizar. Se abrirá
     la versión actual." con el `showDialog` existente (FR-017). Omitir no muestra aviso.
  6. No se guarda nada entre arranques: en el siguiente inicio se vuelve a comprobar desde cero
     (FR-018). La comprobación solo ocurre en `boot()` (FR-015).
- **Motivo**: el límite de 10 s solo se paga si la red cuelga. Con conexión normal la consulta
  tarda menos de 1 s y se solapa con la carga del catálogo.

## U-04 · Una sola instancia

- **Decisión**: `app.requestSingleInstanceLock()` en [windows/main.js](../../windows/main.js). Si ya
  hay una instancia abierta, la segunda se cierra y la primera trae su ventana al frente
  (evento `second-instance`). Cubre FR-019 y evita dos reproductores mpv a la vez.
- **Alternativa descartada**: un fichero de bloqueo propio. Electron ya lo resuelve.

## U-05 · Instalador asistido por usuario, en español y en inglés

- **Decisión**: cambiar el bloque `nsis` de [windows/electron-builder.yml](../../windows/electron-builder.yml):
  - `oneClick: false`, `perMachine: false`, `allowToChangeInstallationDirectory: true`: el
    asistente tiene página de carpeta. La carpeta por defecto es
    `%LOCALAPPDATA%\Programs\MyTv`, que no necesita administrador (FR-002, FR-025).
  - `allowElevation: false`: nunca se pide administrador. Ver U-06 para las carpetas protegidas.
  - `multiLanguageInstaller: true`, `installerLanguages: [es_ES, en_US]`: el primer paso es elegir
    idioma (FR-005). El desinstalador recuerda el idioma elegido.
  - `language: "3082"` (español) y una macro `preInit` en `windows/build/installer.nsh` que fija
    español como opción preseleccionada aunque Windows esté en inglés. **Se comprueba en el spike**.
  - `runAfterFinish: true`: casilla en la última página, marcada por defecto. Su texto se cambia a
    "Abrir MyTv" / "Open MyTv" con `MUI_FINISHPAGE_RUN_TEXT` y `LangString` en `installer.nsh`
    (FR-025).
  - `createDesktopShortcut: always`, `createStartMenuShortcut: true`, `shortcutName: MyTv` (FR-003).
  - `deleteAppDataOnUninstall: false`: la pregunta de U-07 decide.
- **Paso de la versión de un clic a la asistida**: se mantiene el mismo `appId`
  (`com.mytv.app`). Como no hay versiones publicadas, la primera versión publicada (1.0.0, con esta
  feature) es la base. Una instalación local anterior de un clic se sustituye al instalar encima;
  **se comprueba en el spike**.

## U-06 · Carpeta en la que no se puede escribir

- **Decisión**: la macro `customPageAfterChangeDir` de `installer.nsh` añade, justo después de la
  página de carpeta, una página que intenta crear la carpeta y un fichero de prueba en `$INSTDIR`.
  Si se puede, se salta sola; si no, muestra un mensaje traducido ("No se puede instalar en esta
  carpeta sin permisos de administrador. Elige otra carpeta.") con "Siguiente" desactivado, y el
  usuario vuelve con "< Atrás" a la página de carpeta. Edge Case de la Clarification 3.
  **Comprobado en el spike** (U-12, cambio 5): volver automáticamente a la página de carpeta con
  `SendMessage` deja el asistente en un estado incoherente, y la función de salida de la página de
  carpeta no ve la carpeta nueva.
- **Alternativa descartada**: dejar `allowElevation: true` (el valor por defecto). Pediría permisos
  de administrador, en contra de FR-002.

## U-07 · Pregunta de borrar datos al desinstalar

- **Decisión**: macro `customUnInstall` en `installer.nsh`:
  - Solo si **no** es una actualización (`${ifNot} ${isUpdated}`): las actualizaciones nunca
    preguntan ni borran (FR-027).
  - `MessageBox MB_YESNO|MB_DEFBUTTON2 /SD IDNO` con el texto traducido. "No" es el botón por
    defecto, y en modo silencioso la respuesta es "No".
  - Con "Sí" se borran `$APPDATA\mytv` (localStorage e IndexedDB de Electron: sesión, cuenta,
    Mi lista, Seguir viendo, preferencias, catálogo y registro de errores) y
    `$LOCALAPPDATA\mytv-updater` (caché de descargas).
- **Carpeta de datos**: Electron usa `%APPDATA%\<nombre de la app>`. El `name` de `package.json`
  es `mytv`, y Windows no distingue mayúsculas, así que es la misma carpeta que "MyTv". **No se
  cambia** `name` ni se añade `productName` en `package.json`: movería la carpeta de datos y se
  perderían en la primera actualización. La ruta exacta **se comprueba en el spike**.

## U-08 · Icono de televisor

- **Decisión** (actualizada el 2026-12-11: el usuario aporta su logo):
  - **Origen**: el logo del usuario en [assets/logo/](../../assets/logo/): `mytv-icon.svg` (fuente)
    y `mytv-icon-<tamaño>.png` en 16, 32, 48, 64, 128, 256, 512 y 1024 px. Los logotipos
    horizontales (`mytv-logo-light.png`, `mytv-logo-dark.png`) no se usan en esta feature.
  - **`windows/build/icon.ico`**: se genera una vez con `tools/make-ico.mjs` (Node, sin
    dependencias). El script junta los PNG de 16, 32, 48, 64, 128 y 256 px en un solo `.ico`. Así
    cada tamaño usa el dibujo hecho para ese tamaño, en vez de reducir el grande (FR-029). Cada
    entrada es el PNG original, sin convertir (Windows lo admite en cualquier tamaño). Si el spike
    muestra que NSIS o `rcedit` no aceptan las entradas PNG pequeñas, las de hasta 128 px se
    guardan como mapa de bits de 32 bits con transparencia. El `.ico` se versiona.
    `win.icon` apunta a él, y el instalador y el desinstalador lo usan también.
  - Si el usuario tiene un `.ico` propio, puede dejarlo en `assets/logo/mytv-icon.ico` y se usa ese
    en lugar del generado (se comprueba en el spike).
  - **Icono dentro de `MyTv.exe`**: hoy `win.signAndEditExecutable: false`, porque el paquete de
    herramientas de firma (winCodeSign) no se puede descomprimir sin administrador. Con esa opción,
    electron-builder no mete el icono en el `.exe` y los accesos directos mostrarían el icono de
    Electron. Se añade un `afterPack` (`tools/after-pack.cjs`) que llama a **`rcedit`**
    (dependencia de desarrollo) para poner el icono y los datos de versión en el `.exe` antes de
    crear el instalador (FR-003, FR-004).
  - La ventana y la barra de tareas toman el icono del `.exe`. En desarrollo se pasa `icon`
    (`assets/logo/mytv-icon-256.png`) a `BaseWindow` para verlo igual.
- **Alternativas descartadas**: activar el modo desarrollador de Windows o compilar como
  administrador una vez (cambia la configuración del equipo y hay que acordarse en cada equipo
  nuevo); dar a electron-builder solo el PNG grande y dejar que genere el `.ico` (reduce el dibujo
  de 1024 px y desaprovecha las versiones pequeñas del usuario); una librería para crear `.ico`
  (dependencia para una conversión de una sola vez).

## U-09 · Versión visible en Ajustes

- **Decisión**: `tools/build.mjs` inyecta `__APP_VERSION__` (leída de `package.json`) con el
  `define` de esbuild. Ajustes muestra "Versión 1.1.0" / "Version 1.1.0" **solo en Windows**
  (`platform.id === 'windows'`) (FR-021).
- **Motivo**: es lo más simple y no cruza el puente. Se limita a Windows porque la TV está fuera de
  alcance (Principio III). Se puede llevar a la TV en una spec futura.

## U-10 · Publicar una versión desde el ordenador del responsable

- **Decisión**:
  - `publish` en `electron-builder.yml`: `provider: github`, `owner: Jose931`, `repo: MyTv`,
    `releaseType: release`. Publica directamente, sin borrador que haya que aprobar a mano.
  - Nuevo script `npm run publish:windows`: compila y ejecuta
    `electron-builder --config windows/electron-builder.yml --publish always`. Sube
    `MyTv-Setup-<versión>.exe`, su `.blockmap` y `latest.yml` a la *Release* `v<versión>`.
  - El número de versión se cambia con `npm version <x.y.z>`, que actualiza `package.json` y crea
    el commit y la etiqueta `v<x.y.z>`, y después `git push --follow-tags`.
  - La clave de publicación es un **token de GitHub de grano fino**, con permiso *Contents:
    Read and write* solo sobre `Jose931/MyTv`, guardado como **variable de entorno de usuario de
    Windows `GH_TOKEN`**. Nunca va al repositorio ni a `.env*` (FR-028, Principio V). La guía
    `docs/publicar-version.md` explica cómo crearlo y guardarlo (FR-022).
- **Alternativa descartada**: publicar desde GitHub Actions (fuera de alcance, Clarification 5).

## U-11 · Pruebas

- **Decisión**:
  - **Vitest** para la lógica nueva sin interfaz: `src/core/update.ts` decide qué hacer con cada
    resultado del puente (seguir en silencio, mostrar la pantalla, avisar tras un fallo, no avisar
    tras "Omitir"). Se prueba con un puente simulado. La prueba de paridad ES/EN existente cubre
    las claves nuevas.
  - **Feed de actualizaciones local** para provocar cada caso sin publicar en GitHub:
    `tools/update-server.mjs` sirve una carpeta con `latest.yml` y el instalador, con opciones
    `--slow` (para tener tiempo de pulsar "Omitir") y `--cut` (corta la descarga a la mitad). La
    app instalada lo usa si se arranca con la variable de entorno `MYTV_UPDATE_FEED=<url>`, que
    cambia el proveedor a `generic`. Solo se acepta si la dirección apunta al propio ordenador
    (`localhost` o `127.0.0.1`); cualquier otra se ignora y se usa GitHub (FR-014). Es una
    herramienta de desarrollo, como `tools/mock-xtream.mjs`.
  - **Validación final manual** con [quickstart.md](./quickstart.md): instalador, actualización
    real publicando la 1.1.0 en GitHub y fallos con el feed local.
- **Motivo**: la mayor parte del comportamiento lo dan electron-updater y NSIS. Lo que hay que
  comprobar es la integración real, y eso se hace instalando.

## U-12 · Spike inicial (primera tarea)

Antes de escribir la lógica, generar un instalador de prueba y comprobar en Windows 10/11:

1. Con `icon.ico` generado desde el logo y `rcedit` en `afterPack`, el `.exe`, los accesos
   directos, la barra de tareas, el instalador y el desinstalador muestran el logo, nítido a 16 y
   32 px.
2. El asistente sale en español por defecto aunque Windows esté en inglés, y permite elegir inglés.
3. La casilla final dice "Abrir MyTv" / "Open MyTv".
4. Elegir `C:\Program Files` muestra el aviso y vuelve a la página de carpeta.
5. La carpeta de datos es `%APPDATA%\mytv`, y la pregunta del desinstalador la borra o la conserva.
6. Instalar encima de una 1.0.0 de un clic funciona y conserva los datos.
7. `quitAndInstall(true, true)` desde una instalación hecha en una carpeta elegida actualiza en esa
   misma carpeta, sin ventanas, y vuelve a abrir la app.
8. Con la 1.0.0 instalada, lanzar la actualización a la 1.1.0 y, mientras corre el instalador
   silencioso, provocar un fallo (terminar `MyTv-Setup-1.1.0.exe` desde el Administrador de
   tareas). Anotar si la 1.0.0 sigue abriéndose o queda rota, y comprobar que instalar encima a
   mano la recupera con los datos.

Si algún punto falla, se documenta la alternativa en este fichero antes de seguir.

### Resultados del spike (T020, 2026-12-11)

Hecho en un Windows 11 **en español**, con electron-builder 25.1.8, instalando y desinstalando de
verdad (la máquina quedó limpia al terminar). Los pasos del asistente se manejaron con mensajes
Win32 (ver "Aviso sobre el entorno de pruebas" más abajo).

| # | Punto | Resultado |
|---|-------|-----------|
| 1 | Logo en `.exe`, accesos, instalador y desinstalador | ✅ El logo sale en `MyTv.exe` a 16, 32, 48 y 256 px y en el instalador, y se ve nítido (se comprobó ampliado). rcedit y NSIS **aceptan las entradas PNG sin convertir**: no hace falta la alternativa de mapas de bits de 32 bits. Los accesos del escritorio y de Inicio apuntan a `MyTv.exe,0`; *Aplicaciones instaladas* usa `uninstallerIcon.ico` (el mismo `icon.ico`); las ventanas del asistente y del desinstalador llevan el logo. |
| 2 | Idioma español por defecto y opción de inglés | ✅ con dos cambios respecto a lo previsto (ver abajo). El desplegable lista English (0) y Español (1); sale con el español marcado. Se comprobó que `preInit` es lo que decide la preselección: con `preInit` puesto en inglés, en este Windows en español salió inglés. El desinstalador recuerda el idioma elegido. El título y el texto del selector ("Installer Language", "Please select a language.") son cadenas fijas de NSIS, no se traducen. |
| 3 | Casilla final "Abrir MyTv" / "Open MyTv" | ✅ Marcada por defecto, con el texto de `mytvOpen`. Desmarcarla evita que se abra la app. |
| 4 | Carpeta protegida (`C:\Program Files`) | ✅ con una solución distinta de la prevista (ver abajo). Avisa en español y en inglés y deja volver a la página de carpeta; no se crea nada en `Program Files`. |
| 5 | Carpeta de datos y pregunta al desinstalar | ✅ Es `%APPDATA%\mytv` (una sola carpeta; Windows no distingue `MyTv`). La pregunta sale en el idioma elegido, con **No** por defecto. Con "No" se conservan los datos y la caché; con "Sí" se borran `%APPDATA%\mytv` y `%LOCALAPPDATA%\mytv-updater`. |
| 6 | Instalar encima de una 1.0.0 de un clic (generada desde `master`) | ✅ El asistente propone la carpeta de la instalación anterior, la sustituye (nuevo desinstalador, nuevo icono, una sola carpeta) y conserva los datos. |
| 7 | `--updated /S --force-run` en una carpeta elegida | ✅ Sin ventanas, 18,5 s, código de salida 0. Actualiza en **la misma carpeta elegida** (sin `/D=`: electron-updater no lo pasa y el instalador la recuerda), conserva los datos, borra los ficheros de la versión anterior y vuelve a abrir la app desde esa carpeta con `--user-data-dir=%APPDATA%\mytv`. No se crea ninguna instalación en la carpeta por defecto. |
| 8 | Fallo del instalador silencioso a mitad | ✅ Se mató el instalador (`MyTv-Setup-1.1.0.exe`, el que lanza la actualización) a mitad de la copia, 2,5 s y 6 s después de arrancar. **La 1.0.0 queda rota**: el instalador desinstala la versión anterior antes de copiar la nueva, así que se queda sin `MyTv.exe` (0 ficheros a los 2,5 s; 6–11 ficheros sueltos a los 6 s) y la app no arranca. **Los datos de `%APPDATA%\mytv` no se tocan** (se comprobó con un fichero marcador). Recuperación: ejecutar a mano `MyTv-Setup-<versión>.exe` encima (aunque queden ficheros sueltos); deja la carpeta completa (78 ficheros) y conserva datos y marcador (FR-007). Es un caso de fallo duro (proceso matado, corte de luz): un error normal del instalador acaba en el aviso "No se ha podido actualizar" sin tocar nada. |

**Pruebas de fallo de la actualización (US3, T035–T039 y T050, 2026-12-11)**, con la 1.0.0 instalada y el feed local (`tools/update-server.mjs`) sirviendo la 1.1.0:

| Caso | Resultado |
|------|-----------|
| Descarga cortada a la mitad (`--cut`) | ✅ Pantalla de progreso, vuelve al arranque normal (acceso) con el aviso "No se ha podido actualizar. Se abrirá la versión actual."; sigue la 1.0.0; el trozo bajado queda en `mytv-updater\pending` y no se ejecuta nada. |
| SHA-512 de `latest.yml` alterado | ✅ Baja el fichero entero, lo rechaza al verificar, mismo aviso, sigue la 1.0.0 y no se lanza ningún instalador. |
| Feed con una versión menor (0.9.0) | ✅ Sin pantalla de progreso, sin aviso, sigue la 1.0.0. |
| Feed apagado (conexión rechazada) | ✅ Arranque normal en ~3 s, sin aviso. |
| Feed que acepta la conexión y no responde | ✅ A los 10 s (`UPDATE_CHECK_TIMEOUT_MS`) arranque normal, sin aviso. |
| Sin variable de feed (proveedor GitHub real, sin ninguna *Release* publicada por nosotros) | ✅ Arranque normal en ~1 s, sin aviso. |
| Cerrar la ventana a mitad de descarga (`--slow`) | ✅ La app se cierra, la descarga se para (no crece el fichero), no se lanza el instalador y la siguiente vez arranca la 1.0.0. |
| Aviso `update:failed` del proceso principal mientras se ve la pantalla de progreso | ✅ Se ve el arranque normal con el aviso (se inyectó el evento con `--inspect`; no se provocó un fallo real de `quitAndInstall`, ver pendientes). |
| Reutilización de una descarga completa en caché | ℹ️ Si `%LOCALAPPDATA%\mytv-updater` ya tiene el instalador completo con el mismo SHA-512, electron-updater no lo vuelve a bajar y salta directo a instalar. |

**No se pudo probar a propósito** que `quitAndInstall` falle de verdad: con un ejecutable inválido electron-updater reintenta con `elevate.exe`, que abriría un aviso de administrador en el equipo de pruebas. Queda cubierto por lectura del código (`installNow()` con `try/catch` y `autoUpdater.on('error')` → `update:failed`) y por la prueba con el evento inyectado.

**Cambios respecto al plan, descubiertos en el spike**

1. **`displayLanguageSelector: true`** en `nsis`. Sin él no hay selector de idioma (NSIS elige solo
   según Windows). Faltaba en T013.
2. **El idioma español de electron-builder es `SpanishInternational`** (LCID 3082), no `Spanish`. En
   `installer.nsh` se usa `${LANG_SPANISHINTERNATIONAL}`; `${LANG_SPANISH}` no existe en este instalador.
3. **`installer.nsh` se incluye antes de cargar los idiomas y de montar las páginas.** Por eso los
   `LangString` van dentro de `customHeader` y `MUI_FINISHPAGE_RUN_TEXT` se define arriba del todo
   (con `$(mytvOpen)`, que se resuelve más tarde).
4. **Página "¿Para quién se instalará esta aplicación?"**: aunque `perMachine: false` y
   `allowElevation: false`, el asistente la enseñaba, con la opción de todos los usuarios gris y el
   texto "(must run as admin)" sin traducir. Se salta con la macro `customInstallMode`
   (`StrCpy $isForceCurrentInstall "1"`), que también vale para el desinstalador.
5. **Carpeta protegida (U-06) no se puede hacer en la salida de la página de carpeta**:
   - En ese momento `$INSTDIR` aún tiene la carpeta propuesta, no la escrita por el usuario.
   - La página "para quién se instala" consume la definición `MUI_PAGE_CUSTOMFUNCTION_LEAVE` pendiente,
     así que ni siquiera llega a la página de carpeta.
   - El truco `SendMessage $HWNDPARENT 0x408 -1 0` + `Abort` desde la función de inicio de otra página
     **vuelve a la página de carpeta pero deja a NSIS en un estado incoherente**: después, pulsar
     "Instalar" no hace nada. Se descartó.
   - **Solución adoptada** (`customPageAfterChangeDir` en `installer.nsh`): una página sin interfaz
     justo después de la de carpeta, que prueba a crear la carpeta y un fichero. Si se puede, se salta
     con `Abort`; si no, muestra el aviso con "Siguiente" desactivado y el usuario vuelve con el botón
     estándar "< Atrás". En modo silencioso no hace nada.
   - **Efecto visible**: el botón de la página de carpeta dice "Siguiente" en lugar de "Instalar"
     (ahora hay una página entre esa y la instalación). Pulsarlo empieza a instalar sin más pasos, así
     que sigue cumpliendo "elegir idioma, elegir carpeta, confirmar y Finalizar" (FR-025).
6. **Carpeta de instalación vacía tras desinstalar**: el directorio de trabajo del desinstalador era la
   propia carpeta. `customUnInstall` hace `SetOutPath "$TEMP"` y `RMDir "$INSTDIR"` al final (sin `/r`:
   solo quita la carpeta si está vacía).
7. **`rcedit` 5 es solo ESM** (`"type": "module"`, Node ≥ 22.12), así que `tools/after-pack.cjs` lo carga
   con `import()` en vez de `require`.
8. La barra lateral de la última página del asistente es la imagen genérica de NSIS. No lo pide la
   spec; si se quisiera, es la opción `installerSidebar` (un `.bmp`).

**Aviso sobre el entorno de pruebas.** Al manejar el asistente con *UI Automation* el instalador se
cerró 4 veces con un fallo en `System.dll` (el plugin System de NSIS); con mensajes Win32 normales
no hubo ningún fallo en 6 arranques seguidos ni en las instalaciones, actualizaciones y
desinstalaciones posteriores. Parece cosa de las consultas de accesibilidad de la herramienta, pero
conviene una pasada manual de una persona en otro equipo (T047) para descartar que le pase a un
usuario real.

**Actualización del aviso (T050).** El mismo fallo (`0xC0000005` en `System.dll`, desplazamiento
`0x1581`) apareció **dos veces más sin UI Automation de por medio**, en instalaciones silenciosas (`/S`)
lanzadas poco después de otra operación sobre la misma carpeta (una desinstalación sin esperar a que
terminara y la recuperación tras matar un instalador); el reintento funcionó siempre. Con 4 ciclos
desinstalar → instalar `/S` esperando unos segundos entre ambos no hubo ningún fallo. Es un fallo
intermitente del instalador de NSIS en este Windows 11 (compilación 26300); no depende del código de
MyTv (las instalaciones silenciosas de la actualización automática, que son las que importan, funcionaron
en todas las pruebas). Anotado para T047.

## U-13 · Validación del quickstart (T047) y revisión final (T049), 2026-12-11

Hecha en un Windows 11 (compilación 26300) con instaladores 1.0.0 y 1.1.0 generados con `npm run package:windows`
y el feed local de `tools/update-server.mjs`. Para leer la pantalla y cerrar ventanas se usó
el puerto de depuración de Electron y mensajes Win32 (herramientas de prueba, no parte de la app).

| § | Paso | Resultado |
|---|------|-----------|
| 4.1.1 | Primer paso: elegir idioma, español preseleccionado | ✅ |
| 4.1.2 | Textos del asistente en el idioma elegido | ✅ en español; en inglés se comprobó el aviso de carpeta protegida y los textos propios (`LangString`). La ventana *Installer Language* sale siempre en inglés (es de NSIS y sale antes de elegir idioma). |
| 4.1.3 | Carpeta protegida (`C:\Program Files`) | ✅ aviso y vuelta a la carpeta, en español e inglés |
| 4.1.4 | Sin permisos de administrador | ✅ en el asistente y en todas las instalaciones silenciosas |
| 4.1.5 | Casilla "Abrir MyTv" marcada | ✅ (el botón se llama **Terminar** en español, no "Finalizar") |
| 4.1.6 | Acceso en escritorio y menú Inicio | ✅ los dos existen tras instalar y desaparecen al desinstalar (4.5.4) |
| 4.1.7 | Icono en ventana y barra de tareas | ✅ indirecto: el icono está en `MyTv.exe` (spike 1). La mirada a la barra de tareas la tiene que hacer una persona. |
| 4.1.8 | Ajustes → "Versión 1.0.0" | ✅ (y "Version 1.1.0" tras actualizar, en inglés) |
| 4.1.9 | SC-001: menos de 5 minutos para una persona sin conocimientos | ⏳ **Pendiente de una persona.** Con el asistente, la instalación en sí tarda unos segundos. |
| 4.2.1–3 | Actualizar: pantalla con progreso y "Omitir", "Instalando…", reabre sola en la 1.1.0 | ✅ en español y en inglés ("Updating to version 1.1.0…", "Installing…", "Skip"). **SC-002: 42 s** desde el doble clic hasta la app reabierta (feed local; con GitHub depende de la conexión para 118 MB). |
| 4.2.4 | Sesión, Mi lista, preferencias intactas | ✅ con sesión iniciada: tras actualizar son idénticas (salvo la fecha de caducidad de la cuenta, que la app renueva sola al abrir). |
| 4.2.5 | Sin actualización: sin pantalla de progreso | ✅ **SC-003**: la comprobación tarda 2–4 ms con feed local, ~35–280 ms contra GitHub (sin ninguna *Release* nuestra publicada), ~2,3 s con el feed apagado y 10 s como máximo con el feed colgado. |
| 4.2.6 | Actualización en inglés | ✅ |
| 4.2.7 | Segundo doble clic durante la actualización (FR-019) | ✅ no se abre otra MyTv (un solo proceso principal) y el feed recibe una sola petición de `latest.yml` y una sola descarga. |
| 4.3 | Omitir | ✅ abre la 1.0.0 sin aviso y vuelve a intentarlo al abrir de nuevo |
| 4.4.1–7 | Fallos | ✅ los siete: ver la tabla de U-12 (sin conexión/feed apagado, `--cut`, SHA-512 alterado, cerrar a mitad, 0.9.0, instalador matado). |
| 4.5 | Desinstalar: pregunta con "No" por defecto, conserva o borra datos, quita accesos | ✅ la pregunta en español; en silencio no pregunta y conserva los datos; los accesos se quitan. La pregunta en inglés se comprobó solo por el mecanismo de `LangString`. |
| §5 / T048 | Publicación real en GitHub | ⏳ **No hecha**: necesita el `GH_TOKEN` del responsable y publicar de verdad en `Jose931/MyTv`. Se dejó todo listo (`npm run publish:windows`, `docs/publicar-version.md`) y se comprobó que `package:windows` no publica nada. |

**Desviaciones respecto a lo escrito en el quickstart**

1. Para generar la 1.1.0 se cambió `version` en `package.json` temporalmente y se restauró igual que estaba, en vez de
   `npm version … --no-git-tag-version` (que también toca `package-lock.json`).
2. El botón final del asistente se llama **Terminar** en español (texto de NSIS), no "Finalizar".
3. Con la carpeta de datos intacta, la sesión cambia solo en `expiresAt` (la app la renueva al arrancar).
4. Instalación silenciosa y fallos de `System.dll`: ver "Actualización del aviso (T050)" en U-12.

**Revisión final contra la constitución (T049)**

- [x] I. Solo dos dependencias nuevas: `electron-updater` (ejecución) y `rcedit` (desarrollo) en `package.json`.
- [x] II. Textos nuevos en `es.json` y `en.json` (la prueba de paridad de claves pasa), instalador y desinstalador en ES y EN, guía de instalación en ES (`docs/instalacion-windows.md`) y EN (`docs/en/windows-installation.md`) enlazadas entre sí; la guía de publicación solo en español, para el responsable (FR-022). Excepción inevitable: la ventana *Installer Language* de NSIS.
- [x] III. Nada fuera de la spec: `webos/` sin cambios (`git status webos` vacío) y `node tools/build.mjs --platform webos` compila; la pantalla de actualización y la versión en Ajustes solo existen en Windows.
- [~] IV. La validación se ha hecho con la app y Windows, pero con ayuda de herramientas de prueba. Quedan para una persona no técnica: SC-001 (cronometrar) y la mirada a iconos en la barra de tareas.
- [x] V. `git grep` de `ghp_`/`github_pat_` no encuentra nada en lo versionado; `.gitignore` sigue excluyendo `.env` y `.env.*`; la app no usa credenciales para actualizar.

## Resumen de dependencias nuevas

| Dependencia | Tipo | Motivo |
|-------------|------|--------|
| `electron-updater` | ejecución (`dependencies`) | U-01: comprobar, descargar, verificar e instalar actualizaciones |
| `rcedit` | desarrollo (`devDependencies`) | U-08: poner el icono en `MyTv.exe` sin las herramientas de firma |
