// Orden de películas y series (spec 007, contracts/orden.md §1) y preferencia de orden por perfil (data-model §1).
// Pensado para la TV (Chromium 53): `Array.prototype.sort` no es estable y `localeCompare` es lento, así que las claves
// se calculan una vez por título y el desempate acaba siempre en la posición de entrada.
import { getJson, setJson } from './storage';
import type { CatalogItem } from './types';

export type SortOrder = 'default' | 'rating' | 'year-asc' | 'year-desc' | 'name';

/** Opciones del desplegable, en el orden en que se muestran (FR-003). */
export const SORT_ORDERS: SortOrder[] = ['rating', 'year-asc', 'year-desc', 'name', 'default'];

function thisYear(): number {
  return new Date().getFullYear();
}

/**
 * Año del nombre: el último grupo de exactamente 4 cifras (sin otra cifra justo antes ni justo después) que esté entre
 * 1900 y `currentYear`. Si no hay, null.
 */
export function yearFromName(name: string, currentYear: number = thisYear()): number | null {
  const re = /(^|\D)(\d{4})(?!\d)/g;
  let found: number | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(name)) !== null) {
    const y = Number(m[2]);
    if (y >= 1900 && y <= currentYear) found = y;
  }
  return found;
}

/** Año de estreno efectivo: el campo del catálogo, si no el del nombre, si no null (data-model §2). */
export function releaseYear(item: CatalogItem, currentYear: number = thisYear()): number | null {
  if (typeof item.year === 'number') return item.year;
  return yearFromName(item.name, currentYear);
}

interface Keyed {
  item: CatalogItem;
  pos: number;
  /** Valor por el que se ordena (valoración o año); solo vale si `has`. */
  key: number;
  has: boolean;
}

/** Lista nueva ordenada. No modifica `items`. 'default' devuelve una copia en el mismo orden. */
export function sortItems(items: CatalogItem[], order: SortOrder, currentYear: number = thisYear()): CatalogItem[] {
  if (order === 'default') return items.slice();

  const keyed: Keyed[] = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    let key = 0;
    let has = true;
    if (order === 'rating') {
      has = item.rating !== null && item.rating !== undefined && item.rating > 0;
      key = has ? (item.rating as number) : 0;
    } else if (order === 'year-asc' || order === 'year-desc') {
      const y = releaseYear(item, currentYear);
      has = y !== null;
      key = y === null ? 0 : y;
    }
    keyed.push({ item, pos: i, key, has });
  }

  // Mayor primero en `rating` y `year-desc`; menor primero en `year-asc`.
  const dir = order === 'year-asc' ? 1 : -1;
  const byName = order === 'name';

  keyed.sort((a, b) => {
    if (!byName) {
      if (a.has !== b.has) return a.has ? -1 : 1;
      if (a.has && a.key !== b.key) return a.key < b.key ? -dir : dir;
      const sa = a.item.search;
      const sb = b.item.search;
      if (sa !== sb) return sa < sb ? -1 : 1;
      return a.pos - b.pos;
    }
    const na = a.item.search;
    const nb = b.item.search;
    if (na !== nb) return na < nb ? -1 : 1;
    return a.pos - b.pos;
  });

  return keyed.map((k) => k.item);
}

const VALID: SortOrder[] = ['default', 'rating', 'year-asc', 'year-desc', 'name'];

/** Preferencia del perfil en este dispositivo. 'default' si no hay o no es válida. */
export function getSortOrder(profileId: string): SortOrder {
  const v = getJson<unknown>('sort.' + profileId, 'default');
  return typeof v === 'string' && VALID.indexOf(v as SortOrder) >= 0 ? (v as SortOrder) : 'default';
}

export function setSortOrder(profileId: string, order: SortOrder): void {
  setJson('sort.' + profileId, order);
}
