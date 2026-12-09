import { beforeEach, describe, expect, it } from 'vitest';
import { getProgress, listProgress, markFinished, pruneProgress, saveProgress } from '../../src/core/progress';
import type { ProgressSeed } from '../../src/core/progress';

function installLocalStorage() {
  const data = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
  };
}

function movie(id: string, pos: number, dur = 6000): ProgressSeed {
  return { key: 'movie:' + id, kind: 'movie', itemId: id, seriesId: null, season: null, episode: null, title: 'Peli ' + id, image: null, ext: 'mkv', positionSec: pos, durationSec: dur };
}
function ep(id: string, series: string, n: number, pos: number, dur = 2400): ProgressSeed {
  return { key: 'episode:' + id, kind: 'episode', itemId: id, seriesId: series, season: 1, episode: n, title: 'Ep ' + n, image: null, ext: 'mp4', positionSec: pos, durationSec: dur };
}

describe('progress', () => {
  beforeEach(installLocalStorage);

  it('no se guarda si positionSec < 10', () => {
    saveProgress('a', movie('1', 9));
    expect(listProgress('a')).toEqual([]);
    saveProgress('a', movie('1', 10));
    expect(listProgress('a')).toHaveLength(1);
  });

  it('> 95 % → se elimina', () => {
    saveProgress('a', movie('1', 600));
    expect(getProgress('a', 'movie:1')).not.toBeNull();
    saveProgress('a', movie('1', 5800, 6000));
    expect(getProgress('a', 'movie:1')).toBeNull();
  });

  it('episodio terminado con siguiente → entrada del siguiente con positionSec = 0 y updatedAt = ahora', () => {
    saveProgress('a', ep('11', 's', 1, 100));
    saveProgress('a', ep('11', 's', 1, 2350, 2400), ep('12', 's', 2, 0), 5000);
    const list = listProgress('a');
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ key: 'episode:12', positionSec: 0, updatedAt: 5000 });
  });

  it('episodio terminado sin siguiente → desaparece', () => {
    saveProgress('a', ep('11', 's', 1, 2350, 2400), null);
    expect(listProgress('a')).toEqual([]);
  });

  it('una sola entrada por serie', () => {
    saveProgress('a', ep('11', 's', 1, 100), null, 1);
    saveProgress('a', ep('12', 's', 2, 100), null, 2);
    saveProgress('a', ep('99', 'otra', 1, 100), null, 3);
    expect(listProgress('a').map((p) => p.key)).toEqual(['episode:99', 'episode:12']);
  });

  it('orden por updatedAt descendente', () => {
    saveProgress('a', movie('1', 50), null, 10);
    saveProgress('a', movie('2', 50), null, 30);
    saveProgress('a', movie('3', 50), null, 20);
    expect(listProgress('a').map((p) => p.itemId)).toEqual(['2', '3', '1']);
  });

  it('datos separados por cuenta', () => {
    saveProgress('a', movie('1', 50));
    expect(listProgress('b')).toEqual([]);
    expect(listProgress('a')).toHaveLength(1);
  });

  it('markFinished elimina la entrada', () => {
    saveProgress('a', movie('1', 50));
    markFinished('a', { key: 'movie:1', seriesId: null });
    expect(listProgress('a')).toEqual([]);
  });

  it('prune elimina películas y series que ya no existen', () => {
    saveProgress('a', movie('1', 50));
    saveProgress('a', movie('2', 50));
    saveProgress('a', ep('11', 's', 1, 100));
    pruneProgress('a', (kind, id) => !(kind === 'movie' && id === '1') && !(kind === 'series' && id === 's'));
    expect(listProgress('a').map((p) => p.key)).toEqual(['movie:2']);
  });
});
