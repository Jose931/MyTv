# Implementation Plan: MyTv – Instalador de escritorio y actualización automática al iniciar

**Branch**: `002-desktop-installer-autoupdate` (se trabaja sobre `master`, según la spec) | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-desktop-installer-autoupdate/spec.md`

## Summary

MyTv para Windows pasa de un instalador de un clic a un **asistente** (idioma ES/EN, carpeta
elegible, casilla "Abrir MyTv") con **icono de televisor**. Al abrirse, la app **comprueba la
última versión publicada** en las *Releases* del repositorio público. Si es más nueva, la
**descarga con progreso**, permite **"Omitir"**, la **instala en silencio** y se **vuelve a abrir
sola**. Ante cualquier fallo, sigue con la versión instalada. El desinstalador pregunta si borrar
los datos. El responsable publica cada versión desde su ordenador con un comando.

Enfoque técnico ([research.md](./research.md)):

- **`electron-updater`** (proveedor GitHub, sin credenciales) en el proceso principal de Electron:
  comparación de versiones, SHA-512, descarga cancelable, `quitAndInstall` silencioso (U-01).
- La **pantalla de actualización** es una pantalla más de la app Preact, conectada por un puente
  nuevo `mytvNative.updates`. Así reutiliza el i18n, los estilos y la navegación (U-02, U-03).
- **NSIS asistido** de electron-builder con un `installer.nsh` pequeño: idioma por defecto, texto
  de la casilla final, carpeta protegida y pregunta de borrar datos (U-05 … U-07).
- **Icono**: el logo del usuario ([assets/logo/](../../assets/logo/)), convertido a un `.ico` con
  sus versiones de 16 a 256 px. `rcedit` en `afterPack` lo mete en `MyTv.exe` (U-08, FR-029).
- **Publicación** con `electron-builder --publish always` y `GH_TOKEN` solo en el ordenador del
  responsable (U-10).

## Technical Context

**Language/Version**: TypeScript 5.x (interfaz, igual que la spec 001). JavaScript CommonJS en el
proceso principal de Electron (`windows/*.js`) y en las herramientas (`tools/*.cjs|mjs`). NSIS
(script `windows/build/installer.nsh`).

**Primary Dependencies**:
- Ya existentes: `electron` 33, `electron-builder` 25, `preact`, `esbuild`, `vitest`.
- Nuevas: `electron-updater` (ejecución, U-01) y `rcedit` (desarrollo, U-08).

**Storage**: sin datos nuevos. Los datos de la spec 001 siguen en `%APPDATA%\mytv` y se protegen en
instalaciones y actualizaciones ([data-model.md](./data-model.md) §4).

**Testing**: Vitest para `src/core/update.ts` y la paridad ES/EN. Feed local
`tools/update-server.mjs` (con `--slow` y `--cut`) más `MYTV_UPDATE_FEED` para provocar éxito,
"Omitir" y fallos. Validación final manual con [quickstart.md](./quickstart.md), incluida una
publicación real 1.0.0 → 1.1.0.

**Target Platform**: Windows 10/11 de 64 bits. La TV LG (webOS) queda fuera de alcance y no cambia.

**Project Type**: app de escritorio (Electron) dentro del proyecto único de la spec 001.

**Performance Goals**: sin versión nueva y con conexión doméstica normal, no más de 3 s de espera
adicional al arrancar; sin red o con el feed sin responder, 10 s como mucho (SC-003, FR-016).
La comprobación va en paralelo con la carga del catálogo. Actualización completa en menos de
3 min con conexión doméstica (SC-002). Instalación manual en menos de 5 min (SC-001).

**Constraints**: comprobación ≤ 10 s (FR-016); sin credenciales para actualizar (FR-014); clave
de publicación solo en el ordenador del responsable (FR-028); nunca pedir administrador (FR-002);
no cambiar el `name` de `package.json`, porque movería la carpeta de datos (U-07); textos ES/EN.

**Scale/Scope**: 1 usuario por ordenador. 1 pantalla nueva (`Updating`), 1 texto nuevo en Ajustes,
~5 claves i18n, 3 textos NSIS, 3 guías (instalación ES y EN, publicación).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cómo se cumple | Estado |
|-----------|----------------|--------|
| **I. Simplicidad ante todo** | Se usan las piezas estándar de electron-builder (NSIS asistido + electron-updater) en lugar de un actualizador propio. La pantalla de actualización reutiliza la interfaz existente. No se guarda estado entre arranques. Descarga completa (sin diferencial). Publicación manual con un comando, sin CI. Solo dos dependencias nuevas, justificadas abajo. | ✅ (con justificaciones) |
| **II. Español de España, con opción de inglés** | Claves nuevas en `es.json` y `en.json` (cubiertas por la prueba de paridad). Instalador y desinstalador en ES (preseleccionado) y EN, con `LangString` propios. Guía de instalación en español (`instalacion-windows.md`) y en inglés (`en/windows-installation.md`). La guía para publicar es para el responsable y va solo en español (FR-022). | ✅ |
| **III. Cero alcance fantasma** | Solo lo que pide la spec y sus Clarifications. La versión en Ajustes se muestra solo en Windows. La TV no se toca. Nada de preguntar antes de actualizar, posponer, versiones beta ni notas de versión. El feed local y `MYTV_UPDATE_FEED` son herramientas de prueba, como el servidor Xtream simulado. | ✅ |
| **IV. Verificable por una persona no técnica** | [quickstart.md](./quickstart.md) §4 recorre cada escenario y SC con pasos "hago / veo" usando la app y Windows. El responsable prepara antes el feed de prueba (§3). | ✅ |
| **V. Respeto por los datos del usuario** | La app actualiza sin credenciales (repo público). `GH_TOKEN` solo en el ordenador del responsable, como variable de entorno de usuario, nunca en el repo ni en `.env*`. Las actualizaciones nunca borran datos. Al desinstalar, el usuario decide si borra su cuenta (contraseña incluida) y sus listas. | ✅ |
| Restricciones: dependencias con motivo | `electron-updater` (U-01) y `rcedit` (U-08), con motivo en [research.md](./research.md). | ✅ |

**Resultado previo a la Fase 0**: PASA. **Re-evaluación tras la Fase 1**: PASA. Los contratos y el
modelo de datos no añaden funciones fuera de la spec. El único texto nuevo que la spec no nombra
literalmente ("Instalando…" en la pantalla de actualización) es parte de la "pantalla con el
progreso" de FR-010.

## Project Structure

### Documentation (this feature)

```text
specs/002-desktop-installer-autoupdate/
├── spec.md
├── plan.md                 # Este fichero
├── research.md             # Fase 0: decisiones U-01 … U-12
├── data-model.md           # Fase 1: versiones, estado de la actualización, datos del usuario
├── quickstart.md           # Fase 1: preparar feed de prueba y validar usando la app
├── contracts/
│   ├── update-bridge.md        # Platform.updates, puente IPC, reglas del proceso principal, pantalla Updating
│   └── installer-release.md    # Asistente, desinstalador, actualización silenciosa, icono, Releases
├── checklists/
│   └── requirements.md
└── tasks.md                # Fase 2 (/speckit-tasks; no lo crea este comando)
```

### Source Code (repository root)

Solo se listan los ficheros nuevos (➕) o modificados (✏️) por esta feature.

```text
package.json                     ✏️ dependencia electron-updater, devDependency rcedit,
                                    script publish:windows (versión sigue en 1.0.0)
src/
├── main.tsx                     ✏️ boot(): comprobación en paralelo + decisión (contracts/update-bridge.md §4)
├── core/
│   ├── update.ts                ➕ decisión del arranque según el resultado del puente (Vitest)
│   └── i18n/ (es.json, en.json) ✏️ update.title, update.installing, update.skip, update.failed, settings.version
├── platform/
│   ├── types.ts                 ✏️ Updater, UpdateCheck, UpdateResult; Platform.updates?
│   └── windows/updates.ts       ➕ Updater sobre window.mytvNative.updates
└── app/
    ├── nav/router.ts            ✏️ pantalla 'Updating'
    ├── screens/Updating.tsx     ➕ "Actualizando a la versión X…", ProgressBar, Omitir
    └── screens/Settings.tsx     ✏️ "Versión X" (solo Windows)

windows/
├── main.js                      ✏️ autoUpdater (U-01, U-03), IPC update:*, single-instance (U-04), icon en dev
├── preload.js                   ✏️ mytvNative.updates
├── electron-builder.yml         ✏️ nsis asistido, idiomas, accesos, publish github, afterPack
└── build/
    ├── icon.ico                 ➕ generado desde assets/logo (16–256 px), versionado
    └── installer.nsh            ➕ idioma por defecto, "Abrir MyTv", carpeta protegida, pregunta de datos

assets/logo/                     ➕ logo del usuario (ya guardado el 2026-12-11): mytv-icon.svg,
                                    mytv-icon-{16…1024}.png, mytv-logo-{light,dark}.png

tools/
├── build.mjs                    ✏️ define __APP_VERSION__
├── make-ico.mjs                 ➕ PNG 16–256 px → windows/build/icon.ico (se ejecuta a mano una vez)
├── after-pack.cjs               ➕ rcedit: icono y versión en MyTv.exe
└── update-server.mjs            ➕ feed local de pruebas (--slow, --cut)

tests/unit/update.test.ts        ➕

docs/
├── instalacion-windows.md       ✏️ asistente nuevo, SmartScreen, actualización automática, desinstalar (FR-023)
├── en/windows-installation.md   ➕ la misma guía en inglés (FR-023, Principio II)
└── publicar-version.md          ➕ token, npm version, publish:windows, comprobación (FR-022)
```

**Structure Decision**: se mantiene el proyecto único de la spec 001. La lógica sin interfaz va en
`src/core/` (probada con Vitest), lo específico de Windows en `src/platform/windows/` y
`windows/`, y el empaquetado en `windows/build/` y `tools/`. No se toca nada de `webos/`.

## Orden de implementación (guía para /speckit-tasks)

1. **Spike** del instalador ([research.md](./research.md) U-12): icono con `rcedit`, idioma por
   defecto, texto de la casilla, carpeta protegida, carpeta de datos, pregunta al desinstalar,
   paso desde la 1.0.0 de un clic y `quitAndInstall` silencioso en una carpeta elegida.
2. **US1 – Instalador**: `icon.ico` desde el logo, `electron-builder.yml`, `installer.nsh`, `after-pack.cjs`,
   versión en Ajustes, una sola instancia.
3. **US2 – Actualización**: tipos de `Platform`, puente, `autoUpdater` en `main.js`,
   `core/update.ts` con pruebas, pantalla `Updating`, `boot()`.
4. **US3 – Fallos**: tiempo de 10 s, aviso tras fallo, "Omitir", `tools/update-server.mjs`, spike U-12 punto 8 (fallo del instalador silencioso).
5. **US4 – Publicación**: `publish` en `electron-builder.yml`, script `publish:windows`,
   `docs/publicar-version.md`.
6. Guías `docs/instalacion-windows.md` y `docs/en/windows-installation.md`, validación completa con [quickstart.md](./quickstart.md)
   (feed local y publicación real 1.0.0 → 1.1.0) y revisión contra la constitución.

## Riesgos conocidos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| El asistente NSIS sale en inglés en un Windows en inglés aunque se pida español por defecto | FR-005 | Macro `preInit` que fija el idioma (U-05). Se comprueba en el spike. Si falla, se acepta el idioma del sistema con selector y se anota en la guía |
| Antivirus o SmartScreen bloquean el instalador descargado por la propia app | La actualización acaba en "failed" | El aviso y el arranque con la versión anterior ya lo cubren (FR-017). Las descargas hechas por la app no llevan la marca de "descargado de internet", así que SmartScreen normalmente no salta. Se comprueba en quickstart §4.2 |
| `quitAndInstall` no reabre la app en algún equipo | El usuario tiene que abrirla a mano | Se prueba en el spike (U-12 punto 7). La guía explica que basta con volver a abrir MyTv |
| GitHub tarda unos minutos en mostrar una *Release* nueva en su feed | Justo después de publicar no se ve la actualización | Anotado en `publicar-version.md` y en quickstart §5 |
| Una instalación local antigua (1.0.0 de un clic, sin actualizador) no se actualiza sola | Hay que instalar a mano una vez | No hay versiones publicadas: la primera publicada (1.0.0 con esta feature) es la base. Anotado en la guía |
| La instalación silenciosa falla a mitad, con la app ya cerrada | MyTv puede no abrirse hasta reinstalarla a mano | El spike (U-12 punto 8) comprueba qué queda. La guía explica cómo instalar encima sin perder datos. Se descarta guardar una copia de la versión anterior para volver a ella (Principio I; volver atrás está fuera de alcance) |
| Cambiar el `name` de `package.json` en el futuro | Se perderían los datos en la siguiente actualización | Comentario en `package.json` y en [data-model.md](./data-model.md) §4 |

## Complexity Tracking

> Complejidad añadida que exige justificación (Principio I).

| Complejidad | Por qué hace falta | Alternativa más simple descartada porque |
|-------------|--------------------|------------------------------------------|
| Dependencia `electron-updater` | Comprobar, descargar con progreso y cancelación, verificar SHA-512 e instalar en silencio con reinicio (FR-008 … FR-013, FR-024) | Un actualizador propio reescribe todo eso con más código y más errores, y la API de GitHub tiene límite de peticiones sin autenticar |
| Script NSIS propio (`installer.nsh`, ~60 líneas) | Pregunta de borrar datos (FR-027), texto "Abrir MyTv" (FR-025), aviso de carpeta protegida (Edge Case) e idioma por defecto (FR-005): electron-builder no los ofrece como opciones | Sin el script no se cumplen la Clarification 4 ni FR-025 tal como están escritos |
| `rcedit` + `afterPack` | Sin él, `MyTv.exe` y sus accesos directos muestran el icono de Electron (FR-003, FR-004), porque la edición del `.exe` está desactivada (no se puede descomprimir winCodeSign sin administrador) | Activar el modo desarrollador o compilar como administrador cambia la configuración del equipo y hay que recordarlo en cada equipo |
| Feed local de pruebas + `MYTV_UPDATE_FEED` | Provocar "Omitir", descarga cortada y SHA-512 erróneo para verificar FR-013, FR-017 y FR-024 sin ensuciar las *Releases* reales | Probar solo con GitHub no permite provocar esos fallos de forma repetible |
