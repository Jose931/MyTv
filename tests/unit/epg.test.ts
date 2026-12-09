import { beforeEach, describe, expect, it } from 'vitest';
import { clearEpgCache, currentAndNext, EPG_CACHE_MS, getShortEpg, nextChannel } from '../../src/core/epg';
import { decodeBase64Utf8, mapEpg } from '../../src/core/xtream';
import { HttpError } from '../../src/platform/types';
import type { Platform } from '../../src/platform/types';
import type { CatalogItem } from '../../src/core/types';

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64');

function platformWith(handler: () => Promise<string>, calls?: { n: number }): Platform {
  return {
    id: 'windows', isOnline: () => true, createPlayer: () => { throw new Error('no'); }, mapKey: () => null, exit: () => {},
    getText: () => { if (calls) calls.n++; return handler(); },
  };
}
const creds = { server: 'http://h', username: 'u', password: 'p' };

describe('epg', () => {
  beforeEach(clearEpgCache);

  it('decodifica Base64 UTF-8 con acentos', () => {
    expect(decodeBase64Utf8(b64('Telediario · Acción ñ'))).toBe('Telediario · Acción ñ');
  });

  it('start/end en ms desde segundos', () => {
    const p = mapEpg({ epg_listings: [{ title: b64('Noticias'), start_timestamp: '1000', stop_timestamp: '2000' }] }, 'c1');
    expect(p).toEqual([{ channelId: 'c1', title: 'Noticias', start: 1_000_000, end: 2_000_000 }]);
  });

  it('actual y siguiente', () => {
    const progs = [
      { channelId: 'c', title: 'A', start: 0, end: 100 },
      { channelId: 'c', title: 'B', start: 100, end: 200 },
      { channelId: 'c', title: 'C', start: 200, end: 300 },
    ];
    expect(currentAndNext(progs, 150)).toMatchObject({ current: { title: 'B' }, next: { title: 'C' } });
    expect(currentAndNext(progs, 100)).toMatchObject({ current: { title: 'B' } });
    expect(currentAndNext(progs, 250).next).toBeNull();
    expect(currentAndNext(progs, 500)).toEqual({ current: null, next: null });
  });

  it('lista vacía o fallo → sin programas, sin lanzar', async () => {
    expect(await getShortEpg(platformWith(() => Promise.resolve('{"epg_listings":[]}')), creds, '1')).toEqual([]);
    expect(await getShortEpg(platformWith(() => Promise.reject(new HttpError('timeout'))), creds, '2')).toEqual([]);
    expect(await getShortEpg(platformWith(() => Promise.resolve('no json')), creds, '3')).toEqual([]);
  });

  it('caché de 15 minutos por canal', async () => {
    const calls = { n: 0 };
    const body = JSON.stringify({ epg_listings: [{ title: b64('X'), start_timestamp: 1, stop_timestamp: 2 }] });
    const p = platformWith(() => Promise.resolve(body), calls);
    await getShortEpg(p, creds, '1', 0);
    await getShortEpg(p, creds, '1', EPG_CACHE_MS - 1);
    expect(calls.n).toBe(1);
    await getShortEpg(p, creds, '1', EPG_CACHE_MS);
    expect(calls.n).toBe(2);
    await getShortEpg(p, creds, '2', 0);
    expect(calls.n).toBe(3);
  });

  it('nextChannel con vuelta al principio y al final', () => {
    const ch = ['1', '2', '3'].map((id) => ({ id }) as CatalogItem);
    expect(nextChannel(ch, '1', 1)?.id).toBe('2');
    expect(nextChannel(ch, '3', 1)?.id).toBe('1');
    expect(nextChannel(ch, '1', -1)?.id).toBe('3');
    expect(nextChannel([], '1', 1)).toBeNull();
  });
});
