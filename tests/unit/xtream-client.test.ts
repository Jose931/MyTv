import { describe, expect, it } from 'vitest';
import { apiUrl, requestJson, toNum, toStr } from '../../src/core/xtream';
import { AppError } from '../../src/core/errors';
import { HttpError } from '../../src/platform/types';
import type { Platform } from '../../src/platform/types';

function platformWith(getText: () => Promise<string>): Platform {
  return {
    id: 'windows',
    getText,
    isOnline: () => true,
    createPlayer: () => {
      throw new Error('no se usa');
    },
    mapKey: () => null,
    exit: () => {},
  };
}

async function typeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'ok';
  } catch (e) {
    return e instanceof AppError ? e.type : 'otro';
  }
}

describe('apiUrl', () => {
  it('codifica usuario y contraseña', () => {
    expect(apiUrl('http://h:80', 'a b', 'p&ss=1')).toBe('http://h:80/player_api.php?username=a%20b&password=p%26ss%3D1');
  });
  it('añade acción y parámetros', () => {
    expect(apiUrl('http://h', 'u', 'p', 'get_vod_info', { vod_id: 5 })).toBe(
      'http://h/player_api.php?username=u&password=p&action=get_vod_info&vod_id=5',
    );
  });
});

describe('toNum / toStr', () => {
  it('convierte números y textos numéricos', () => {
    expect(toNum('8')).toBe(8);
    expect(toNum(8)).toBe(8);
    expect(toNum('')).toBeNull();
    expect(toNum('abc')).toBeNull();
    expect(toNum(null)).toBeNull();
    expect(toNum('7.5')).toBe(7.5);
  });
  it('toStr', () => {
    expect(toStr(null)).toBe('');
    expect(toStr(12)).toBe('12');
    expect(toStr(' x ')).toBe('x');
  });
});

describe('requestJson: clasificación de fallos', () => {
  it('offline → no_connection', async () => {
    expect(await typeOf(requestJson(platformWith(() => Promise.reject(new HttpError('offline'))), 'u'))).toBe('no_connection');
  });
  it('timeout → server_timeout', async () => {
    expect(await typeOf(requestJson(platformWith(() => Promise.reject(new HttpError('timeout'))), 'u'))).toBe('server_timeout');
  });
  it('unreachable → server_unreachable', async () => {
    expect(await typeOf(requestJson(platformWith(() => Promise.reject(new HttpError('unreachable'))), 'u'))).toBe('server_unreachable');
  });
  it('HTTP 404 y 500 → server_unreachable', async () => {
    expect(await typeOf(requestJson(platformWith(() => Promise.reject(new HttpError('http', 404))), 'u'))).toBe('server_unreachable');
    expect(await typeOf(requestJson(platformWith(() => Promise.reject(new HttpError('http', 500))), 'u'))).toBe('server_unreachable');
  });
  it('HTTP 401 y 403 → bad_credentials', async () => {
    expect(await typeOf(requestJson(platformWith(() => Promise.reject(new HttpError('http', 401))), 'u'))).toBe('bad_credentials');
    expect(await typeOf(requestJson(platformWith(() => Promise.reject(new HttpError('http', 403))), 'u'))).toBe('bad_credentials');
  });
  it('respuesta que no es JSON → server_unreachable', async () => {
    expect(await typeOf(requestJson(platformWith(() => Promise.resolve('<html>')), 'u'))).toBe('server_unreachable');
  });
  it('JSON correcto', async () => {
    expect(await requestJson(platformWith(() => Promise.resolve('[1,2]')), 'u')).toEqual([1, 2]);
  });
  it('auth = 0 durante la sesión → account_rejected (y no si se desactiva la comprobación)', async () => {
    const p = platformWith(() => Promise.resolve('{"user_info":{"auth":0}}'));
    expect(await typeOf(requestJson(p, 'u'))).toBe('account_rejected');
    expect(await typeOf(requestJson(p, 'u', undefined, { checkAuth: false }))).toBe('ok');
  });
});
