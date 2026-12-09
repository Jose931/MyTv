// Seguir viendo (data-model: WatchProgress), por cuenta.
import { accountKey, getJson, setJson } from './storage';
import type { Kind } from './types';

export interface WatchProgress {
  /** `movie:<id>` o `episode:<id>`. */
  key: string;
  kind: 'movie' | 'episode';
  itemId: string;
  seriesId: string | null;
  season: number | null;
  episode: number | null;
  title: string;
  image: string | null;
  ext: string;
  positionSec: number;
  durationSec: number;
  updatedAt: number;
}

export type ProgressSeed = Omit<WatchProgress, 'updatedAt'>;

export const MIN_POSITION_SEC = 10;
export const FINISHED_RATIO = 0.95;

function load(accountId: string): WatchProgress[] {
  return getJson<WatchProgress[]>(accountKey(accountId, 'progress'), []);
}
function save(accountId: string, list: WatchProgress[]): void {
  setJson(accountKey(accountId, 'progress'), list);
}

export function progressKey(kind: 'movie' | 'episode', itemId: string): string {
  return kind + ':' + itemId;
}

/** Quita la entrada y, si es un episodio, cualquier otra de la misma serie (una por serie). */
function without(list: WatchProgress[], entry: { key: string; seriesId: string | null }): WatchProgress[] {
  return list.filter((p) => p.key !== entry.key && !(entry.seriesId !== null && p.seriesId === entry.seriesId));
}

/** Terminado: se elimina y, si hay episodio siguiente, se crea su entrada con positionSec = 0. */
export function markFinished(accountId: string, entry: { key: string; seriesId: string | null }, next?: ProgressSeed | null, now = Date.now()): void {
  let list = without(load(accountId), entry);
  if (next) list.push({ ...next, positionSec: 0, updatedAt: now });
  save(accountId, list);
}

/**
 * Guarda el avance. No guarda si positionSec < 10. Si positionSec / durationSec > 0,95 lo da por
 * terminado (markFinished, con el episodio siguiente `next` si existe).
 */
export function saveProgress(accountId: string, seed: ProgressSeed, next?: ProgressSeed | null, now = Date.now()): void {
  if (seed.durationSec > 0 && seed.positionSec / seed.durationSec > FINISHED_RATIO) {
    markFinished(accountId, seed, next, now);
    return;
  }
  if (seed.positionSec < MIN_POSITION_SEC) return;
  const list = without(load(accountId), seed);
  list.push({ ...seed, updatedAt: now });
  save(accountId, list);
}

export function getProgress(accountId: string, key: string): WatchProgress | null {
  return load(accountId).filter((p) => p.key === key)[0] || null;
}

/** Por updatedAt descendente. */
export function listProgress(accountId: string): WatchProgress[] {
  return load(accountId).sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Elimina lo que ya no existe en el catálogo (películas y series; los episodios por su serie). */
export function pruneProgress(accountId: string, exists: (kind: Kind, id: string) => boolean): void {
  const list = load(accountId);
  const kept = list.filter((p) => (p.kind === 'movie' ? exists('movie', p.itemId) : p.seriesId !== null && exists('series', p.seriesId)));
  if (kept.length !== list.length) save(accountId, kept);
}
