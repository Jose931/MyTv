// Mi lista (data-model: MyListItem), por cuenta.
import { accountKey, getJson, setJson } from './storage';
import type { Kind } from './types';

export interface MyListItem {
  kind: Kind;
  itemId: string;
  addedAt: number;
}

function load(accountId: string): MyListItem[] {
  return getJson<MyListItem[]>(accountKey(accountId, 'mylist'), []);
}
function save(accountId: string, list: MyListItem[]): void {
  setJson(accountKey(accountId, 'mylist'), list);
}

export function has(accountId: string, kind: Kind, itemId: string): boolean {
  return load(accountId).some((i) => i.kind === kind && i.itemId === itemId);
}

/** Añade o quita. Devuelve true si queda dentro de la lista. */
export function toggle(accountId: string, kind: Kind, itemId: string, now = Date.now()): boolean {
  const list = load(accountId);
  const idx = list.findIndex((i) => i.kind === kind && i.itemId === itemId);
  if (idx >= 0) {
    list.splice(idx, 1);
    save(accountId, list);
    return false;
  }
  list.push({ kind, itemId, addedAt: now });
  save(accountId, list);
  return true;
}

/** Del más reciente al más antiguo. */
export function list(accountId: string): MyListItem[] {
  const items = load(accountId);
  // Orden estable: a igual fecha, el añadido después va primero.
  return items
    .map((it, i) => ({ it, i }))
    .sort((a, b) => b.it.addedAt - a.it.addedAt || b.i - a.i)
    .map((x) => x.it);
}

export function prune(accountId: string, exists: (kind: Kind, id: string) => boolean): void {
  const items = load(accountId);
  const kept = items.filter((i) => exists(i.kind, i.itemId));
  if (kept.length !== items.length) save(accountId, kept);
}
