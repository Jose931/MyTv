import { beforeEach, describe, expect, it } from 'vitest';
import { getSortOrder, releaseYear, setSortOrder, sortItems, SORT_ORDERS, yearFromName } from '../../src/core/sort';
import type { SortOrder } from '../../src/core/sort';
import { normalizeText } from '../../src/core/text';
import type { CatalogItem } from '../../src/core/types';

const NOW = 2026;

let n = 0;
function item(name: string, over?: { r?: number | null; y?: number }): CatalogItem {
  n += 1;
  const out: CatalogItem = {
    id: String(n), kind: 'movie', name, search: normalizeText(name), categoryId: '1', image: null, addedAt: null,
    rating: over && over.r !== undefined ? over.r : null,
  };
  if (over && over.y !== undefined) out.year = over.y;
  return out;
}
const names = (list: CatalogItem[]) => list.map((i) => i.name);
const sort = (list: CatalogItem[], order: SortOrder) => sortItems(list, order, NOW);

describe('sortItems (contracts/orden.md §1)', () => {
  const saga = () => [
    item('Harry Potter y la cámara (2005) 1080p'),
    item('Harry Potter y la piedra (2001) 1080p'),
    item('Harry Potter y el misterio (2011) 1080p'),
    item('Harry Potter y la orden (2002) 1080p'),
  ];

  it('S-01: la saga por fecha, la más antigua primero', () => {
    expect(names(sort(saga(), 'year-asc')).map((s) => yearFromName(s, NOW))).toEqual([2001, 2002, 2005, 2011]);
  });

  it('S-02: la saga por fecha, la más reciente primero', () => {
    expect(names(sort(saga(), 'year-desc')).map((s) => yearFromName(s, NOW))).toEqual([2011, 2005, 2002, 2001]);
  });

  it('S-03: mismo año, desempate alfabético; sin año, al final', () => {
    const list = [item('B (2005)'), item('A (2005) x265'), item('C')];
    expect(names(sort(list, 'year-asc'))).toEqual(['A (2005) x265', 'B (2005)', 'C']);
  });

  it('S-04: sin año, al final también de más reciente a más antigua', () => {
    const list = [item('B (2005)'), item('A (2005) x265'), item('C')];
    expect(names(sort(list, 'year-desc'))).toEqual(['A (2005) x265', 'B (2005)', 'C']);
  });

  it('S-05: valoración de mayor a menor; null y 0 al final, por orden alfabético', () => {
    const list = [item('Zeta', { r: 7 }), item('Alfa', { r: null }), item('Beta', { r: 9 }), item('Gamma', { r: 0 }), item('Delta', { r: 7 })];
    expect(names(sort(list, 'rating'))).toEqual(['Beta', 'Delta', 'Zeta', 'Alfa', 'Gamma']);
  });

  it('S-06: alfabético con `search` (la ñ cuenta como n, sin tildes)', () => {
    const list = [item('Ñandú'), item('árbol'), item('Barco'), item('Árbol 2')];
    expect(names(sort(list, 'name'))).toEqual(['árbol', 'Árbol 2', 'Barco', 'Ñandú']);
  });

  it('S-07: manda el campo del catálogo sobre el nombre', () => {
    const list = [item('Otra (2020)'), item('Serie (2023)', { y: 2019 })];
    expect(names(sort(list, 'year-asc'))).toEqual(['Serie (2023)', 'Otra (2020)']);
    expect(releaseYear(list[1], NOW)).toBe(2019);
  });

  it('S-08: lista vacía y de un título, sin error', () => {
    SORT_ORDERS.forEach((o) => {
      expect(sort([], o)).toEqual([]);
      const one = [item('Solo')];
      expect(sort(one, o)).toEqual(one);
    });
  });

  it('S-09: `default` conserva el orden, y ningún orden cambia la lista de entrada', () => {
    const list = [item('Zeta', { r: 1 }), item('Alfa (1999)', { r: 9 }), item('Mu', { r: 5 })];
    const copy = list.slice();
    expect(sort(list, 'default')).toEqual(copy);
    expect(sort(list, 'default')).not.toBe(list);
    SORT_ORDERS.forEach((o) => {
      sort(list, o);
      expect(list).toEqual(copy);
      list.forEach((it2, i) => expect(it2).toBe(copy[i]));
    });
  });

  it('S-10: mismo nombre y misma valoración, en el orden de entrada', () => {
    const a = item('Igual', { r: 6 });
    const b = item('Igual', { r: 6 });
    const c = item('Igual', { r: 6 });
    expect(sort([c, a, b], 'rating')).toEqual([c, a, b]);
    expect(sort([c, a, b], 'name')).toEqual([c, a, b]);
    expect(sort([b, c, a], 'year-asc')).toEqual([b, c, a]);
  });

  it('S-11: 30 000 títulos, cada orden rápido en el ordenador', () => {
    const big: CatalogItem[] = [];
    for (let i = 0; i < 30000; i++) {
      big.push(item('Título ' + ((i * 7919) % 30000) + ' (' + (1950 + (i % 76)) + ')', { r: (i % 100) / 10 }));
    }
    SORT_ORDERS.forEach((o) => {
      const t0 = Date.now();
      const out = sort(big, o);
      expect(Date.now() - t0, o).toBeLessThan(300);
      expect(out).toHaveLength(30000);
    });
  });

  it('con `year` en unos y sin él en otros, los de `year` cuentan igual que los del nombre', () => {
    const list = [item('Sin (2010)'), item('Campo', { y: 2005 }), item('Nada')];
    expect(names(sort(list, 'year-asc'))).toEqual(['Campo', 'Sin (2010)', 'Nada']);
  });
});

describe('yearFromName', () => {
  const cases: Array<[string, number | null]> = [
    ['Harry Potter y la piedra filosofal (2001) 1080p', 2001],
    ['Los niños del mar - 2019', 2019],
    ['1917 - 2019', 2019],
    ['2012 (2009)_1080p_x264', 2009],
    ['Entre Ellas (2017) (2017)_720p x264', 2017],
    ['Blade Runner 2049', null],
    ['2012', 2012],
    ['Street Food: Asia 1080p', null],
    ['Peli 4K 2160p', null],
    ['Código 12019', null],
    ['Sin año', null],
  ];
  cases.forEach(([name, year]) => it(name, () => expect(yearFromName(name, NOW)).toBe(year)));
});

describe('preferencia de orden por perfil', () => {
  beforeEach(() => {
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
  });

  it('P-01: un perfil sin clave tiene `default`', () => {
    expect(getSortOrder('p1')).toBe('default');
  });

  it('P-02: lo que se guarda se lee', () => {
    setSortOrder('p1', 'rating');
    expect(getSortOrder('p1')).toBe('rating');
  });

  it('P-03: cada perfil tiene la suya', () => {
    setSortOrder('p1', 'rating');
    expect(getSortOrder('p2')).toBe('default');
  });

  it('P-04: un valor guardado que no es de los cinco vale `default`', () => {
    localStorage.setItem('mytv.v1.sort.p1', JSON.stringify('foo'));
    expect(getSortOrder('p1')).toBe('default');
    localStorage.setItem('mytv.v1.sort.p1', JSON.stringify(3));
    expect(getSortOrder('p1')).toBe('default');
    localStorage.setItem('mytv.v1.sort.p1', 'no es json');
    expect(getSortOrder('p1')).toBe('default');
  });

  it('elegir `default` guarda "default" (no borra la clave)', () => {
    setSortOrder('p1', 'name');
    setSortOrder('p1', 'default');
    expect(localStorage.getItem('mytv.v1.sort.p1')).toBe('"default"');
  });
});
