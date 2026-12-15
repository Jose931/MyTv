// Seguir viendo de un perfil (data-model §1: lista `progress`). Un registro por película y por serie.
import { getEntries, setEntry } from './lists';

export interface WatchProgress {
  /** `movie:<id>` o `episode:<id>`. */
  key: string;
  kind: 'movie' | 'episode';
  itemId: string;
  seriesId: string | null;
  season: number | null;
  episode: number | null;
  title: string;
  ext: string;
  positionSec: number;
  durationSec: number;
  /** Fecha del registro: no se guarda dentro de los datos. */
  updatedAt: number;
}

export type ProgressSeed = Omit<WatchProgress, 'updatedAt'>;

export const MIN_POSITION_SEC = 10;
export const FINISHED_RATIO = 0.95;

export function progressKey(kind: 'movie' | 'episode', itemId: string): string {
  return kind + ':' + itemId;
}

/** Clave del registro: la película o la serie. Así, de cada serie solo queda el último episodio visto. */
function entryKey(entry: { key: string; seriesId: string | null }): string {
  return entry.seriesId !== null ? 'series:' + entry.seriesId : entry.key;
}

/** Terminado: se elimina y, si hay episodio siguiente, se crea su entrada con positionSec = 0. */
export function markFinished(profileId: string, entry: { key: string; seriesId: string | null }, next?: ProgressSeed | null, now?: number): void {
  const key = entryKey(entry);
  if (next) setEntry(profileId, 'progress', entryKey(next), { ...next, positionSec: 0 }, now);
  else if (getEntries(profileId, 'progress').some((e) => e.key === key)) setEntry(profileId, 'progress', key, null, now);
}

/**
 * Guarda el avance. No guarda si positionSec < 10. Si positionSec / durationSec > 0,95 lo da por
 * terminado (markFinished, con el episodio siguiente `next` si existe).
 */
export function saveProgress(profileId: string, seed: ProgressSeed, next?: ProgressSeed | null, now?: number): void {
  if (seed.durationSec > 0 && seed.positionSec / seed.durationSec > FINISHED_RATIO) {
    markFinished(profileId, seed, next, now);
    return;
  }
  if (seed.positionSec < MIN_POSITION_SEC) return;
  setEntry(profileId, 'progress', entryKey(seed), seed, now);
}

/** Por updatedAt descendente. */
export function listProgress(profileId: string): WatchProgress[] {
  return getEntries(profileId, 'progress')
    .map((e) => ({ ...(e.data as ProgressSeed), updatedAt: e.changedAt }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getProgress(profileId: string, key: string): WatchProgress | null {
  return listProgress(profileId).filter((p) => p.key === key)[0] || null;
}
