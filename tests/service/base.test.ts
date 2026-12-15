import { describe, expect, it, vi } from 'vitest';
import { createSession, requireSession } from '../../service/src/auth';
import { json, readJson } from '../../service/src/common';
import { decryptJson, encryptJson, hashPassword, iptvKey, randomToken, sha256, verifyPassword } from '../../service/src/crypto';
import type { Route } from '../../service/src/index';
import { call, env, useService } from './helpers';

useService();

const routes: Route[] = [
  { method: 'GET', path: /^\/ok$/, run: async () => json({ ok: true }) },
  { method: 'GET', path: /^\/privado$/, run: async (r, e) => json({ email: (await requireSession(r, e)).email }) },
  { method: 'POST', path: /^\/eco\/(\w+)$/, run: async (r, _e, [id]) => json({ id, body: await readJson(r) }) },
  { method: 'GET', path: /^\/roto$/, run: async () => { throw new Error('detalle secreto'); } },
];

async function account(id: string, email: string) {
  const p = await hashPassword(env, 'clave-buena');
  await env.DB.prepare('INSERT INTO accounts (id, email, pass_hash, pass_salt, pass_iter) VALUES (?, ?, ?, ?, ?)')
    .bind(id, email, p.pass_hash, p.pass_salt, p.pass_iter).run();
}

describe('peticiones', () => {
  it('OPTIONS permite Authorization y Content-Type durante 24 horas', async () => {
    const r = await call('OPTIONS', '/v1/sync');
    expect(r.status).toBe(204);
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(r.headers.get('Access-Control-Allow-Headers')).toMatch(/Authorization.*Content-Type/);
    for (const m of ['POST', 'PUT', 'PATCH', 'DELETE']) expect(r.headers.get('Access-Control-Allow-Methods')).toContain(m);
    expect(r.headers.get('Access-Control-Max-Age')).toBe('86400');
  });

  it('CORS en respuestas correctas y de error', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const [path, status] of [['/ok', 200], ['/privado', 401], ['/no-existe', 404], ['/roto', 500]] as const) {
      const r = await call('GET', path, undefined, null, routes);
      expect(r.status, path).toBe(status);
      expect(r.headers.get('Access-Control-Allow-Origin'), path).toBe('*');
    }
    log.mockRestore();
  });

  it('un fallo inesperado no da detalles, ni en la respuesta ni en el registro', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await call('GET', '/roto?token=abc', undefined, null, routes);
    expect(r.body).toEqual({ error: 'SERVER_ERROR' });
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/secreto|abc/);
    log.mockRestore();
  });

  it('ruta o método desconocidos → 404', async () => {
    expect((await call('GET', '/v1/nada')).status).toBe(404);
    expect((await call('POST', '/ok', {}, null, routes)).status).toBe(404);
  });

  it('cuerpo JSON: correcto, mal formado y de más de 1 MB', async () => {
    expect((await call('POST', '/eco/x1', { a: 1 }, null, routes)).body).toEqual({ id: 'x1', body: { a: 1 } });
    for (const bad of ['{no', '[]', 'null', '']) {
      expect((await call('POST', '/eco/x', bad, null, routes)).body, bad).toEqual({ error: 'INVALID', field: 'body' });
    }
    const big = await call('POST', '/eco/x', { a: 'x'.repeat(1024 * 1024) }, null, routes);
    expect(big.status).toBe(400);
    expect(big.body).toEqual({ error: 'INVALID', field: 'body' });
  });
});

describe('sesiones', () => {
  it('sin sesión, o con una inventada → 401 SESSION_REVOKED', async () => {
    for (const token of [null, 'x', randomToken()]) {
      const r = await call('GET', '/privado', undefined, token, routes);
      expect(r.status).toBe(401);
      expect(r.body).toEqual({ error: 'SESSION_REVOKED' });
    }
  });

  it('cada código lleva a su cuenta, y en la base solo está su huella', async () => {
    await account('a', 'ana@casa.test');
    await account('b', 'luis@casa.test');
    const ta = await createSession(env, 'a');
    const tb = await createSession(env, 'b');
    expect((await call('GET', '/privado', undefined, ta, routes)).body.email).toBe('ana@casa.test');
    expect((await call('GET', '/privado', undefined, tb, routes)).body.email).toBe('luis@casa.test');
    const rows = (await env.DB.prepare('SELECT token_hash FROM sessions').all<{ token_hash: string }>()).results;
    expect(rows.map((r) => r.token_hash).sort()).toEqual([await sha256(ta), await sha256(tb)].sort());
    expect(JSON.stringify(rows)).not.toContain(ta);
  });

  it('eliminar una cuenta elimina sus sesiones', async () => {
    await account('a', 'ana@casa.test');
    const token = await createSession(env, 'a');
    await env.DB.prepare('DELETE FROM accounts WHERE id = ?').bind('a').run();
    expect((await call('GET', '/privado', undefined, token, routes)).status).toBe(401);
  });
});

describe('cifrado', () => {
  it('contraseña correcta e incorrecta; la misma contraseña da huellas distintas', async () => {
    const one = await hashPassword(env, 'Contraseña ñ 1');
    const two = await hashPassword(env, 'Contraseña ñ 1');
    expect(one.pass_hash).not.toBe(two.pass_hash);
    expect(JSON.stringify(one)).not.toContain('Contraseña');
    expect(await verifyPassword(env, 'Contraseña ñ 1', one)).toBe(true);
    expect(await verifyPassword(env, 'Contraseña ñ 2', one)).toBe(false);
  });

  it('se respetan las vueltas guardadas con cada contraseña', async () => {
    const rec = await hashPassword(env, 'clave-buena');
    expect(await verifyPassword(env, 'clave-buena', { ...rec, pass_iter: rec.pass_iter / 2 })).toBe(false);
  });

  it('una copia de la base no sirve sin PEPPER', async () => {
    const rec = await hashPassword(env, 'clave-buena');
    expect(await verifyPassword({ ...env, PEPPER: 'otro' }, 'clave-buena', rec)).toBe(false);
    await expect(hashPassword({ ...env, PEPPER: '' }, 'clave-buena')).rejects.toThrow();
  });

  it('cifra y descifra, distinto cada vez', async () => {
    const data = { server: 'http://tv.test', username: 'ñandú', password: 'secreta' };
    const one = await encryptJson(env, data);
    const two = await encryptJson(env, data);
    expect(one).not.toBe(two);
    expect(one).not.toContain('secreta');
    expect(await decryptJson(env, one)).toEqual(data);
    await expect(decryptJson({ ...env, DATA_KEY: btoa('x'.repeat(32)) }, one)).rejects.toThrow();
  });

  it('la huella de una IPTV depende del servidor y del usuario', async () => {
    const key = await iptvKey(env, 'http://a', 'u');
    expect(await iptvKey(env, 'http://a', 'u')).toBe(key);
    expect(await iptvKey(env, 'http://b', 'u')).not.toBe(key);
    expect(await iptvKey(env, 'http://a', 'v')).not.toBe(key);
  });
});
