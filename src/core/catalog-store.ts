// Envoltorio mínimo de IndexedDB (sin librerías): base "mytv", almacén "catalog", clave accountId.
import type { CatalogSnapshot } from './types';

export interface CatalogStore {
  loadSnapshot(accountId: string): Promise<CatalogSnapshot | null>;
  saveSnapshot(snapshot: CatalogSnapshot): Promise<void>;
  deleteSnapshot(accountId: string): Promise<void>;
  clear(): Promise<void>;
}

const DB_NAME = 'mytv';
const STORE = 'catalog';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: 'accountId' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => {
          db.close();
          resolve(req.result as T);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      }),
  );
}

export const indexedDbStore: CatalogStore = {
  loadSnapshot: (accountId) => run<CatalogSnapshot | undefined>('readonly', (s) => s.get(accountId)).then((v) => v || null),
  saveSnapshot: (snapshot) => run<unknown>('readwrite', (s) => s.put(snapshot)).then(() => undefined),
  deleteSnapshot: (accountId) => run<unknown>('readwrite', (s) => s.delete(accountId)).then(() => undefined),
  clear: () => run<unknown>('readwrite', (s) => s.clear()).then(() => undefined),
};
