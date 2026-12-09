// Guía de TV bajo demanda (contracts/xtream-api.md §4). Los fallos NUNCA se muestran ni se registran (FR-033).
import type { CatalogItem, EpgProgram } from './types';
import { apiUrl, mapEpg, requestJson } from './xtream';
import type { Platform } from '../platform/types';

export const EPG_CACHE_MS = 15 * 60 * 1000;

const cache = new Map<string, { at: number; programs: EpgProgram[] }>();

interface Creds {
  server: string;
  username: string;
  password: string;
}

/** Programas de un canal (caché de 15 minutos). Ante cualquier fallo, lista vacía. */
export async function getShortEpg(platform: Platform, creds: Creds, streamId: string, now = Date.now()): Promise<EpgProgram[]> {
  const hit = cache.get(streamId);
  if (hit && now - hit.at < EPG_CACHE_MS) return hit.programs;
  try {
    const json = await requestJson(
      platform,
      apiUrl(creds.server, creds.username, creds.password, 'get_short_epg', { stream_id: streamId, limit: 10 }),
    );
    const programs = mapEpg(json, streamId);
    cache.set(streamId, { at: now, programs });
    return programs;
  } catch (e) {
    return [];
  }
}

export function clearEpgCache(): void {
  cache.clear();
}

/** "Actual" = start ≤ ahora < end; "siguiente" = el primero con start ≥ end del actual. */
export function currentAndNext(programs: EpgProgram[], now: number): { current: EpgProgram | null; next: EpgProgram | null } {
  const sorted = programs.slice().sort((a, b) => a.start - b.start);
  const current = sorted.filter((p) => p.start <= now && now < p.end)[0] || null;
  const reference = current ? current.end : now;
  const next = sorted.filter((p) => p.start >= reference && p !== current)[0] || null;
  return { current, next };
}

/** Canal siguiente (+1) o anterior (−1) de la lista, con vuelta al principio y al final. */
export function nextChannel(channels: CatalogItem[], currentId: string, dir: 1 | -1): CatalogItem | null {
  if (channels.length === 0) return null;
  const i = channels.findIndex((c) => c.id === currentId);
  if (i < 0) return channels[0];
  return channels[(i + dir + channels.length) % channels.length];
}
