import { HttpError, HttpErrorKind } from '../types';
import type { UpdateCheck, UpdateResult } from '../types';

declare global {
  interface Window {
    mytvNative?: MytvNative;
  }
}

export interface MytvNative {
  getText(url: string, idleTimeoutMs: number): Promise<string>;
  mpv: {
    start(): Promise<void>;
    command(args: (string | number)[]): Promise<unknown>;
    set(name: string, value: unknown): Promise<void>;
    get(name: string): Promise<unknown>;
    observe(name: string): void;
    onEvent(cb: (e: { event: string; name?: string; data?: unknown; reason?: string; error?: string }) => void): () => void;
    stop(): Promise<void>;
  };
  setVideoMode(on: boolean): void;
  quit(): void;
  /** Quita la pantalla completa si está puesta; si no, no hace nada (spec 008). */
  leaveFullScreen(): void;
  /** Puente de actualización (windows/preload.js, contracts/update-bridge.md §2). */
  updates?: {
    check(): Promise<UpdateCheck>;
    download(onProgress: (percent: number) => void): Promise<UpdateResult>;
    cancel(): void;
    onFailed(cb: () => void): () => void;
  };
}

export function isOnline(): boolean {
  return navigator.onLine !== false;
}

export function getText(url: string, _onProgress?: (bytes: number) => void): Promise<string> {
  if (!isOnline()) return Promise.reject(new HttpError('offline'));
  const native = window.mytvNative;
  if (!native) return Promise.reject(new HttpError('unreachable'));
  return native.getText(url, 30000).catch((err: unknown) => {
    // El preload lanza Error("mytv:<kind>:<status>").
    const m = /mytv:(timeout|offline|unreachable|http):(\d*)/.exec(String((err as Error) && (err as Error).message));
    const kind = (m ? m[1] : 'unreachable') as HttpErrorKind;
    throw new HttpError(kind, m && m[2] ? Number(m[2]) : undefined);
  });
}
