import { beforeEach, describe, expect, it } from 'vitest';
import { getProgress, listProgress, markFinished, saveProgress } from '../../src/core/progress';
import { merge, pendingChanges } from '../../src/core/lists';
import type { ProgressSeed } from '../../src/core/progress';

function installLocalStorage() {
  const data = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    key: (i: number) => Array.from(data.keys())[i] ?? null,
    get length() {
      return data.size;
    },
  };
}

function movie(id: string, pos: number, dur = 6000): ProgressSeed {
  return { key: 'movie:' + id, kind: 'movie', itemId: id, seriesId: null, season: null, episode: null, title: 'Peli ' + id, ext: 'mkv', positionSec: pos, durationSec: dur };
}
function ep(id: string, series: string, n: number, pos: number, dur = 2400): ProgressSeed {
  return { key: 'episode:' + id, kind: 'episode', itemId: id, seriesId: series, season: 1, episode: n, title: 'Ep ' + n, ext: 'mp4', positionSec: pos, durationSec: dur };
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
    saveProgress('a', ep('11', 's', 1, 100), null, 1);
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

  it('datos separados por perfil', () => {
    saveProgress('a', movie('1', 50));
    expect(listProgress('b')).toEqual([]);
    expect(listProgress('a')).toHaveLength(1);
  });

  it('markFinished elimina la entrada', () => {
    saveProgress('a', movie('1', 50));
    markFinished('a', { key: 'movie:1', seriesId: null });
    expect(listProgress('a')).toEqual([]);
  });

  it('terminar algo que no estaba en la lista no deja rastro', () => {
    saveProgress('a', movie('1', 5900, 6000));
    expect(pendingChanges()).toEqual([]);
  });

  it('un registro por película y por serie, sin imagen ni fecha dentro de los datos', () => {
    saveProgress('a', movie('1', 50), null, 10);
    saveProgress('a', ep('11', 's', 1, 100), null, 20);
    const changes = pendingChanges();
    expect(changes.map((c) => [c.list, c.key, c.changedAt])).toEqual([['progress', 'movie:1', 10], ['progress', 'series:s', 20]]);
    expect(changes[0].data).toEqual(movie('1', 50));
  });

  it('el episodio 3 visto en otro dispositivo sustituye al 2 de la misma serie', () => {
    saveProgress('a', ep('12', 's', 2, 100), null, 10);
    merge([{ profile: 'a', list: 'progress', key: 'series:s', data: ep('13', 's', 3, 300), changedAt: 20 }]);
    expect(listProgress('a')).toEqual([{ ...ep('13', 's', 3, 300), updatedAt: 20 }]);
    expect(getProgress('a', 'episode:12')).toBeNull();
    expect(getProgress('a', 'episode:13')).toMatchObject({ positionSec: 300 });
  });
});
