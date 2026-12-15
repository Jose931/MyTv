// Cuándo y cómo se sincroniza con el servicio de cuentas (research D-13).
import { AccountError, sync } from './account-api';
import { getMain, saveMain } from './account-store';

/**
 * ok: copia al día. offline: se sigue con la última copia. revoked: ya no hay cuenta abierta en este
 * dispositivo (quien lo recibe no tiene que hacer nada: ya se ha avisado).
 */
export type SyncResult = 'ok' | 'offline' | 'revoked';

let onRevoked: () => void = () => {};
/** Único aviso de que la sesión se cerró desde otro sitio (FR-008). */
export function setOnRevoked(cb: () => void): void {
  onRevoked = cb;
}

const syncedListeners: Array<() => void> = [];
/** Avisa tras cada sincronización correcta, con la copia ya guardada. Devuelve la baja. */
export function onSynced(cb: () => void): () => void {
  syncedListeners.push(cb);
  return () => {
    const i = syncedListeners.indexOf(cb);
    if (i >= 0) syncedListeners.splice(i, 1);
  };
}

/** Toda llamada con sesión pasa por aquí, para detectar que se ha cerrado desde otro sitio. */
export function withSession<T>(call: (token: string) => Promise<T>): Promise<T> {
  const main = getMain();
  if (!main) return Promise.reject(new AccountError('SESSION_REVOKED'));
  return call(main.token).catch((e) => {
    // Si ya se atendió (o se entró con otra cuenta), no se avisa otra vez.
    const now = getMain();
    if (e instanceof AccountError && e.code === 'SESSION_REVOKED' && now && now.token === main.token) onRevoked();
    throw e;
  });
}

async function once(): Promise<SyncResult> {
  const main = getMain();
  if (!main) return 'revoked';
  const sentAt = Date.now();
  try {
    const r = await withSession((token) => sync(token, { library: main.library, since: main.rev, changes: [] }));
    const now = getMain();
    if (!now || now.token !== main.token) return 'revoked'; // se cerró sesión mientras tanto: se descarta
    saveMain({
      ...now,
      clockOffset: Math.round(r.now - (sentAt + Date.now()) / 2),
      rev: r.rev,
      email: r.email,
      library: r.library,
      iptv: r.iptv !== undefined ? r.iptv : now.iptv,
      profiles: r.profiles !== undefined ? r.profiles : now.profiles,
    });
    syncedListeners.slice().forEach((l) => l());
    return 'ok';
  } catch (e) {
    return e instanceof AccountError && e.code === 'SESSION_REVOKED' ? 'revoked' : 'offline';
  }
}

let running: Promise<SyncResult> | null = null;
let queued: Promise<SyncResult> | null = null;

/** Sincroniza ya. Solo hay una petición a la vez: si se pide otra mientras tanto, se repite al terminar. */
export function syncNow(): Promise<SyncResult> {
  if (!running) {
    running = once().then((r) => {
      running = null;
      return r;
    });
    return running;
  }
  if (!queued) {
    queued = running.then(() => {
      queued = null;
      return syncNow();
    });
  }
  return queued;
}

/** Sincroniza, pero no hace esperar más de `ms`. Si tarda más, termina en segundo plano. */
export function syncWithin(ms: number): Promise<SyncResult> {
  return Promise.race([syncNow(), new Promise<SyncResult>((resolve) => setTimeout(() => resolve('offline'), ms))]);
}
