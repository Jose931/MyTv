import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ sync: vi.fn() }));
vi.mock('../../src/core/account-api', async (original) => ({ ...(await original<object>()), sync: api.sync }));

import { AccountError } from '../../src/core/account-api';
import { getMain, saveMain } from '../../src/core/account-store';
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
