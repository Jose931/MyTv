// Seguir viendo de un perfil (data-model §1: lista `progress`). Un registro por película y por serie.
import { getEntries, setEntry } from './lists';
import type { TracksChoice } from './types';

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
  /** Audio y subtítulos elegidos; sin el campo, nunca se ha elegido nada (spec 005). */
  tracks?: TracksChoice;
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

/** El registro de un título: `movie:<id>` o `series:<id de la serie>`. */
function stored(profileId: string, titleKey: string) {
  return getEntries(profileId, 'progress').filter((e) => e.key === titleKey)[0];
}

/** La elección que se está usando manda; si no llega ninguna, se conserva la del registro. */
function write(profileId: string, seed: ProgressSeed, tracks: TracksChoice | undefined, now?: number): void {
  const key = entryKey(seed);
  const previous = stored(profileId, key);
  const keep = tracks || (previous && (previous.data as ProgressSeed).tracks);
  setEntry(profileId, 'progress', key, keep ? { ...seed, tracks: keep } : seed, now);
}

/** Terminado: se elimina y, si hay episodio siguiente, se crea su entrada con positionSec = 0. */
export function markFinished(profileId: string, entry: { key: string; seriesId: string | null; tracks?: TracksChoice }, next?: ProgressSeed | null, now?: number): void {
  if (next) write(profileId, { ...next, positionSec: 0 }, entry.tracks || next.tracks, now);
  else removeProgress(profileId, entryKey(entry), now);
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
  write(profileId, seed, seed.tracks, now);
}

/** Cambia solo la elección de audio y subtítulos. Si el título no está en Seguir viendo, no hace nada. */
export function setTracks(profileId: string, titleKey: string, tracks: TracksChoice, now?: number): void {
  const entry = stored(profileId, titleKey);
  if (entry) setEntry(profileId, 'progress', titleKey, { ...(entry.data as ProgressSeed), tracks }, now);
}

/** Quita una película o una serie de Seguir viendo, con su elección. */
export function removeProgress(profileId: string, titleKey: string, now?: number): void {
  if (stored(profileId, titleKey)) setEntry(profileId, 'progress', titleKey, null, now);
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

/** El registro de un título, sea cual sea el episodio guardado de la serie. */
export function getTitleProgress(profileId: string, titleKey: string): WatchProgress | null {
  const entry = stored(profileId, titleKey);
  return entry ? { ...(entry.data as ProgressSeed), updatedAt: entry.changedAt } : null;
}
