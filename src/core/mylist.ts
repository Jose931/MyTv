// Favoritos de un perfil (data-model §1: lista `fav`).
import { getEntries, setEntry } from './lists';
import type { Kind } from './types';

export interface MyListItem {
  kind: Kind;
  itemId: string;
  addedAt: number;
}

export function has(profileId: string, kind: Kind, itemId: string): boolean {
  return getEntries(profileId, 'fav').some((e) => e.key === kind + ':' + itemId);
}

/** Añade o quita. Devuelve true si queda dentro de la lista. */
export function toggle(profileId: string, kind: Kind, itemId: string, now?: number): boolean {
  const add = !has(profileId, kind, itemId);
  setEntry(profileId, 'fav', kind + ':' + itemId, add ? {} : null, now);
  return add;
}

/** Del más reciente al más antiguo. */
export function list(profileId: string): MyListItem[] {
  // Orden estable: a igual fecha, el añadido después va primero.
  return getEntries(profileId, 'fav')
    .map((e, i) => ({ e, i }))
    .sort((a, b) => b.e.changedAt - a.e.changedAt || b.i - a.i)
    .map(({ e }) => {
      const colon = e.key.indexOf(':');
      return { kind: e.key.slice(0, colon) as Kind, itemId: e.key.slice(colon + 1), addedAt: e.changedAt };
    });
}
