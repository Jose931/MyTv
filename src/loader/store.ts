// Lo que guarda el cargador en la TV (spec 006, data-model §3 y §4): el estado, en localStorage, y el código, en una base
// de IndexedDB propia. Los errores se propagan: el cargador tiene que saber que algo no se ha guardado.
// De los datos del usuario (mytv.v1.*) solo lee el idioma. No escribe en ellos.
import type { State } from './state';

const STATE_KEY = 'mytv.loader';
const PREFS_KEY = 'mytv.v1.prefs';
const DB = 'mytv-loader';
const CODE = 'code';
const TIMEOUT_MS = 5000;

export type Language = 'es' | 'en';

export interface Store {
  readState(): string | null;
  writeState(state: State): void;
  language(): Language;
  /** Números de las versiones guardadas. */
  versions(): Promise<string[]>;
  read(version: string): Promise<string | undefined>;
  save(version: string, code: string): Promise<void>;
  /** Borra todas menos las indicadas. */
  keep(versions: Array<string | null>): Promise<void>;
}

/** Una operación en la base. Si la TV no contesta en 5 s es un error: si no, MyTv se quedaría sin abrir. */
function withCode<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let db: IDBDatabase | null = null;
    let finished = false;
    const end = (done: () => void) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (db) db.close();
      done();
    };
    const timer = setTimeout(() => end(() => reject(new Error('IndexedDB no contesta'))), TIMEOUT_MS);

    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => void open.result.createObjectStore(CODE, { keyPath: 'version' });
    open.onerror = () => end(() => reject(open.error));
    open.onsuccess = () => {
      db = open.result;
      if (finished) {
        db.close();
        return;
      }
      try {
        const tx = db.transaction(CODE, mode);
        const request = op(tx.objectStore(CODE));
        tx.oncomplete = () => end(() => resolve(request.result));
        tx.onerror = tx.onabort = () => end(() => reject(tx.error));
      } catch (e) {
        end(() => reject(e));
      }
    };
  });
}

export const store: Store = {
  readState: () => localStorage.getItem(STATE_KEY),
  writeState: (state) => localStorage.setItem(STATE_KEY, JSON.stringify(state)),
  language: () => {
    try {
      return JSON.parse(localStorage.getItem(PREFS_KEY) as string).language === 'en' ? 'en' : 'es';
    } catch (e) {
      return 'es';
    }
  },
  versions: async () => (await withCode('readonly', (s) => s.getAllKeys())) as string[],
  read: async (version) => {
    const row = (await withCode('readonly', (s) => s.get(version))) as { code: string } | undefined;
    return row && row.code;
  },
  save: async (version, code) => void (await withCode('readwrite', (s) => s.put({ version, code }))),
  keep: async (versions) => {
    await withCode('readwrite', (s) => {
      const keys = s.getAllKeys();
      keys.onsuccess = () => keys.result.forEach((key) => versions.indexOf(key as string) < 0 && s.delete(key));
      return keys;
    });
  },
};
