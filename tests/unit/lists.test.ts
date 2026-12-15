import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SyncChange, SyncEntry } from '../../src/core/account-types';
import { saveMain } from '../../src/core/account-store';
import {
  confirmSent, getEntries, keepProfiles, merge, onLocalChange, onRemoteChange, pendingChanges, replaceAll, setEntry,
} from '../../src/core/lists';

let data: Map<string, string>;

beforeEach(() => {
  data = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    key: (i: number) => Array.from(data.keys())[i] ?? null,
    get length() {
      return data.size;
    },
  };
});

const received = (key: string, changedAt: number, value: object | null = {}, profile = 'p1'): SyncEntry =>
  ({ profile, list: 'fav', key, data: value, changedAt });
const stored = (profile = 'p1') => JSON.parse(data.get('mytv.v1.lists.' + profile) || '[]');
const keys = (profile = 'p1') => getEntries(profile, 'fav').map((e) => e.key);

describe('setEntry', () => {
  it('guarda el cambio pendiente de enviar, con la hora del servicio', () => {
    saveMain({ email: '', token: 't', clockOffset: -500, rev: 1, library: 'L1', iptv: null, profiles: [] });
    const now = vi.spyOn(Date, 'now').mockReturnValue(2000);
    setEntry('p1', 'fav', 'movie:1', {});
    now.mockRestore();
    expect(stored()).toEqual([{ list: 'fav', key: 'movie:1', data: {}, changedAt: 1500, pending: true }]);
  });

  it('quitar deja el registro con data null, y ya no se ve', () => {
    setEntry('p1', 'fav', 'movie:1', {}, 10);
    setEntry('p1', 'fav', 'movie:1', null, 20);
    expect(stored()).toEqual([{ list: 'fav', key: 'movie:1', data: null, changedAt: 20, pending: true }]);
    expect(keys()).toEqual([]);
  });

  it('un cambio siempre es posterior a la versión anterior del elemento', () => {
    setEntry('p1', 'fav', 'movie:1', {}, 100);
    setEntry('p1', 'fav', 'movie:1', null, 50);
    expect(stored()[0]).toMatchObject({ data: null, changedAt: 101 });
  });

  it('la misma clave en Favoritos y en Seguir viendo son dos elementos', () => {
    setEntry('p1', 'fav', 'movie:1', {}, 1);
    setEntry('p1', 'progress', 'movie:1', { positionSec: 60 }, 1);
    expect(getEntries('p1', 'fav')).toHaveLength(1);
    expect(getEntries('p1', 'progress')[0].data).toEqual({ positionSec: 60 });
  });

  it('listas separadas por perfil', () => {
    setEntry('p1', 'fav', 'movie:1', {});
    setEntry('p2', 'fav', 'movie:2', {});
    expect([keys('p1'), keys('p2'), keys('p3')]).toEqual([['movie:1'], ['movie:2'], []]);
  });
});

describe('merge (data-model §3)', () => {
  it('más reciente → se guarda; más antiguo o de igual fecha → se queda el local', () => {
    setEntry('p1', 'fav', 'movie:1', { n: 'local' }, 100);
    setEntry('p1', 'fav', 'movie:2', { n: 'local' }, 100);
    setEntry('p1', 'fav', 'movie:3', { n: 'local' }, 100);
    merge([received('movie:1', 101, null), received('movie:2', 99, null), received('movie:3', 100, { n: 'otro' }), received('movie:4', 5)]);
    expect(stored().map((e: any) => [e.key, e.data, e.pending])).toEqual([
      ['movie:1', null, undefined], ['movie:2', { n: 'local' }, true], ['movie:3', { n: 'local' }, true], ['movie:4', {}, undefined],
    ]);
  });

  it('reparte lo recibido entre los perfiles', () => {
    merge([received('movie:1', 1), received('movie:2', 1, {}, 'p2')]);
    expect([keys('p1'), keys('p2')]).toEqual([['movie:1'], ['movie:2']]);
  });
});

describe('pendingChanges y confirmSent', () => {
  const change = (over = {}): SyncChange => ({ profile: 'p1', list: 'fav', key: 'movie:1', data: {}, changedAt: 100, ...over });

  it('los pendientes de todos los perfiles, con su forma del contrato', () => {
    setEntry('p1', 'fav', 'movie:1', {}, 100);
    setEntry('p2', 'fav', 'movie:2', null, 100);
    merge([received('movie:3', 1)]);
    expect(pendingChanges()).toEqual([change(), change({ profile: 'p2', key: 'movie:2', data: null })]);
  });

  it('al confirmar deja de estar pendiente solo si no ha cambiado mientras tanto', () => {
    setEntry('p1', 'fav', 'movie:1', {}, 100);
    setEntry('p1', 'fav', 'movie:2', {}, 100);
    const sent = pendingChanges();
    setEntry('p1', 'fav', 'movie:2', null, 200);
    confirmSent(sent, [received('movie:1', 100), received('movie:2', 100)]);
    expect(pendingChanges()).toEqual([change({ key: 'movie:2', data: null, changedAt: 200 })]);
    expect(keys()).toEqual(['movie:1']);
  });

  it('una fecha futura recortada se adopta, y después ya no tapa un cambio de otro dispositivo', () => {
    setEntry('p1', 'fav', 'movie:1', {}, 999999);
    confirmSent(pendingChanges(), [received('movie:1', 500)]);
    expect(stored()).toEqual([{ list: 'fav', key: 'movie:1', data: {}, changedAt: 500 }]);
    merge([received('movie:1', 600, null)]);
    expect(keys()).toEqual([]);
  });

  it('si ganó otro dispositivo, se adopta su versión', () => {
    setEntry('p1', 'fav', 'movie:1', {}, 100);
    confirmSent(pendingChanges(), [received('movie:1', 150, null)]);
    expect(keys()).toEqual([]);
    expect(pendingChanges()).toEqual([]);
  });

  it('lo que el servicio ignora deja de estar pendiente', () => {
    setEntry('p1', 'fav', 'movie:1', {}, 100);
    confirmSent(pendingChanges(), []);
    expect(pendingChanges()).toEqual([]);
  });
});

describe('replaceAll y keepProfiles', () => {
  it('sustituye las listas de todos los perfiles', () => {
    setEntry('p1', 'fav', 'movie:1', {});
    setEntry('p2', 'fav', 'movie:2', {});
    replaceAll([received('movie:9', 1)]);
    expect([keys('p1'), keys('p2'), pendingChanges()]).toEqual([['movie:9'], [], []]);
  });

  it('elimina las de los perfiles que ya no existen', () => {
    ['p1', 'p2', 'p3'].forEach((p) => setEntry(p, 'fav', 'movie:1', {}));
    data.set('mytv.v1.prefs', '{}');
    keepProfiles(['p2']);
    expect(Array.from(data.keys()).sort()).toEqual(['mytv.v1.lists.p2', 'mytv.v1.prefs']);
  });
});

describe('avisos', () => {
  it('distingue los cambios de aquí de los que llegan, y calla si no cambia nada', () => {
    const local = vi.fn();
    const remote = vi.fn();
    const offs = [onLocalChange(local), onRemoteChange(remote)];
    setEntry('p1', 'fav', 'movie:1', {}, 100);
    expect([local.mock.calls.length, remote.mock.calls.length]).toEqual([1, 0]);
    confirmSent(pendingChanges(), [received('movie:1', 100)]);
    merge([received('movie:1', 100)]);
    merge([]);
    expect(remote).not.toHaveBeenCalled();
    merge([received('movie:1', 101, null), received('movie:2', 1)]);
    expect([local.mock.calls.length, remote.mock.calls.length]).toEqual([1, 1]);
    replaceAll([]);
    expect(remote).toHaveBeenCalledTimes(2);
    offs.forEach((off) => off());
    setEntry('p1', 'fav', 'movie:1', {});
    merge([received('movie:7', 1)]);
    expect([local.mock.calls.length, remote.mock.calls.length]).toEqual([1, 2]);
  });
});
