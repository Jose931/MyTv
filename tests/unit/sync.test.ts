import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ sync: vi.fn() }));
vi.mock('../../src/core/account-api', async (original) => ({ ...(await original<object>()), sync: api.sync }));

import { AccountError } from '../../src/core/account-api';
import { getMain, saveMain } from '../../src/core/account-store';
import { getEntries, pendingChanges, setEntry } from '../../src/core/lists';
import { makeAccountId, saveSession } from '../../src/core/session';
import type { Session } from '../../src/core/session';
import { remove } from '../../src/core/storage';
import { setOnRevoked, syncNow, syncWithin, withSession } from '../../src/core/sync';

const iptv = { server: 'http://a', username: 'u', password: 'p', library: 'L1' };
const answer = (over = {}) => ({ now: Date.now(), rev: 7, email: 'ana@casa.test', library: 'L1', entries: [], ...over });
let revoked: number;

function login(token = 't') {
  saveMain({ email: '', token, clockOffset: 0, rev: 0, library: null, iptv: null, profiles: [] });
}
/** Respuesta que se entrega cuando la prueba quiere. */
function deferred() {
  let resolve!: (v: unknown) => void;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
}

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
  api.sync.mockReset();
  revoked = 0;
  setOnRevoked(() => void (revoked += 1));
  login();
});

describe('syncNow', () => {
  it('guarda lo recibido y conserva lo que no viene', async () => {
    const profiles = [{ id: 'p1', name: 'Ana', avatar: null }];
    api.sync.mockResolvedValueOnce(answer({ now: Date.now() + 60000, iptv, profiles }));
    expect(await syncNow()).toBe('ok');
    expect(api.sync).toHaveBeenLastCalledWith('t', { library: null, since: 0, changes: [] });
    expect(getMain()).toMatchObject({ email: 'ana@casa.test', rev: 7, library: 'L1', iptv, profiles });
    expect(Math.abs(getMain()!.clockOffset - 60000)).toBeLessThan(1000);

    api.sync.mockResolvedValueOnce(answer({ rev: 8 }));
    await syncNow();
    expect(api.sync).toHaveBeenLastCalledWith('t', { library: 'L1', since: 7, changes: [] });
    expect(getMain()).toMatchObject({ rev: 8, iptv, profiles });

    api.sync.mockResolvedValueOnce(answer({ rev: 9, iptv: null }));
    await syncNow();
    expect(getMain()!.iptv).toBeNull();
  });

  it('una sola petición a la vez; si se pide otra, se repite al terminar', async () => {
    const first = deferred();
    api.sync.mockReturnValueOnce(first.promise).mockResolvedValue(answer());
    const calls = [syncNow(), syncNow(), syncNow()];
    expect(api.sync).toHaveBeenCalledTimes(1);
    first.resolve(answer());
    expect(await Promise.all(calls)).toEqual(['ok', 'ok', 'ok']);
    expect(api.sync).toHaveBeenCalledTimes(2);
  });

  it('sin conexión → offline, sin tocar la copia', async () => {
    api.sync.mockRejectedValueOnce(new AccountError('OFFLINE'));
    const before = getMain();
    expect(await syncNow()).toBe('offline');
    expect(getMain()).toEqual(before);
    expect(revoked).toBe(0);
  });

  it('la respuesta que llega tras cerrar sesión, o con otra cuenta, se descarta', async () => {
    const one = deferred();
    api.sync.mockReturnValueOnce(one.promise);
    const closed = syncNow();
    remove('main');
    one.resolve(answer());
    expect(await closed).toBe('revoked');
    expect(getMain()).toBeNull();

    login('t');
    const two = deferred();
    api.sync.mockReturnValueOnce(two.promise);
    const changed = syncNow();
    login('otra');
    two.resolve(answer());
    await changed;
    expect(getMain()).toMatchObject({ token: 'otra', rev: 0 });
  });

  it('sin cuenta no pide nada', async () => {
    remove('main');
    expect(await syncNow()).toBe('revoked');
    expect(api.sync).not.toHaveBeenCalled();
  });
});

describe('sesión cerrada desde otro sitio', () => {
  it('avisa una sola vez aunque fallen varias llamadas', async () => {
    const fail = () => Promise.reject(new AccountError('SESSION_REVOKED'));
    setOnRevoked(() => {
      revoked += 1;
      remove('main');
    });
    const r = await Promise.all([withSession(fail), withSession(fail)].map((p) => p.catch((e) => e.code)));
    expect(r).toEqual(['SESSION_REVOKED', 'SESSION_REVOKED']);
    expect(revoked).toBe(1);
  });

  it('syncNow responde revoked', async () => {
    api.sync.mockRejectedValueOnce(new AccountError('SESSION_REVOKED'));
    expect(await syncNow()).toBe('revoked');
    expect(revoked).toBe(1);
  });
});

describe('syncWithin', () => {
  it('no espera más de lo indicado; lo que llega después sí se guarda', async () => {
    const slow = deferred();
    api.sync.mockReturnValueOnce(slow.promise);
    expect(await syncWithin(20)).toBe('offline');
    slow.resolve(answer());
    await vi.waitFor(() => expect(getMain()!.rev).toBe(7));
  });
});

describe('listas', () => {
  type Request = { library: string | null; since: number; changes: any[] };
  const request = (n: number) => api.sync.mock.calls[n][1] as Request;
  const ready = (over = {}) =>
    saveMain({ email: '', token: 't', clockOffset: 0, rev: 5, library: 'L1', iptv, profiles: [{ id: 'p1', name: 'Ana', avatar: null }], ...over });
  const entry = (key: string, changedAt: number, data: object | null = {}) => ({ profile: 'p1', list: 'fav', key, data, changedAt });
  const favs = () => getEntries('p1', 'fav').map((e) => e.key);
  /** El servicio guarda lo enviado y lo devuelve. */
  const echo = (over = {}) => (_: string, r: Request) => Promise.resolve(answer({ entries: r.changes, ...over }));

  beforeEach(() => {
    vi.useFakeTimers();
    ready();
  });
  afterEach(async () => {
    // Que no quede ninguna sincronización programada para la prueba siguiente.
    remove('main');
    await vi.advanceTimersByTimeAsync(60000);
    vi.useRealTimers();
  });

  it('envía los pendientes de todos los perfiles y deja de tenerlos pendientes', async () => {
    ready({ profiles: [{ id: 'p1', name: 'Ana', avatar: null }, { id: 'p2', name: 'Luis', avatar: null }] });
    setEntry('p1', 'fav', 'movie:1', {}, 1);
    setEntry('p2', 'fav', 'movie:2', null, 1);
    api.sync.mockImplementation(echo());
    expect(await syncNow()).toBe('ok');
    expect(request(0)).toEqual({ library: 'L1', since: 5, changes: [entry('movie:1', 1), { ...entry('movie:2', 1, null), profile: 'p2' }] });
    expect(pendingChanges()).toEqual([]);
  });

  it('en lotes de 500', async () => {
    for (let i = 0; i < 501; i++) setEntry('p1', 'fav', 'movie:' + i, {}, 1);
    api.sync.mockImplementation(echo());
    await syncNow();
    expect(api.sync.mock.calls.map((c) => c[1].changes.length)).toEqual([500, 1]);
    expect(pendingChanges()).toEqual([]);
    expect(favs()).toHaveLength(501);
  });

  it('lo recibido se mezcla; un cambio hecho durante el envío sigue pendiente', async () => {
    setEntry('p1', 'fav', 'movie:1', {}, 1);
    const slow = deferred();
    api.sync.mockReturnValueOnce(slow.promise);
    const done = syncNow();
    setEntry('p1', 'fav', 'movie:1', null, 2);
    slow.resolve(answer({ entries: [entry('movie:1', 1), entry('movie:8', 1)] }));
    await done;
    expect(favs()).toEqual(['movie:8']);
    expect(pendingChanges()).toEqual([entry('movie:1', 2, null)]);
  });

  it('sin conexión los cambios siguen pendientes', async () => {
    setEntry('p1', 'fav', 'movie:1', {}, 1);
    api.sync.mockRejectedValueOnce(new AccountError('OFFLINE'));
    expect(await syncNow()).toBe('offline');
    expect(pendingChanges()).toHaveLength(1);
  });

  it('si responde con otra biblioteca, sustituye las listas', async () => {
    setEntry('p1', 'fav', 'movie:1', {}, 1);
    api.sync.mockResolvedValueOnce(answer({ library: 'L9', iptv: { ...iptv, library: 'L9' }, entries: [entry('movie:9', 1)] }));
    await syncNow();
    expect([favs(), pendingChanges(), getMain()!.library]).toEqual([['movie:9'], [], 'L9']);
  });

  it('elimina las listas de los perfiles que ya no existen', async () => {
    setEntry('p1', 'fav', 'movie:1', {}, 1);
    setEntry('p2', 'fav', 'movie:2', {}, 1);
    api.sync.mockResolvedValueOnce(answer({ profiles: [{ id: 'p1', name: 'Ana', avatar: null }] }));
    await syncNow();
    expect([favs(), getEntries('p2', 'fav')]).toEqual([['movie:1'], []]);
  });

  it('la respuesta que llega tras cerrar sesión no deja listas', async () => {
    const slow = deferred();
    api.sync.mockReturnValueOnce(slow.promise);
    const done = syncNow();
    remove('main');
    slow.resolve(answer({ entries: [entry('movie:1', 1)] }));
    await done;
    expect(favs()).toEqual([]);
  });

  describe('otra IPTV con otra biblioteca (D-14, D-15)', () => {
    const other = { server: 'http://b', username: 'u', password: 'p', library: 'L2' };
    it('mientras se usa la anterior, sigue con su biblioteca', async () => {
      saveSession({ accountId: makeAccountId('http://a', 'u'), server: 'http://a', username: 'u', password: 'p' } as Session);
      api.sync.mockResolvedValue(answer({ iptv: other }));
      await syncNow();
      expect(api.sync).toHaveBeenCalledTimes(1);
      expect(getMain()).toMatchObject({ library: 'L1', iptv: other });
    });

    it('al adoptarla, envía antes los pendientes de la anterior y pide la nueva desde el principio', async () => {
      ready({ iptv: other });
      setEntry('p1', 'fav', 'movie:1', {}, 1);
      api.sync.mockImplementationOnce(echo()).mockResolvedValueOnce(answer({ library: 'L2', rev: 8, entries: [entry('movie:2', 1)] }));
      expect(await syncNow()).toBe('ok');
      expect([request(0).library, request(0).changes.length]).toEqual(['L1', 1]);
      expect(request(1)).toEqual({ library: 'L2', since: 0, changes: [] });
      expect([favs(), getMain()!.library, getMain()!.rev]).toEqual([['movie:2'], 'L2', 8]);
    });

    it('si no se pueden enviar, no se pierden', async () => {
      ready({ iptv: other });
      setEntry('p1', 'fav', 'movie:1', {}, 1);
      api.sync.mockRejectedValueOnce(new AccountError('OFFLINE'));
      expect(await syncNow()).toBe('offline');
      expect([favs(), getMain()!.library]).toEqual([['movie:1'], 'L1']);
    });
  });

  describe('cuándo (D-13)', () => {
    it('3 s después de un cambio; otro cambio mientras tanto no lo aplaza', async () => {
      api.sync.mockImplementation(echo());
      setEntry('p1', 'fav', 'movie:1', {});
      await vi.advanceTimersByTimeAsync(2000);
      setEntry('p1', 'fav', 'movie:2', {});
      expect(api.sync).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1000);
      expect(request(0).changes).toHaveLength(2);
      await vi.advanceTimersByTimeAsync(120000);
      expect(api.sync).toHaveBeenCalledTimes(1);
    });

    it('tras un fallo reintenta cada 30 s mientras haya pendientes', async () => {
      setEntry('p1', 'fav', 'movie:1', {});
      api.sync.mockRejectedValueOnce(new AccountError('OFFLINE')).mockRejectedValueOnce(new AccountError('OFFLINE')).mockImplementation(echo());
      await vi.advanceTimersByTimeAsync(3000);
      expect(api.sync).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(29000);
      expect(api.sync).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1000);
      expect(api.sync).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(30000);
      expect(api.sync).toHaveBeenCalledTimes(3);
      await vi.advanceTimersByTimeAsync(120000);
      expect(api.sync).toHaveBeenCalledTimes(3);
    });

    it('un fallo sin pendientes no se reintenta', async () => {
      api.sync.mockRejectedValue(new AccountError('OFFLINE'));
      await syncNow();
      await vi.advanceTimersByTimeAsync(120000);
      expect(api.sync).toHaveBeenCalledTimes(1);
    });
  });
});
