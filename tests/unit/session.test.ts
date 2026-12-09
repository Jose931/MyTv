import { beforeEach, describe, expect, it } from 'vitest';
import {
  dismissExpiryWarning, getSession, invalidateSession, listAccounts, login, logout, makeAccountId, shouldWarnExpiry,
} from '../../src/core/session';
import { setJson } from '../../src/core/storage';
import { AppError } from '../../src/core/errors';
import type { Platform } from '../../src/platform/types';

let data: Map<string, string>;
function installLocalStorage() {
  data = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
  };
}

const DAY = 86400000;

function fakePlatform(body: unknown): Platform {
  return {
    id: 'windows',
    getText: () => Promise.resolve(JSON.stringify(body)),
    isOnline: () => true,
    createPlayer: () => {
      throw new Error('no');
    },
    mapKey: () => null,
    exit: () => {},
  };
}

const okBody = (exp: number | null) => ({
  user_info: { auth: 1, status: 'Active', exp_date: exp === null ? null : String(Math.floor(exp / 1000)), max_connections: '1', active_cons: '0', allowed_output_formats: ['m3u8'] },
});

describe('session', () => {
  beforeEach(installLocalStorage);

  it('accountId igual para la misma pareja servidor + usuario y distinto si cambia uno', () => {
    expect(makeAccountId('http://a', 'u')).toBe(makeAccountId('http://a', 'u'));
    expect(makeAccountId('http://a', 'u')).not.toBe(makeAccountId('http://b', 'u'));
    expect(makeAccountId('http://a', 'u')).not.toBe(makeAccountId('http://a', 'v'));
  });

  it('shouldWarnExpiry: solo si quedan ≤ 7 días y > 0', () => {
    const now = 1_000_000_000_000;
    expect(shouldWarnExpiry(now + 5 * DAY, now)).toBe(true);
    expect(shouldWarnExpiry(now + 7 * DAY, now)).toBe(true);
    expect(shouldWarnExpiry(now + 8 * DAY, now)).toBe(false);
    expect(shouldWarnExpiry(now, now)).toBe(false);
    expect(shouldWarnExpiry(now - DAY, now)).toBe(false);
    expect(shouldWarnExpiry(null, now)).toBe(false);
  });

  it('dismissExpiryWarning no escribe nada en localStorage', () => {
    const before = data.size;
    dismissExpiryWarning();
    expect(data.size).toBe(before);
  });

  it('login guarda la sesión y la cuenta sin contraseña', async () => {
    const s = await login(fakePlatform(okBody(Date.now() + 30 * DAY)), ' h.tv:80/ ', ' demo ', 'clave');
    expect(s.server).toBe('http://h.tv:80');
    expect(getSession()?.password).toBe('clave');
    const accounts = listAccounts();
    expect(accounts).toHaveLength(1);
    expect(JSON.stringify(accounts)).not.toContain('clave');
  });

  it('login con credenciales rechazadas lanza bad_credentials', async () => {
    await expect(login(fakePlatform({ user_info: { auth: 0 } }), 'h', 'u', 'p')).rejects.toMatchObject({ type: 'bad_credentials' });
  });

  it('login con cuenta caducada lanza account_expired con la fecha', async () => {
    const exp = new Date(2026, 11, 1, 12).getTime();
    const body = okBody(exp);
    body.user_info.status = 'Expired';
    try {
      await login(fakePlatform(body), 'h', 'u', 'p');
      throw new Error('debía fallar');
    } catch (e) {
      expect(e).toBeInstanceOf(AppError);
      expect((e as AppError).type).toBe('account_expired');
      expect((e as AppError).params.fecha).toBe('01/12/2026');
    }
  });

  function seed() {
    const id = makeAccountId('http://h', 'u');
    setJson('session', { accountId: id, server: 'http://h', username: 'u', password: 'x', expiresAt: null, status: 'active', maxConnections: 1, liveFormat: 'ts' });
    setJson('accounts', [{ id, server: 'http://h', username: 'u', lastLoginAt: 1 }]);
    setJson('prefs', { language: 'en' });
    setJson('errorlog', [{ at: 1 }]);
    setJson('acc.' + id + '.mylist', [1]);
    setJson('acc.' + id + '.progress', [2]);
    return id;
  }

  it('logout borra la sesión (y la contraseña) y conserva el resto', () => {
    const id = seed();
    logout();
    expect(data.has('mytv.v1.session')).toBe(false);
    for (const k of ['mytv.v1.accounts', 'mytv.v1.prefs', 'mytv.v1.errorlog', 'mytv.v1.acc.' + id + '.mylist', 'mytv.v1.acc.' + id + '.progress']) {
      expect(data.has(k), k).toBe(true);
    }
    expect(Array.from(data.values()).join('')).not.toContain('"password"');
  });

  it('invalidateSession conserva los mismos datos', () => {
    const id = seed();
    invalidateSession('expired');
    expect(data.has('mytv.v1.session')).toBe(false);
    expect(data.has('mytv.v1.acc.' + id + '.mylist')).toBe(true);
    expect(data.has('mytv.v1.prefs')).toBe(true);
    seed();
    invalidateSession('rejected');
    expect(data.has('mytv.v1.errorlog')).toBe(true);
  });
});
