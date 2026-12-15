// Descarga, orden, categorías y búsqueda del catálogo.
import { indexedDbStore } from './catalog-store';
import type { CatalogStore } from './catalog-store';
import { t } from './i18n';
import { prune as pruneMyList } from './mylist';
import { pruneProgress } from './progress';
import { normalizeText } from './text';
import type { CatalogItem, CatalogSnapshot, Category, Kind } from './types';
import { getCategories, getLiveStreams, getSeries, getVodStreams } from './xtream';
import type { Platform } from '../platform/types';

export { normalizeText };

export const UNCATEGORIZED = '__none__';
export const REFRESH_AFTER_MS = 24 * 3600 * 1000;
const SUMMARY_LIMIT = 30;

let store: CatalogStore = indexedDbStore;
/** Solo para pruebas. */
export function setCatalogStore(s: CatalogStore): void {
  store = s;
}

// ---------- orden ----------

const collator = (a: string, b: string) => a.localeCompare(b, 'es');

/** Películas y series: addedAt descendente; sin fecha, alfabético (FR-012). Canales: por num. */
export function orderItems(kind: Kind, items: CatalogItem[]): CatalogItem[] {
  const list = items.slice();
  if (kind === 'live') {
    const idx = new Map<CatalogItem, number>();
    list.forEach((it, i) => idx.set(it, i));
    return list.sort((a, b) => {
      const na = a.num === null || a.num === undefined ? Infinity : a.num;
      const nb = b.num === null || b.num === undefined ? Infinity : b.num;
      return na - nb || idx.get(a)! - idx.get(b)!;
    });
  }
  return list.sort((a, b) => {
    const da = a.addedAt;
    const db = b.addedAt;
    if (da !== null && db !== null) return db - da || collator(a.name, b.name);
    if (da !== null) return -1;
    if (db !== null) return 1;
    return collator(a.name, b.name);
  });
}

/** Cada título con categoría inexistente o vacía pasa a UNCATEGORIZED. */
function assignUncategorized(items: CatalogItem[], categories: Category[], kind: Kind): void {
  const known = new Set<string>();
  categories.forEach((c) => {
    if (c.kind === kind) known.add(c.id);
  });
  items.forEach((it) => {
    if (!it.categoryId || !known.has(it.categoryId)) it.categoryId = UNCATEGORIZED;
  });
}

export interface Section {
  id: string;
  name: string;
  items: CatalogItem[];
}

/** Categorías de un tipo, en el orden del proveedor, sin las vacías; "Sin categoría" al final. */
export function buildSections(snapshot: CatalogSnapshot, kind: Kind): Section[] {
  const items = kind === 'movie' ? snapshot.movies : kind === 'series' ? snapshot.series : snapshot.live;
  const byCat = new Map<string, CatalogItem[]>();
  items.forEach((it) => {
    const list = byCat.get(it.categoryId);
    if (list) list.push(it);
    else byCat.set(it.categoryId, [it]);
  });
  const out: Section[] = [];
  snapshot.categories
    .filter((c) => c.kind === kind)
    .sort((a, b) => a.order - b.order)
    .forEach((c) => {
      const list = byCat.get(c.id);
      if (list && list.length > 0) out.push({ id: c.id, name: c.name, items: list });
    });
  const none = byCat.get(UNCATEGORIZED);
  if (none && none.length > 0) out.push({ id: UNCATEGORIZED, name: '', items: none });
  return out;
}

export function needsRefresh(fetchedAt: number, now: number): boolean {
  return now - fetchedAt >= REFRESH_AFTER_MS;
}

// ---------- descarga ----------

interface Creds {
  accountId: string;
  server: string;
  username: string;
  password: string;
}

/** Descarga las 6 listas en paralelo; guarda la instantánea SOLO si todas terminan bien. */
export async function downloadCatalog(
  platform: Platform,
  creds: Creds,
  onStep?: (done: number, total: number) => void,
): Promise<CatalogSnapshot> {
  const total = 6;
  const startedAt = clearCount;
  let done = 0;
  const step = <T>(p: Promise<T>): Promise<T> =>
    p.then((v) => {
      done += 1;
      if (onStep) onStep(done, total);
      return v;
    });
  const [liveCats, vodCats, seriesCats, live, movies, series] = await Promise.all([
    step(getCategories(platform, creds, 'live')),
    step(getCategories(platform, creds, 'movie')),
    step(getCategories(platform, creds, 'series')),
    step(getLiveStreams(platform, creds)),
    step(getVodStreams(platform, creds)),
    step(getSeries(platform, creds)),
  ]);
  const categories = liveCats.concat(vodCats, seriesCats);
  assignUncategorized(live, categories, 'live');
  assignUncategorized(movies, categories, 'movie');
  assignUncategorized(series, categories, 'series');
  const snapshot: CatalogSnapshot = {
    accountId: creds.accountId,
    fetchedAt: Date.now(),
    categories,
    live: orderItems('live', live),
    movies: orderItems('movie', movies),
    series: orderItems('series', series),
  };
  // Si mientras tanto se cerró sesión o se cambió de IPTV, esta descarga ya no vale: no se guarda.
  if (startedAt !== clearCount) return snapshot;
  await store.saveSnapshot(snapshot);
  setCatalog(snapshot);
  // US6-6: lo que ya no existe desaparece de Seguir viendo y Mi lista, sin errores.
  const exists = (kind: Kind, id: string) => hasItem(kind, id);
  pruneProgress(creds.accountId, exists);
  pruneMyList(creds.accountId, exists);
  return snapshot;
}

export function loadSnapshot(accountId: string): Promise<CatalogSnapshot | null> {
  return store.loadSnapshot(accountId).catch(() => null);
}

export function deleteSnapshot(accountId: string): Promise<void> {
  return store.deleteSnapshot(accountId);
}

let clearCount = 0;
/** Vacía el catálogo guardado y el de memoria (al cerrar sesión o cambiar de IPTV). No falla nunca. */
export function clearCatalog(): Promise<void> {
  clearCount += 1;
  setCatalog(null);
  return store.clear().catch(() => undefined);
}

// ---------- catálogo en memoria ----------

let current: CatalogSnapshot | null = null;
let index = new Map<string, CatalogItem>();
const sectionCache: Partial<Record<Kind, Section[]>> = {};

const catalogListeners: Array<() => void> = [];
/** Avisa cuando se sustituye el catálogo (p. ej. actualización en segundo plano), para repintar. */
export function onCatalogChange(cb: () => void): () => void {
  catalogListeners.push(cb);
  return () => {
    const i = catalogListeners.indexOf(cb);
    if (i >= 0) catalogListeners.splice(i, 1);
  };
}

export function setCatalog(snapshot: CatalogSnapshot | null): void {
  current = snapshot;
  index = new Map();
  (['live', 'movie', 'series'] as Kind[]).forEach((k) => delete sectionCache[k]);
  if (!snapshot) return;
  snapshot.live.forEach((i) => index.set('live:' + i.id, i));
  snapshot.movies.forEach((i) => index.set('movie:' + i.id, i));
  snapshot.series.forEach((i) => index.set('series:' + i.id, i));
  catalogListeners.slice().forEach((l) => l());
}

export function getCatalog(): CatalogSnapshot | null {
  return current;
}

export function getItem(kind: Kind, id: string): CatalogItem | undefined {
  return index.get(kind + ':' + id);
}

export function hasItem(kind: Kind, id: string): boolean {
  return index.has(kind + ':' + id);
}

/** Secciones (categorías con títulos) de un tipo; "Sin categoría" ya traducida. */
export function getSections(kind: Kind): Section[] {
  if (!current) return [];
  let list = sectionCache[kind];
  if (!list) {
    list = buildSections(current, kind);
    sectionCache[kind] = list;
  }
  return list.map((s) => (s.id === UNCATEGORIZED ? { ...s, name: t('category.uncategorized') } : s));
}

export function getCategoryName(kind: Kind, categoryId: string): string {
  if (categoryId === UNCATEGORIZED) return t('category.uncategorized');
  const c = current ? current.categories.filter((x) => x.kind === kind && x.id === categoryId)[0] : undefined;
  return c ? c.name : '';
}

export function recentMovies(limit = SUMMARY_LIMIT): CatalogItem[] {
  return current ? current.movies.slice(0, limit) : [];
}
export function recentSeries(limit = SUMMARY_LIMIT): CatalogItem[] {
  return current ? current.series.slice(0, limit) : [];
}
export function liveSummary(limit = SUMMARY_LIMIT): CatalogItem[] {
  return current ? current.live.slice(0, limit) : [];
}

// ---------- búsqueda ----------

export interface SearchScope {
  kinds: Kind[];
  categoryId?: string;
}

/** Búsqueda sin acentos ni mayúsculas (recorrido lineal con indexOf sobre `search`). */
export function searchIn(snapshot: CatalogSnapshot | null, query: string, scope: SearchScope): CatalogItem[] {
  const q = normalizeText(query.trim());
  if (!snapshot || q === '') return [];
  const out: CatalogItem[] = [];
  scope.kinds.forEach((kind) => {
    const items = kind === 'movie' ? snapshot.movies : kind === 'series' ? snapshot.series : snapshot.live;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (scope.categoryId !== undefined && it.categoryId !== scope.categoryId) continue;
      if (it.search.indexOf(q) >= 0) out.push(it);
    }
  });
  return out;
}

export function search(query: string, scope: SearchScope): CatalogItem[] {
  return searchIn(current, query, scope);
}
