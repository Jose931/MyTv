import { beforeEach, describe, expect, it } from 'vitest';
import {
  checkAccount, clearSession, dismissExpiryWarning, getSession, login, makeAccountId, saveSession, shouldWarnExpiry, updatePassword,
  verifyIptv,
} from '../../src/core/session';
import { setJson } from '../../src/core/storage';
import type { Session } from '../../src/core/session';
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

  it('verifyIptv comprueba los datos sin guardar nada', async () => {
    const s = await verifyIptv(fakePlatform(okBody(null)), ' h.tv:80/ ', ' demo ', 'clave');
    expect(s).toMatchObject({ server: 'http://h.tv:80', username: 'demo', password: 'clave', accountId: makeAccountId('http://h.tv:80', 'demo') });
    expect(data.size).toBe(0);
  });

  it('login guarda la sesión en la clave iptv y nada más', async () => {
    const s = await login(fakePlatform(okBody(Date.now() + 30 * DAY)), ' h.tv:80/ ', ' demo ', 'clave');
    expect(s.server).toBe('http://h.tv:80');
    expect(getSession()?.password).toBe('clave');
    expect(Array.from(data.keys())).toEqual(['mytv.v1.iptv']);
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

  const session = (over?: Partial<Session>): Session => ({
    accountId: makeAccountId('http://h', 'u'), server: 'http://h', username: 'u', password: 'x',
    expiresAt: null, status: 'active', maxConnections: 1, liveFormat: 'ts', ...over,
  });

  it('checkAccount pregunta siempre al proveedor: una IPTV renovada vuelve a funcionar (FR-015)', async () => {
    saveSession(session({ expiresAt: Date.now() - DAY }));
    const renewed = Math.floor((Date.now() + 30 * DAY) / 1000) * 1000;
    expect((await checkAccount(fakePlatform(okBody(renewed)))).status).toBe('active');
    expect(getSession()?.expiresAt).toBe(renewed);
  });

  it('checkAccount no recupera los datos si se cierra sesión o cambia la IPTV mientras pregunta', async () => {
    saveSession(session());
    const closed = checkAccount(fakePlatform(okBody(null)));
    clearSession();
    await closed;
    expect(getSession()).toBeNull();

    saveSession(session());
    const changed = checkAccount(fakePlatform(okBody(null)));
    saveSession(session({ password: 'nueva' }));
    await changed;
    expect(getSession()?.password).toBe('nueva');
  });

  it('updatePassword cambia solo la contraseña; sin sesión no hace nada', () => {
    updatePassword('y');
    expect(getSession()).toBeNull();
    saveSession(session());
    updatePassword('y');
    expect(getSession()).toEqual(session({ password: 'y' }));
  });

  it('clearSession borra los datos de la IPTV y conserva el resto', () => {
    saveSession(session());
    ['prefs', 'errorlog', 'main', 'lists.p1'].forEach((k) => setJson(k, { a: 1 }));
    clearSession();
    expect(Array.from(data.keys()).sort()).toEqual(['mytv.v1.errorlog', 'mytv.v1.lists.p1', 'mytv.v1.main', 'mytv.v1.prefs']);
  });
});
