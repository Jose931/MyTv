# Contrato: pantalla completa en Windows (proceso principal, puente y plataforma)

**Feature**: [spec.md](../spec.md) · **Decisiones**: [research.md](../research.md) D-06 a D-09 · **Datos**: [data-model.md §1](../data-model.md)

Amplía [spec 001 platform-adapter.md](../../001-mytv-iptv-player/contracts/platform-adapter.md) (§3, ventanas de Windows). Lo que no se menciona sigue igual. La TV no cambia (FR-023).

## 1. Proceso principal ([windows/main.js](../../../windows/main.js))

### Maximizar es pantalla completa (FR-017)

```text
videoWin 'maximize'  (botón, doble clic en la barra de título, arrastrar arriba y, según S-2, Windows + ↑)
  └─ si no se está ya cambiando:
       unmaximize()
       setFullScreen(true)
videoWin 'enter-full-screen'  → syncBounds() (ya existe) · guardar { fullscreen: true, display }
videoWin 'leave-full-screen'  → syncBounds() (ya existe) · guardar { fullscreen: false }
```

| Regla | Detalle |
|---|---|
| Una marca evita volver a entrar | Mientras dura el cambio, no se atiende otro `maximize` |
| Las tres ventanas, encima del monitor | `canvasWin` y `uiWin` copian `getContentBounds()` de `videoWin` (FR-018). La interfaz se escala con su `resize` (`fit()` en [main.tsx](../../../src/main.tsx)), y mpv se ajusta a su ventana |
| Volver a la ventana normal | Con el tamaño y la posición de antes de maximizar (US3-3). Si el spike S-1 muestra que Electron no los recupera, se guardan con `getNormalBounds()` al recibir `maximize` y se aplican en `leave-full-screen` |
| Barra de tareas | No se ve (SC-005). Si el spike S-1 muestra que sí, `videoWin.setAlwaysOnTop(true, 'screen-saver')` mientras dure la pantalla completa (research D-07) |
| Alt+Tab, tecla Windows | Como con cualquier programa a pantalla completa. Al volver, sigue a pantalla completa |
| Segunda apertura | `second-instance` trae al frente la que ya está abierta (como hoy), que sigue a pantalla completa |
| Alt+F4 | Cierra `uiWin` y, con ella, la app (FR-022), como hoy |

### Quitar la pantalla completa

| Desde | Cómo |
|---|---|
| Esc en la primera pantalla, o el botón "atrás" del ratón | IPC `window:leaveFullScreen` desde la interfaz (§2, §3). Si `videoWin.isFullScreen()`, `setFullScreen(false)`; si no, nada |
| Windows + ↓, desde cualquier pantalla | Según el resultado del spike S-2 (research D-08). Siempre con el mismo efecto: `setFullScreen(false)`, sin cambiar de pantalla dentro de la app (FR-019a) |

### Abrir la app (FR-021)

1. Antes de crear las ventanas: `readState(path.join(app.getPath('userData'), 'window-state.json'))`.
2. Si `fullscreen` es `true`:
   - `pickDisplay(state.display, screen.getAllDisplays(), screen.getPrimaryDisplay())` dice en qué monitor;
   - `videoWin` se crea con 1 280 × 720, centrada en ese monitor, y se pone a pantalla completa antes de `show()`.
3. Si no: como hoy.

## 2. Módulo [windows/window-state.js](../../../windows/window-state.js) (nuevo)

CommonJS, sin Electron dentro, para poder probarlo como `mpv.js`.

```js
/** Lee el fichero. Si falta, está dañado o no tiene el formato esperado: { fullscreen: false }. Nunca lanza. */
function readState(file) → { fullscreen: boolean, display?: { x, y, width, height } }

/** Escribe el fichero. Si no se puede escribir, se ignora: la app no se rompe. */
function writeState(file, state) → void

/**
 * Monitor en el que abrir: el que contiene el centro de `saved` o, si no hay ninguno o no se pasa `saved`,
 * el principal. `displays` y `primary` tienen la forma de screen.getAllDisplays() y getPrimaryDisplay().
 */
function pickDisplay(saved, displays, primary) → display

/** Normaliza lo leído: solo acepta `fullscreen === true` y un `display` con cuatro números finitos. */
function parseState(value) → { fullscreen: boolean, display?: … }

module.exports = { readState, writeState, pickDisplay, parseState };
```

- Escritura síncrona (`fs.writeFileSync`): el fichero ocupa menos de 100 bytes y solo se escribe al entrar y al salir de la pantalla completa.
- Hay que añadirlo a `files` en [windows/electron-builder.yml](../../../windows/electron-builder.yml).

### Casos de prueba (`tests/unit/window-state.test.ts`)

| Id | Entrada | Resultado |
|---|---|---|
| W-1 | No existe el fichero | `{ fullscreen: false }` |
| W-2 | Contenido que no es JSON | `{ fullscreen: false }` |
| W-3 | `{ "fullscreen": "yes" }`, `{ "fullscreen": 1 }`, `null`, `[]` | `{ fullscreen: false }` |
| W-4 | `{ "fullscreen": true, "display": { x: 0, y: 0, width: 1920, height: 1080 } }` | El mismo objeto |
| W-5 | `display` con un campo que no es un número, o que falta | `fullscreen: true` sin `display` |
| W-6 | Escribir y leer `{ fullscreen: true, display }` | Lo mismo que se escribió |
| W-7 | `pickDisplay` con el centro guardado dentro del segundo monitor | El segundo monitor |
| W-8 | `pickDisplay` con un monitor que ya no está conectado (el centro no cae en ninguno) | El principal |
| W-9 | `pickDisplay` sin `saved` | El principal |

## 3. Puente ([windows/preload.js](../../../windows/preload.js)) y plataforma

```js
// preload.js: un método nuevo en window.mytvNative
leaveFullScreen() { ipcRenderer.send('window:leaveFullScreen'); }
```

```ts
// src/platform/types.ts: Platform
/** Solo en Windows: quita la pantalla completa si está puesta; si no, no hace nada. */
leaveFullScreen?(): void;
```

- En `windowsPlatform()` ([src/platform/index.ts](../../../src/platform/index.ts)), llama a `window.mytvNative.leaveFullScreen()`.
- En la TV y en el navegador de desarrollo queda sin definir.
- La interfaz `MytvNative` de [src/platform/windows/http.ts](../../../src/platform/windows/http.ts) gana `leaveFullScreen(): void`.

No se expone nada más: ni el estado de la ventana ni la ruta del fichero.

## 4. Spikes del primer paso de la US3

Se hacen en Windows 10 y en Windows 11 con `npm run dev:windows` y, al final, con la app instalada. El resultado se apunta en [research.md](../research.md) antes de seguir.

| Spike | Pasos | Se anota |
|---|---|---|
| S-1 | Maximizar con el botón, con doble clic en la barra de título y arrastrando la ventana arriba. Reproducir un vídeo. Quitar la pantalla completa | Si se ve la barra de tareas, cuánto tarda, si hay parpadeo, si el vídeo ocupa todo y si la ventana vuelve a su tamaño |
| S-2 | Con un registro provisional de `before-input-event` en `uiWin` y de `hookWindowMessage(0x0112)` en `uiWin` y `videoWin`, pulsar Windows + ↓ y Windows + ↑ en ventana normal y a pantalla completa | Qué aviso llega y qué hace Windows con la ventana. Con eso se elige la opción 1, 2 o 3 de D-08 y se quita el registro provisional |
