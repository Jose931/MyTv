// Interfaces de contracts/platform-adapter.md §1.
export type AppKey =
  | 'up' | 'down' | 'left' | 'right' | 'ok' | 'back'
  | 'play' | 'pause' | 'playPause' | 'stop' | 'forward' | 'rewind'
  | 'channelUp' | 'channelDown' | 'info';

export interface Track {
  id: string;
  label: string;
  language: string | null;
  selected: boolean;
}

export type PlayerEvent =
  | 'playing' | 'paused' | 'time'
  | 'stalled'
  | 'ended'
  | 'tracks'
  | 'error';

export interface Player {
  load(url: string, opts: { startSec?: number; live: boolean }): void;
  play(): void;
  pause(): void;
  seek(toSec: number): void;
  readonly currentSec: number;
  readonly durationSec: number | null;
  audioTracks(): Track[];
  textTracks(): Track[];
  selectAudio(id: string): void;
  selectText(id: string | null): void;
  on(event: PlayerEvent, cb: (info?: unknown) => void): () => void;
  destroy(): void;
}

// ---------- Actualización automática (spec 002, contracts/update-bridge.md §1) ----------

export type UpdateCheck =
  | { status: 'none' }
  | { status: 'available'; version: string }; // ej. "1.1.0"

export type UpdateResult = 'installing' | 'cancelled' | 'failed';

export interface Updater {
  /** Nunca falla: cualquier error, falta de red o más de 10 s → { status: 'none' }. */
  check(): Promise<UpdateCheck>;
  /** Descarga e instala la versión de check(). percent: 0–100. Nunca falla: devuelve el resultado. */
  download(onProgress: (percent: number) => void): Promise<UpdateResult>;
  /** Cancela la descarga en curso (botón "Omitir"). download() resuelve 'cancelled'. */
  cancel(): void;
  /** Avisa si quitAndInstall falla al lanzar el instalador (canal update:failed).
   *  La pantalla Updating lo trata como 'failed'. Devuelve la función para darse de baja. */
  onInstallFailed(cb: () => void): () => void;
}

// ---------- Cargador de la TV (spec 006, contracts/cargador.md §2) ----------

/** Copia del contrato de src/loader/main.ts, que no comparte código con la app. No se puede romper. */
export interface MytvLoader {
  /** La app ya ha pintado su primera pantalla. Solo cuenta la primera llamada. */
  ready(): void;
  /** Aviso que toca en esta apertura. */
  readonly notice: 'failed' | 'manual' | null;
  /** Versión pendiente de instalar desde el ordenador. */
  readonly manual: string | null;
  /** El usuario ha aceptado el aviso 'manual'. */
  manualSeen(): void;
}

export interface Platform {
  id: 'webos' | 'windows';
  getText(url: string, onProgress?: (bytes: number) => void): Promise<string>;
  isOnline(): boolean;
  createPlayer(host: HTMLElement): Player;
  mapKey(e: KeyboardEvent): AppKey | null;
  exit(): void;
  /** Solo en Windows. En webOS (y en el navegador de desarrollo) queda sin definir. */
  updates?: Updater;
  /** Solo en la TV: el cargador, que actualiza la app antes de abrirla. */
  loader?: MytvLoader;
  /** Solo en Windows: quita la pantalla completa si está puesta; si no, no hace nada (spec 008). */
  leaveFullScreen?(): void;
}

export type HttpErrorKind = 'timeout' | 'offline' | 'unreachable' | 'http';

export class HttpError extends Error {
  kind: HttpErrorKind;
  status?: number;
  constructor(kind: HttpErrorKind, status?: number) {
    super(kind);
    this.kind = kind;
    this.status = status;
    // Necesario al compilar a ES5/clases antiguas: mantiene instanceof.
    Object.setPrototypeOf(this, HttpError.prototype);
  }
}
