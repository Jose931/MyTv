import { describe, expect, it } from 'vitest';
import { normalizeText, searchIn } from '../../src/core/catalog';
import type { CatalogItem, CatalogSnapshot, Kind } from '../../src/core/types';

function it_(id: string, kind: Kind, name: string, categoryId = '1'): CatalogItem {
  return { id, kind, name, search: normalizeText(name), categoryId, image: null, addedAt: null, rating: null };
}

const snap: CatalogSnapshot = {
  accountId: 'a', fetchedAt: 0, categories: [],
  movies: [it_('m1', 'movie', 'Acción total'), it_('m2', 'movie', 'El Camión', '2'), it_('m3', 'movie', 'Otra')],
  series: [it_('s1', 'series', 'Camión de series', '2')],
  live: [it_('l1', 'live', 'Canal Camión')],
};

describe('search', () => {
  it('sin acentos ni mayúsculas', () => {
    expect(searchIn(snap, 'accion', { kinds: ['movie'] }).map((i) => i.id)).toEqual(['m1']);
    expect(searchIn(snap, 'CAMION', { kinds: ['movie'] }).map((i) => i.id)).toEqual(['m2']);
  });
  it('el ámbito general solo devuelve películas y series (nunca canales), agrupadas por tipo', () => {
    expect(searchIn(snap, 'camion', { kinds: ['movie', 'series'] }).map((i) => i.id)).toEqual(['m2', 's1']);
  });
  it('ámbito de apartado', () => {
    expect(searchIn(snap, 'camion', { kinds: ['live'] }).map((i) => i.id)).toEqual(['l1']);
    expect(searchIn(snap, 'camion', { kinds: ['series'] }).map((i) => i.id)).toEqual(['s1']);
  });
  it('ámbito de categoría', () => {
    expect(searchIn(snap, 'camion', { kinds: ['movie', 'series'], categoryId: '2' }).map((i) => i.id)).toEqual(['m2', 's1']);
    expect(searchIn(snap, 'o', { kinds: ['movie'], categoryId: '1' }).map((i) => i.id)).toEqual(['m1', 'm3']);
  });
  it('texto vacío → sin resultados', () => {
    expect(searchIn(snap, '', { kinds: ['movie'] })).toEqual([]);
    expect(searchIn(snap, '   ', { kinds: ['movie'] })).toEqual([]);
  });
  it('50 000 títulos en menos de 2 s', () => {
    const many: CatalogItem[] = [];
    for (let i = 0; i < 50000; i++) many.push(it_('x' + i, 'movie', 'Película número ' + i + ' con título largo'));
    const big: CatalogSnapshot = { ...snap, movies: many };
    const t0 = Date.now();
    const r = searchIn(big, 'pelicula numero 4999', { kinds: ['movie'] });
    expect(Date.now() - t0).toBeLessThan(2000);
    expect(r.length).toBeGreaterThan(0);
  });
});
