import { beforeEach, describe, expect, it } from 'vitest';
import { accountKey, getJson, keysWithPrefix, PREFIX, remove, removeByPrefix, setJson } from '../../src/core/storage';

function installLocalStorage() {
  const data = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
    key: (i: number) => Array.from(data.keys())[i] ?? null,
    get length() {
      return data.size;
    },
    _data: data,
  };
  return data;
}

describe('storage', () => {
  let data: Map<string, string>;
  beforeEach(() => {
    data = installLocalStorage();
  });

  it('usa el prefijo mytv.v1.', () => {
    expect(PREFIX).toBe('mytv.v1.');
    setJson('prefs', { language: 'es' });
    expect(Array.from(data.keys())).toEqual(['mytv.v1.prefs']);
    expect(getJson('prefs', null)).toEqual({ language: 'es' });
  });

  it('JSON corrupto o ausente devuelve el valor por defecto', () => {
    expect(getJson('nada', [1])).toEqual([1]);
    data.set('mytv.v1.roto', '{no es json');
    expect(getJson('roto', { ok: true })).toEqual({ ok: true });
  });

  it('remove borra la clave', () => {
    setJson('x', 1);
    remove('x');
    expect(getJson('x', 'fallback')).toBe('fallback');
  });

  it('keysWithPrefix y removeByPrefix solo tocan claves mytv.v1.*', () => {
    ['lists.a', 'lists.b', 'listsx', 'prefs'].forEach((k) => setJson(k, 1));
    data.set('lists.ajena', '1');
    data.set('otra.v1.lists.c', '1');
    expect(keysWithPrefix('lists.').sort()).toEqual(['lists.a', 'lists.b']);
    removeByPrefix('lists.');
    expect(Array.from(data.keys()).sort()).toEqual(['lists.ajena', 'mytv.v1.listsx', 'mytv.v1.prefs', 'otra.v1.lists.c']);
  });

  it('las claves por cuenta están separadas', () => {
    expect(accountKey('a', 'mylist')).toBe('acc.a.mylist');
    expect(accountKey('a', 'progress')).not.toBe(accountKey('b', 'progress'));
    setJson(accountKey('a', 'mylist'), [1]);
    setJson(accountKey('b', 'mylist'), [2]);
    expect(getJson(accountKey('a', 'mylist'), [])).toEqual([1]);
    expect(getJson(accountKey('b', 'mylist'), [])).toEqual([2]);
    expect(data.has('mytv.v1.acc.a.mylist')).toBe(true);
  });
});
