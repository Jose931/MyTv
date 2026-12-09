# Implementation Plan: MyTv – Reproductor IPTV para TV LG y Windows

**Branch**: `001-mytv-iptv-player` (se trabaja sobre `master`, según la spec) | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-mytv-iptv-player/spec.md`

## Summary

MyTv es un reproductor IPTV para cuentas **Xtream Codes** que se usa en **TV LG (webOS 4.0+)** con
el mando y en **Windows** con teclado y ratón, con aspecto de plataforma de streaming: acceso,
catálogo por tipo y categoría, fichas, buscador sin acentos, reproducción con audio y subtítulos,
Seguir viendo, Mi lista, guía de TV, ajustes de cuenta, ES/EN y un registro local de errores.

Enfoque técnico: **una sola app web** (TypeScript + Preact, compilada con esbuild a un script
clásico compatible con Chromium 53) que se empaqueta como **app webOS** y como **app Electron**.
Lo que cambia entre plataformas queda tras una interfaz `Platform`:

- **webOS**: `<video>` nativo para reproducir y un pequeño **servicio JS** dentro del paquete para
  las peticiones al proveedor (las apps instaladas en webOS sufren CORS).
- **Windows**: **mpv** controlado por JSON IPC, dibujando el vídeo bajo una ventana de interfaz
  transparente, para soportar MKV/AC3/subtítulos incrustados que Chromium no reproduce.

Todo se guarda en el dispositivo (IndexedDB para el catálogo, localStorage para lo demás). No hay
servidor propio. Detalle y alternativas en [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.x (strict), compilado a JavaScript con objetivo `chrome53`
(script clásico IIFE). Servicio webOS en JavaScript CommonJS sin compilar (Node.js 8 de webOS 4).
Proceso principal de Electron en JavaScript (Node.js de Electron).

**Primary Dependencies**:
- Ejecución: `preact` (interfaz).
- Windows: `electron` (escritorio), `mpv.exe` (binario incluido en el instalador, no paquete npm).
- Desarrollo: `esbuild` (compilación), `typescript` (comprobación de tipos), `vitest` (pruebas),
  `electron-builder` (instalador), `@webos-tools/cli` (empaquetar/instalar en la TV; ya en la guía).

**Storage**: en el dispositivo. IndexedDB (catálogo por cuenta) y localStorage (sesión, cuentas,
preferencias, Seguir viendo y Mi lista por cuenta, registro de errores por dispositivo). Ver
[data-model.md](./data-model.md).

**Testing**: Vitest para la lógica de `src/core/` (mapeo Xtream, normalización, orden, búsqueda,
progreso, Mi lista, registro de errores, paridad ES/EN); servidor Xtream simulado
(`tools/mock-xtream.mjs`) para desarrollo y para provocar errores; validación final manual con
[quickstart.md](./quickstart.md) usando solo la app.

**Target Platform**: TV LG con **webOS 4.0 o posterior** (2018+, Chromium 53+) y **Windows 10/11
de 64 bits**.

**Project Type**: app cliente multiplataforma (app web de TV + app de escritorio), sin backend.

**Performance Goals**: acceso inicial + catálogo < 2 min (SC-001); arranque con sesión < 10 s
(SC-002); búsqueda < 2 s (SC-004); < 0,5 s por pulsación con 50.000 títulos (SC-010); continuar a
< 10 s del punto guardado (SC-007).

**Constraints**: servidor: 30 s **sin datos** → error (no 30 s totales); reconexión en reproducción
60 s; Chromium 53 (sin módulos ES, sin CSS Grid, `gap` ni `sticky`); CORS en webOS; credenciales
solo en el dispositivo y fuera del código; registro sin contraseñas ni URLs; ES por defecto + EN.

**Scale/Scope**: 1 usuario, 1 cuenta activa (varias cuentas sucesivas); catálogos de hasta
~50.000 títulos; ~14 pantallas; 2 idiomas.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cómo se cumple | Estado |
|-----------|----------------|--------|
| **I. Simplicidad ante todo** | Una sola base de código web para las dos plataformas. Una dependencia de ejecución (Preact). esbuild en lugar de Vite + plugin legacy. Envoltorio propio de IndexedDB de ~40 líneas en vez de librería. Navegación espacial propia y pequeña. Sin backend. La complejidad que sí se añade (servicio webOS, mpv con dos ventanas, IndexedDB, virtualización) está justificada en *Complexity Tracking*. | ✅ (con justificaciones) |
| **II. Español de España, con opción de inglés** | Todos los textos en `src/core/i18n/es.json` y `en.json`; ES por defecto; cambio en Ajustes que se recuerda; prueba automática de que ambos ficheros tienen las mismas claves; guías de instalación en español. | ✅ |
| **III. Cero alcance fantasma** | El diseño solo cubre lo de la spec. Se descartan expresamente: XMLTV completo, M3U, transcodificación, extracción de subtítulos, control de volumen propio, firma de código, sincronización. Nada de perfiles, control parental, descargas ni grabación. El servidor simulado y el spike son herramientas de desarrollo, no funciones de la app. | ✅ |
| **IV. Verificable por una persona no técnica** | [quickstart.md](./quickstart.md) §4 traduce cada escenario y cada SC a pasos "abro / pulso / veo" en la app, con usuarios simulados para provocar los errores. | ✅ |
| **V. Respeto por los datos del usuario** | Solo se piden servidor, usuario y contraseña. Las credenciales solo van al proveedor (en webOS, a través de un servicio local de la propia TV, nunca de un proxy externo). Contraseña borrada al cerrar sesión. Registro de errores saneado (sin contraseña ni URLs). Credenciales de prueba en `.env.local` (ignorado por git); `fixtures-local/` ignorado. | ✅ |
| Restricciones: dependencias con motivo | Cada dependencia tiene su motivo en [research.md](./research.md) (R-03, R-05, R-12, R-15, R-16). | ✅ |

**Resultado previo a la Fase 0**: PASA. **Re-evaluación tras la Fase 1**: PASA. El diseño
(data-model, contratos, quickstart) no añade funcionalidad fuera de la spec y mantiene las
justificaciones de complejidad listadas abajo.

## Project Structure

### Documentation (this feature)

```text
specs/001-mytv-iptv-player/
├── spec.md
├── plan.md              # Este fichero
├── research.md          # Fase 0: decisiones técnicas (R-01 … R-16)
├── data-model.md        # Fase 1: entidades, almacenamiento y estados
├── quickstart.md        # Fase 1: compilar, ejecutar y validar
├── contracts/
│   ├── xtream-api.md        # API del proveedor que se consume
│   ├── platform-adapter.md  # Interfaz Platform + servicio webOS + puente Electron/mpv
│   └── ui-navigation.md     # Pantallas, teclas y reproductor
├── checklists/
│   └── requirements.md
└── tasks.md             # Fase 2 (/speckit-tasks; no lo crea este comando)
```

### Source Code (repository root)

```text
src/
├── index.html
├── main.tsx                 # arranque: polyfills, plataforma, idioma, sesión
├── polyfills.ts             # solo lo que falta en Chromium 53 (R-02)
├── core/                    # lógica sin interfaz (probada con Vitest)
│   ├── xtream.ts            # cliente y mapeo de la API (contracts/xtream-api.md)
│   ├── server-url.ts        # normalización del servidor
│   ├── session.ts           # cuentas, sesión, caducidad
│   ├── catalog.ts           # descarga, orden, categorías, búsqueda sin acentos
│   ├── catalog-store.ts     # IndexedDB
│   ├── progress.ts          # Seguir viendo
│   ├── mylist.ts            # Mi lista
│   ├── epg.ts               # guía de TV (caché 15 min)
│   ├── errorlog.ts          # registro de errores (50, saneado)
│   ├── storage.ts           # localStorage con prefijo mytv.v1
│   └── i18n/ (index.ts, es.json, en.json)
├── platform/
│   ├── types.ts             # interfaz Platform / Player (contracts/platform-adapter.md)
│   ├── index.ts             # getPlatform()
│   ├── webos/ (http.ts, player.ts, keys.ts)
│   └── windows/ (http.ts, player.ts, keys.ts)
├── app/                     # interfaz Preact
│   ├── nav/ (spatial.ts, keys.ts, router.ts)
│   ├── components/ (Card, Row, Grid, Dialog, ErrorDialog, Banner, ProgressBar, TextInput,
│   │               BackButton, ChannelPanel)
│   ├── screens/ (Login, Loading, Home, Section, Category, MovieDetail, SeriesDetail,
│   │            Search, Player, ChannelGuide, Settings, ErrorLog)
│   └── player/ (Controls, TracksMenu, NextEpisode, Reconnecting, LiveInfo)
└── styles/ (app.css)

webos/
├── appinfo.json
├── icon.png, largeIcon.png
└── service/ (package.json, services.json, index.js)   # com.mytv.app.service

windows/
├── main.js                  # ventanas (vídeo + interfaz), ciclo de vida
├── preload.js               # puente window.mytvNative
├── mpv.js                   # proceso mpv + JSON IPC por named pipe
├── electron-builder.yml
└── resources/mpv/README.md  # cómo colocar mpv.exe (binario no versionado)

tests/unit/                  # *.test.ts de src/core
tools/
├── build.mjs                # esbuild → dist/ (+ copia por plataforma)
└── mock-xtream.mjs          # servidor Xtream simulado

docs/
├── instalacion-lg-webos.md  # existente; se completa el paso 5 con el .ipk real
└── instalacion-windows.md   # nueva (FR-032)
```

**Structure Decision**: proyecto único. `src/` contiene toda la app común; `src/platform/` aísla
las diferencias; `webos/` y `windows/` contienen solo el empaquetado y el código nativo de cada
plataforma (servicio JS y proceso principal de Electron). No hay backend.

## Orden de implementación (guía para /speckit-tasks)

1. **Spike** en dispositivos reales (research R-14) — puede cambiar R-05.
2. Base: compilación, polyfills, i18n, storage, plataforma (HTTP), servidor simulado.
3. US1 (acceso + catálogo) → US2 (explorar + reproducir) — juntas forman el MVP.
4. US3 (búsqueda), US4 (audio/subtítulos), US5 (cuenta, idioma, registro de errores).
5. US6 (Seguir viendo, Mi lista), US7 (guía de TV).
6. Empaquetado, guías de instalación, validación completa con quickstart.md.

## Riesgos conocidos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| En webOS, los subtítulos incrustados en MKV no siempre aparecen en `textTracks` (R-06) | En la TV algunas películas mostrarán "No hay subtítulos disponibles" aunque los tengan; en Windows sí se verán | Comprobarlo en el spike con contenido real; si se confirma, avisar al usuario y, si lo quiere resolver, abrir una spec futura |
| Apilado de ventanas Electron + mpv poco fiable (R-05) | Controles descuadrados o sin foco en Windows | Spike primero; plan B documentado (mpv en su ventana con menús propios) |
| Servicio JS de webOS: tiempo de descarga de catálogos grandes (R-04) | SC-001 | Trozos de 256 KB; medir en el spike; el catálogo se guarda en IndexedDB y solo se descarga al acceder, a mano o cada 24 h |
| Proveedores con datos incompletos o tipos inconsistentes (número/texto) | Fichas vacías o errores | Mapeo defensivo con pruebas (contracts/xtream-api.md) |

## Complexity Tracking

> Complejidad añadida que exige justificación (Principio I).

| Complejidad | Por qué hace falta | Alternativa más simple descartada porque |
|-------------|--------------------|------------------------------------------|
| Servicio JS de webOS (`com.mytv.app.service`) | Las apps instaladas en webOS aplican CORS y muchos proveedores Xtream no envían cabeceras CORS | `fetch` directo falla con esos proveedores; un proxy externo vería las credenciales (FR-004) |
| mpv + dos ventanas en Windows | Chromium no reproduce AC3/E-AC3, MPEG-TS/HLS sin librerías, ni expone subtítulos MKV: incumpliría FR-020/FR-022 | `<video>` en Electron deja sin reproducir o sin subtítulos gran parte del catálogo; ffmpeg como proxy es más código y no resuelve subtítulos |
| IndexedDB además de localStorage | El catálogo (decenas de MB) no cabe en localStorage (~5 MB) | Descargar el catálogo en cada arranque incumple SC-002 |
| Listas virtualizadas + navegación espacial propia | 50.000 títulos con el mando a < 0,5 s por pulsación (SC-010, FR-029) | Pintar todo el DOM bloquea la TV; las librerías de navegación espacial asumen DOM completo |
| Preact (dependencia de ejecución) | ~14 pantallas con estado; menos código y menos errores que DOM a mano | DOM a mano: más código y más frágil; React/Lit/Enact son más pesados o no funcionan en Chromium 53 |
| Servidor Xtream simulado (herramienta de desarrollo) | Verificar errores (caducada, límite, sin respuesta) y 50.000 títulos sin depender de la cuenta real | Solo la cuenta real no permite provocar esos casos |
