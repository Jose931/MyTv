// Cuándo y cómo se sincroniza con el servicio de cuentas (research D-13).
import { AccountError, sync } from './account-api';
import { getMain, saveMain } from './account-store';
import type { MainAccount } from './account-store';
import { confirmSent, keepProfiles, merge, onLocalChange, pendingChanges, replaceAll } from './lists';
import { getSession, makeAccountId } from './session';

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

/** Cambios por petición (contracts/servicio-cuentas.md §5). */
const BATCH = 500;
/** Peticiones seguidas como máximo, por si el dispositivo no puede guardar (almacenamiento lleno). */
const MAX_ROUNDS = 20;

/**
 * La IPTV de la cuenta ya es la de este dispositivo (o no hay ninguna en uso), pero las listas guardadas son de
 * otra biblioteca. A media sesión con la IPTV anterior se sigue con las suyas (D-15).
 */
function mustChangeLibrary(main: MainAccount): boolean {
  if (!main.iptv || !main.iptv.library || main.library === null || main.iptv.library === main.library) return false;
  const session = getSession();
  return !session || session.accountId === makeAccountId(main.iptv.server, main.iptv.username);
}

async function once(): Promise<SyncResult> {
  try {
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const main = getMain();
      if (!main) return 'revoked';
      const changes = pendingChanges().slice(0, BATCH);
      // La biblioteca nueva se pide cuando ya no queda nada por enviar de la anterior.
      const other = changes.length === 0 && mustChangeLibrary(main);
      const library = other && main.iptv ? main.iptv.library : main.library;
      const sentAt = Date.now();
      const r = await withSession((token) => sync(token, { library, since: other ? 0 : main.rev, changes }));
      const now = getMain();
      if (!now || now.token !== main.token) return 'revoked'; // se cerró sesión mientras tanto: se descarta
      // Las listas antes que `rev`: si la app se cierra a medias, se vuelven a pedir.
      if (r.library !== main.library) replaceAll(r.entries);
      else {
        confirmSent(changes, r.entries);
        merge(r.entries);
      }
      if (r.profiles !== undefined) keepProfiles(r.profiles.map((p) => p.id));
      const next: MainAccount = {
        ...now,
        clockOffset: Math.round(r.now - (sentAt + Date.now()) / 2),
        rev: r.rev,
        email: r.email,
        library: r.library,
        iptv: r.iptv !== undefined ? r.iptv : now.iptv,
        profiles: r.profiles !== undefined ? r.profiles : now.profiles,
      };
      saveMain(next);
      if (changes.length === BATCH || mustChangeLibrary(next)) continue;
      syncedListeners.slice().forEach((l) => l());
      return 'ok';
    }
    return 'offline';
  } catch (e) {
    return e instanceof AccountError && e.code === 'SESSION_REVOKED' ? 'revoked' : 'offline';
  }
}

// ---------- envío automático ----------

const CHANGE_MS = 3000;
const RETRY_MS = 30000;
let timer: ReturnType<typeof setTimeout> | null = null;
let due = 0;

/** Programa una sincronización. Si ya hay otra antes, no la aplaza: el reproductor guarda cada 10 s. */
function schedule(ms: number): void {
  const at = Date.now() + ms;
  if (timer !== null && due <= at) return;
  if (timer !== null) clearTimeout(timer);
  due = at;
  timer = setTimeout(() => {
    timer = null;
    void syncNow();
  }, ms);
}
onLocalChange(() => schedule(CHANGE_MS));

/** Queda algo por enviar, o por traer tras cambiar de IPTV. */
function retryIfNeeded(result: SyncResult): void {
  const main = getMain();
  if (result === 'offline' && main && (pendingChanges().length > 0 || mustChangeLibrary(main))) schedule(RETRY_MS);
}

let running: Promise<SyncResult> | null = null;
let queued: Promise<SyncResult> | null = null;

/** Sincroniza ya. Solo hay una petición a la vez: si se pide otra mientras tanto, se repite al terminar. */
export function syncNow(): Promise<SyncResult> {
  if (!running) {
    running = once().then((r) => {
      running = null;
      retryIfNeeded(r);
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
