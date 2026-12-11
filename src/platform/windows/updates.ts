import type { Updater } from '../types';

/**
 * Updater sobre el puente window.mytvNative.updates (windows/preload.js, contracts/update-bridge.md §2).
 * Devuelve undefined si el puente no existe (p. ej. una compilación sin él): entonces no hay actualizaciones.
 */
export function createWindowsUpdater(): Updater | undefined {
  const native = window.mytvNative;
  if (!native || !native.updates) return undefined;
  const bridge = native.updates;
  return {
    check: () => bridge.check(),
    download: (onProgress) => bridge.download(onProgress),
    cancel: () => bridge.cancel(),
    onInstallFailed: (cb) => bridge.onFailed(cb),
  };
}
