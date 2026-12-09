import { beforeEach, describe, expect, it } from 'vitest';
import { has, list, prune, toggle } from '../../src/core/mylist';

function installLocalStorage() {
  const data = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe('mylist', () => {
  beforeEach(installLocalStorage);

  it('único por (kind, itemId): añadir dos veces no duplica (la segunda lo quita)', () => {
    expect(toggle('a', 'movie', '1')).toBe(true);
    expect(has('a', 'movie', '1')).toBe(true);
    expect(list('a')).toHaveLength(1);
    expect(toggle('a', 'movie', '1')).toBe(false);
    expect(list('a')).toHaveLength(0);
  });

  it('el mismo id en otro tipo es otro elemento', () => {
    toggle('a', 'movie', '1');
    toggle('a', 'series', '1');
    expect(list('a')).toHaveLength(2);
  });

  it('del más reciente al más antiguo', () => {
    toggle('a', 'movie', '1', 10);
    toggle('a', 'live', '2', 30);
    toggle('a', 'series', '3', 20);
    expect(list('a').map((i) => i.itemId)).toEqual(['2', '3', '1']);
  });

  it('separado por cuenta (FR-027)', () => {
    toggle('a', 'movie', '1');
    expect(list('b')).toEqual([]);
    toggle('b', 'movie', '9');
    expect(list('a').map((i) => i.itemId)).toEqual(['1']);
  });

  it('prune elimina los que ya no existen', () => {
    toggle('a', 'movie', '1');
    toggle('a', 'movie', '2');
    prune('a', (kind, id) => id !== '1');
    expect(list('a').map((i) => i.itemId)).toEqual(['2']);
  });
});
