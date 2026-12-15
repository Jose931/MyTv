import { describe, expect, it } from 'vitest';
import { call, env, useService } from './helpers';

useService();

const TV = { server: 'http://proveedor.test:8080', username: 'usuario-iptv', password: 'clave-iptv' };
const signup = async (email = 'ana@casa.test') => (await call('POST', '/v1/signup', { email, password: 'clave-buena' })).body.token as string;
const put = (token: string, over = {}) => call('PUT', '/v1/iptv', { ...TV, ...over }, token);
const current = async (token: string) => (await call('POST', '/v1/sync', { library: null, since: 0, changes: [] }, token)).body;

describe('PUT /v1/iptv', () => {
  it('el primer enlace guarda los datos y crea la biblioteca', async () => {
    const token = await signup();
    expect((await current(token)).iptv).toBeNull();
    expect((await put(token)).status).toBe(204);
    const s = await current(token);
    expect(s.iptv).toEqual({ ...TV, library: s.library });
    expect(s.library).toBeTruthy();
  });

  it('mismo servidor y usuario con otra contraseña: misma biblioteca', async () => {
    const token = await signup();
    await put(token);
    const before = await current(token);
    expect((await put(token, { password: 'otra' })).status).toBe(204);
    const after = await current(token);
    expect(after.iptv.password).toBe('otra');
    expect(after.library).toBe(before.library);
    expect(after.rev).toBeGreaterThan(before.rev);
  });

  it('otro servidor o usuario sin respuesta → ASK_PROVIDER y no cambia nada', async () => {
    const token = await signup();
    await put(token);
    const before = await current(token);
    for (const over of [{ server: 'http://otro.test' }, { username: 'otro' }]) {
      const r = await put(token, over);
      expect([r.status, r.body]).toEqual([409, { error: 'ASK_PROVIDER' }]);
    }
    const after = await current(token);
    expect([after.iptv, after.rev]).toEqual([before.iptv, before.rev]);
  });

  it('dos primeros enlaces distintos a la vez: gana uno y al otro se le pregunta', async () => {
    const token = await signup();
    const r = await Promise.all([put(token), put(token, { server: 'http://otro.test' })]);
    expect(r.map((x) => x.status).sort()).toEqual([204, 409]);
    expect((await env.DB.prepare('SELECT id FROM libraries').all()).results).toHaveLength(1);
  });

  it('S-16: la base no contiene servidor, usuario ni contraseña legibles', async () => {
    const token = await signup();
    await put(token);
    for (const table of ['accounts', 'libraries', 'sessions']) {
      const text = JSON.stringify((await env.DB.prepare('SELECT * FROM ' + table).all()).results);
      for (const secret of ['proveedor.test', 'usuario-iptv', 'clave-iptv', token]) expect(text).not.toContain(secret);
    }
  });

  it('cada cuenta tiene la suya (FR-035); sin sesión no se puede', async () => {
    const ana = await signup();
    const luis = await signup('luis@casa.test');
    await put(ana);
    expect((await current(luis)).iptv).toBeNull();
    await put(luis);
    expect((await current(luis)).library).not.toBe((await current(ana)).library);
    expect((await call('PUT', '/v1/iptv', TV)).status).toBe(401);
  });

  it('datos no válidos → INVALID con el campo', async () => {
    const token = await signup();
    expect((await put(token, { server: 'proveedor.test' })).body).toEqual({ error: 'INVALID', field: 'server' });
    expect((await put(token, { username: '' })).body).toEqual({ error: 'INVALID', field: 'username' });
    expect((await put(token, { password: null })).body).toEqual({ error: 'INVALID', field: 'password' });
  });
});
