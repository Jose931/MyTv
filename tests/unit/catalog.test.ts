import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildSections, clearCatalog, downloadCatalog, getCatalog, getSections, liveSummary, needsRefresh, normalizeText, orderItems, recentMovies,
  recentSeries, setCatalog, setCatalogStore, UNCATEGORIZED,
} from '../../src/core/catalog';
import type { CatalogStore } from '../../src/core/catalog-store';
import type { CatalogItem, CatalogSnapshot } from '../../src/core/types';
import { HttpError } from '../../src/platform/types';
import type { Platform } from '../../src/platform/types';

function installLocalStorage() {
  const data = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
  };
}

function item(over: Partial<CatalogItem> & { id: string; kind: CatalogItem['kind']; name: string }): CatalogItem {
  return { search: normalizeText(over.name), categoryId: '1', image: null, addedAt: null, rating: null, ...over };
}

describe('normalizeText', () => {
  it('quita acentos y pasa a minúsculas', () => {
    expect(normalizeText('Acción')).toBe('accion');
    expect(normalizeText('CAMIÓN Ñandú')).toBe('camion nandu');
  });
});

describe('orden', () => {
  it('películas por addedAt descendente', () => {
    const l = orderItems('movie', [
      item({ id: '1', kind: 'movie', name: 'B', addedAt: 100 }),
      item({ id: '2', kind: 'movie', name: 'A', addedAt: 300 }),
      item({ id: '3', kind: 'movie', name: 'C', addedAt: 200 }),
    ]);
    expect(l.map((i) => i.id)).toEqual(['2', '3', '1']);
  });
  it('sin fecha: alfabético en español; con fecha primero', () => {
    const l = orderItems('series', [
      item({ id: '1', kind: 'series', name: 'Zeta' }),
      item({ id: '2', kind: 'series', name: 'Árbol' }),
      item({ id: '3', kind: 'series', name: 'Beta' }),
      item({ id: '4', kind: 'series', name: 'Con fecha', addedAt: 5 }),
    ]);
    expect(l.map((i) => i.name)).toEqual(['Con fecha', 'Árbol', 'Beta', 'Zeta']);
  });
  it('canales por num', () => {
    const l = orderItems('live', [
      item({ id: '1', kind: 'live', name: 'C', num: 3 }),
      item({ id: '2', kind: 'live', name: 'A', num: 1 }),
      item({ id: '3', kind: 'live', name: 'B', num: 2 }),
    ]);
    expect(l.map((i) => i.id)).toEqual(['2', '3', '1']);
  });
});

function snapshot(): CatalogSnapshot {
  return {
    accountId: 'a',
    fetchedAt: 0,
    categories: [
      { id: '2', kind: 'movie', name: 'Drama', order: 0 },
      { id: '1', kind: 'movie', name: 'Acción', order: 1 },
      { id: '9', kind: 'movie', name: 'Vacía', order: 2 },
      { id: '1', kind: 'series', name: 'Series', order: 0 },
    ],
    live: [],
    movies: [
      item({ id: 'm1', kind: 'movie', name: 'Uno', categoryId: '1', addedAt: 10 }),
      item({ id: 'm2', kind: 'movie', name: 'Dos', categoryId: '2', addedAt: 20 }),
      item({ id: 'm3', kind: 'movie', name: 'Tres', categoryId: UNCATEGORIZED, addedAt: 30 }),
    ],
    series: [],
  };
}

describe('secciones', () => {
  it('categorías en el orden del proveedor, vacías ocultas, "Sin categoría" al final', () => {
    const s = buildSections(snapshot(), 'movie');
    expect(s.map((x) => x.id)).toEqual(['2', '1', UNCATEGORIZED]);
  });
  it('getSections traduce "Sin categoría"', () => {
    installLocalStorage();
    setCatalog(snapshot());
    expect(getSections('movie').pop()!.name).toBe('Sin categoría');
  });
});

describe('needsRefresh', () => {
  it('verdadero a partir de 24 h', () => {
    const h = 3600 * 1000;
    expect(needsRefresh(0, 23 * h)).toBe(false);
    expect(needsRefresh(0, 24 * h)).toBe(true);
    expect(needsRefresh(0, 30 * h)).toBe(true);
  });
});

describe('filas resumen', () => {
  it('películas y series recientes y canales en el orden del proveedor', () => {
    const snap: CatalogSnapshot = {
      accountId: 'a', fetchedAt: 0, categories: [],
      movies: orderItems('movie', [
        item({ id: '1', kind: 'movie', name: 'Vieja', addedAt: 1 }),
        item({ id: '2', kind: 'movie', name: 'Nueva', addedAt: 9 }),
      ]),
      series: orderItems('series', [item({ id: 's2', kind: 'series', name: 'B' }), item({ id: 's1', kind: 'series', name: 'A' })]),
      live: orderItems('live', [item({ id: 'l2', kind: 'live', name: 'Dos', num: 2 }), item({ id: 'l1', kind: 'live', name: 'Uno', num: 1 })]),
    };
    setCatalog(snap);
    expect(recentMovies(30).map((i) => i.id)).toEqual(['2', '1']);
    expect(recentMovies(1).map((i) => i.id)).toEqual(['2']);
    expect(recentSeries(30).map((i) => i.id)).toEqual(['s1', 's2']);
    expect(liveSummary(30).map((i) => i.id)).toEqual(['l1', 'l2']);
  });
});

describe('downloadCatalog', () => {
  const creds = { accountId: 'a', server: 'http://h', username: 'u', password: 'p' };
  function memoryStore(): CatalogStore & { saved: CatalogSnapshot | null } {
    const s = {
      saved: null as CatalogSnapshot | null,
      loadSnapshot: async () => s.saved,
      saveSnapshot: async (x: CatalogSnapshot) => {
        s.saved = x;
      },
      deleteSnapshot: async () => {
        s.saved = null;
      },
      clear: async () => {
        s.saved = null;
      },
    };
    return s;
  }
  function platformWith(fail: string | null): Platform {
    const responses: Record<string, unknown> = {
      get_live_categories: [{ category_id: '1', category_name: 'Noticias' }],
      get_vod_categories: [{ category_id: '1', category_name: 'Acción' }],
      get_series_categories: [{ category_id: '1', category_name: 'Drama' }],
      get_live_streams: [{ stream_id: 1, name: 'Canal', category_id: '1', num: 1 }],
      get_vod_streams: [{ stream_id: 2, name: 'Peli', category_id: '77', added: '5' }],
      get_series: [{ series_id: 3, name: 'Serie', category_id: '1' }],
    };
    return {
      id: 'windows',
      isOnline: () => true,
      createPlayer: () => {
        throw new Error('no');
      },
      mapKey: () => null,
      exit: () => {},
      getText: (url: string) => {
        const action = /action=([a-z_]+)/.exec(url)![1];
        if (action === fail) return Promise.reject(new HttpError('timeout'));
        return Promise.resolve(JSON.stringify(responses[action]));
      },
    };
  }

  beforeEach(installLocalStorage);

  it('clearCatalog vacía lo guardado y lo de memoria, aunque falle el almacén', async () => {
    const store = memoryStore();
    setCatalogStore(store);
    await downloadCatalog(platformWith(null), creds);
    expect(getCatalog()).not.toBeNull();
    await clearCatalog();
    expect(store.saved).toBeNull();
    expect(getCatalog()).toBeNull();

    setCatalogStore({ ...store, clear: () => Promise.reject(new Error('sin IndexedDB')) });
    setCatalog(snapshot());
    await clearCatalog();
    expect(getCatalog()).toBeNull();
  });

  it('una descarga en curso al vaciar el catálogo no lo vuelve a guardar', async () => {
    const store = memoryStore();
    setCatalogStore(store);
    const pending = downloadCatalog(platformWith(null), creds);
    await clearCatalog();
    await pending;
    expect(store.saved).toBeNull();
    expect(getCatalog()).toBeNull();
  });

  it('guarda la instantánea y avisa del avance', async () => {
    const st = memoryStore();
    setCatalogStore(st);
    const steps: number[] = [];
    const snap = await downloadCatalog(platformWith(null), creds, (d) => steps.push(d));
    expect(steps).toEqual([1, 2, 3, 4, 5, 6]);
    expect(st.saved).toBe(snap);
    expect(snap.movies[0].categoryId).toBe(UNCATEGORIZED); // categoría 77 no existe
  });

  it('si alguna de las 6 falla, se conserva la anterior', async () => {
    const st = memoryStore();
    const previous = snapshot();
    st.saved = previous;
    setCatalogStore(st);
    await expect(downloadCatalog(platformWith('get_series'), creds)).rejects.toMatchObject({ type: 'server_timeout' });
    expect(st.saved).toBe(previous);
  });
});
