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

export interface Platform {
  id: 'webos' | 'windows';
  getText(url: string, onProgress?: (bytes: number) => void): Promise<string>;
  isOnline(): boolean;
  createPlayer(host: HTMLElement): Player;
  mapKey(e: KeyboardEvent): AppKey | null;
  exit(): void;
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
