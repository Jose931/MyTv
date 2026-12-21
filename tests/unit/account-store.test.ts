import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanOldVersions, getCurrentProfile, getMain, saveMain, serverNow, setCurrentProfile, signOutLocal,
} from '../../src/core/account-store';
import type { MainAccount } from '../../src/core/account-store';
import { getCatalog, setCatalog, setCatalogStore } from '../../src/core/catalog';
import { setSortOrder } from '../../src/core/sort';
import { keysWithPrefix, setJson } from '../../src/core/storage';

let data: Map<string, string>;
let cleared: number;

const main = (over?: Partial<MainAccount>): MainAccount => ({
  email: 'ana@casa.test', token: 't', clockOffset: 0, rev: 1, library: null, iptv: null, profiles: [], ...over,
});
const keys = () => Array.from(data.keys()).map((k) => k.replace('mytv.v1.', '')).sort();
const catalog = { accountId: 'a', fetchedAt: 0, categories: [], live: [], movies: [], series: [] };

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
  cleared = 0;
  setCatalogStore({
    loadSnapshot: async () => null,
    saveSnapshot: async () => {},
    deleteSnapshot: async () => {},
    clear: async () => void (cleared += 1),
  });
  setCurrentProfile(null);
});

describe('cuenta MAIN guardada', () => {
  it('se guarda y se lee; sin código de sesión no hay cuenta', () => {
    expect(getMain()).toBeNull();
    saveMain(main());
    expect(getMain()).toEqual(main());
    setJson('main', { email: 'x' });
    expect(getMain()).toBeNull();
  });

  it('serverNow aplica la diferencia con el reloj del servicio', () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000);
    expect(serverNow()).toBe(1000);
    saveMain(main({ clockOffset: -300 }));
    expect(serverNow()).toBe(700);
    now.mockRestore();
  });

  it('el perfil en uso solo vive en memoria (FR-016)', () => {
    setCurrentProfile('p1');
    expect(getCurrentProfile()).toBe('p1');
    expect(data.size).toBe(0);
  });
});

describe('signOutLocal (FR-010)', () => {
  it('borra cuenta, IPTV, listas, catálogo y perfil en uso; conserva idioma y registro de errores', async () => {
    saveMain(main());
    ['iptv', 'lists.p1', 'lists.p2', 'prefs', 'errorlog'].forEach((k) => setJson(k, { a: 1 }));
    setCurrentProfile('p1');
    setCatalog(catalog);
    await signOutLocal();
    expect(keys()).toEqual(['errorlog', 'prefs']);
    expect(getCurrentProfile()).toBeNull();
    expect(getCatalog()).toBeNull();
    expect(cleared).toBe(1);
  });
});

describe('signOutLocal borra el orden elegido (spec 007, P-05)', () => {
  it('no queda ninguna clave sort.', async () => {
    saveMain(main());
    setSortOrder('p1', 'rating');
    setSortOrder('p2', 'year-asc');
    expect(keysWithPrefix('sort.')).toHaveLength(2);
    await signOutLocal();
    expect(keysWithPrefix('sort.')).toEqual([]);
  });
});

describe('cleanOldVersions (FR-032)', () => {
  it('borra la sesión, las cuentas y el catálogo de versiones anteriores', async () => {
    ['session', 'accounts', 'prefs', 'errorlog'].forEach((k) => setJson(k, { a: 1 }));
    await cleanOldVersions();
    expect(keys()).toEqual(['errorlog', 'prefs']);
    expect(cleared).toBe(1);
  });

  it('borra también las listas por cuenta de la IPTV, aunque no quede la sesión', async () => {
    ['acc.abc.mylist', 'acc.abc.progress', 'lists.p1'].forEach((k) => setJson(k, { a: 1 }));
    await cleanOldVersions();
    expect(keys()).toEqual(['lists.p1']);
  });

  it('sin restos no toca nada, tampoco el catálogo', async () => {
    saveMain(main());
    ['iptv', 'lists.p1', 'prefs'].forEach((k) => setJson(k, { a: 1 }));
    await cleanOldVersions();
    expect(keys()).toEqual(['iptv', 'lists.p1', 'main', 'prefs']);
    expect(cleared).toBe(0);
  });
});
