# Contrato: interfaz `Platform` (frontera entre la app y cada plataforma)

**Tipo**: interfaz interna entre la app común (`src/app`, `src/core`) y las implementaciones de
webOS y Windows. Es la única parte del código que cambia entre plataformas.
**Referencias**: [research.md R-01, R-04, R-05, R-06, R-13](../research.md)

La app obtiene la plataforma una vez al arrancar (`getPlatform()`), según exista
`window.mytvNative` (Windows/Electron) o `window.PalmSystem` (webOS).

## 1. Interfaz común (TypeScript)

```ts
interface Platform {
  id: 'webos' | 'windows';

  /** Descarga una URL y devuelve el texto. Rechaza con HttpError si pasan
   *  30 s sin recibir datos ('timeout'), si no hay red ('offline'),
   *  si no se puede conectar ('unreachable') o si el código HTTP es >= 400 ('http', status). */
  getText(url: string, onProgress?: (bytes: number) => void): Promise<string>;

  /** Indica si el dispositivo tiene red (para distinguir 'offline'). */
  isOnline(): boolean;

  /** Crea el reproductor para la pantalla de reproducción. */
  createPlayer(host: HTMLElement): Player;

  /** Traduce un KeyboardEvent a una acción de la app, o null si no aplica. */
  mapKey(e: KeyboardEvent): AppKey | null;

  /** Sale de la app (Atrás en la pantalla de inicio en webOS; cerrar ventana en Windows). */
  exit(): void;
}

type AppKey =
  | 'up' | 'down' | 'left' | 'right' | 'ok' | 'back'
  | 'play' | 'pause' | 'playPause' | 'stop' | 'forward' | 'rewind'
  | 'channelUp' | 'channelDown' | 'info';

interface Track { id: string; label: string; language: string | null; selected: boolean }

interface Player {
  load(url: string, opts: { startSec?: number; live: boolean }): void;
  play(): void;
  pause(): void;
  seek(toSec: number): void;
  readonly currentSec: number;
  readonly durationSec: number | null;      // null en directo
  audioTracks(): Track[];
  textTracks(): Track[];                    // sin la opción "Desactivados" (la añade la UI)
  selectAudio(id: string): void;            // sin volver al principio (FR-022)
  selectText(id: string | null): void;      // null = desactivar subtítulos
  on(event: PlayerEvent, cb: (info?: unknown) => void): () => void;
  destroy(): void;
}

type PlayerEvent =
  | 'playing' | 'paused' | 'time'           // 'time' ~ cada 1 s
  | 'stalled'                               // sin datos: inicia el flujo "Reconectando…" (R-09)
  | 'ended'
  | 'tracks'                                // cambian las pistas disponibles
  | 'error';                                // fallo del contenido: la UI aplica R-08
```

Reglas comunes:

- La UI de reproducción (controles, menú de audio/subtítulos, cuenta atrás, "Reconectando…",
  guía) es **la misma** en las dos plataformas y solo habla con `Player`.
- `label` de una pista: idioma legible en el idioma de la app (p. ej. "Inglés"); si no hay idioma,
  "Pista 1", "Pista 2"… (traducido).

## 2. webOS

### 2.1 `getText` → servicio JS `com.mytv.app.service`

Llamada Luna desde la app:

```text
luna://com.mytv.app.service/fetch
  { "url": "<url>", "idleTimeoutMs": 30000, "subscribe": true }
```

Respuestas (suscripción, en orden):

```jsonc
{ "returnValue": true, "subscribed": true, "event": "start", "status": 200 }
{ "returnValue": true, "event": "chunk", "seq": 0, "data": "<≤ 256 KB de texto>" }
{ "returnValue": true, "event": "chunk", "seq": 1, "data": "..." }
{ "returnValue": true, "event": "end", "bytes": 31457280 }
// o, en cualquier momento:
{ "returnValue": false, "errorCode": "timeout" | "unreachable" | "http", "status": 404 }
```

- La app concatena los trozos en orden de `seq`; si falta uno → error `unreachable`.
- El servicio sigue redirecciones (máx. 5) y acepta `http` y `https`.
- El servicio no escribe en disco ni en el log del sistema la URL completa.
- `isOnline()`: `navigator.onLine`.

### 2.2 `Player` → `<video>`

- `load`: asigna `src`; `startSec` se aplica en `loadedmetadata`.
- Pistas: `video.audioTracks` (activar una, desactivar el resto) y `video.textTracks`
  (`mode = 'showing'` / `'disabled'`).
- `stalled`: evento `waiting`/`stalled` sostenido > 5 s o `error` con `MEDIA_ERR_NETWORK`.
- `error`: `MEDIA_ERR_DECODE` / `MEDIA_ERR_SRC_NOT_SUPPORTED`.

### 2.3 `appinfo.json` (campos relevantes)

```json
{
  "id": "com.mytv.app",
  "type": "web",
  "main": "index.html",
  "title": "MyTv",
  "disableBackHistoryAPI": true,
  "resolution": "1920x1080"
}
```

## 3. Windows (Electron)

### 3.1 Puente `window.mytvNative` (preload, `contextIsolation: true`, sin `nodeIntegration`)

```ts
interface MytvNative {
  getText(url: string, idleTimeoutMs: number): Promise<string>;   // HTTP en el proceso principal
  mpv: {
    start(): Promise<void>;                 // arranca mpv.exe dentro de la ventana de vídeo
    command(args: (string | number)[]): Promise<unknown>;   // JSON IPC 'command'
    set(name: string, value: unknown): Promise<void>;       // 'set_property'
    get(name: string): Promise<unknown>;                    // 'get_property'
    observe(name: string): void;                            // 'observe_property'
    onEvent(cb: (e: { event: string; name?: string; data?: unknown }) => void): () => void;
    stop(): Promise<void>;                  // cierra mpv.exe
  };
  setVideoMode(on: boolean): void;          // UI transparente (true) u opaca (false)
  quit(): void;
}
```

- `getText` lo resuelve el proceso principal con `fetch` de Node y un temporizador de 30 s que se
  reinicia con cada trozo recibido (R-09). Sin CORS.
- El puente **solo** expone estos métodos; la interfaz no tiene acceso a Node ni al sistema de
  ficheros.

### 3.2 `Player` → mpv

Arranque: `mpv.exe --wid=<HWND de la ventana de vídeo> --idle=yes --config=no
--input-ipc-server=\\.\pipe\mytv-mpv-<pid> --no-input-default-bindings --input-vo-keyboard=no
--osc=no --osd-level=0 --hwdec=auto-safe --keep-open=yes --network-timeout=30 --ytdl=no`

| `Player` | mpv |
|----------|-----|
| `load(url, {startSec})` | `loadfile <url> replace` con opción `start=<startSec>` |
| `play` / `pause` | `set pause false/true` |
| `seek(s)` | `seek <s> absolute` |
| `currentSec` / `durationSec` | `observe time-pos`, `duration` |
| `audioTracks` / `textTracks` | `observe track-list` (filtrando `type` = `audio` / `sub`) |
| `selectAudio(id)` / `selectText(id)` | `set aid <id>` / `set sid <id \| no>` |
| `ended` | `eof-reached = true` |
| `stalled` | `paused-for-cache = true` durante > 5 s, o `end-file` con `reason = error` y causa de red |
| `error` | `end-file` con `reason = error` sin causa de red |

### 3.3 Ventanas

- **Ventana de vídeo** (padre): la que aparece en la barra de tareas, fondo negro; su HWND se
  pasa a mpv.
- **Ventana de interfaz** (hija, `transparent: true`, sin marco): siempre encima de la de vídeo,
  mismos límites (se sincronizan en `move`, `resize`, maximizar y pantalla completa). Fondo opaco
  fuera del reproductor (`setVideoMode(false)`), transparente en el reproductor.
- Plan B si el spike falla: ver [research.md R-05](../research.md).
