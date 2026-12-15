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

describe('PUT /v1/iptv con otra IPTV: ¿es el mismo proveedor? (D-14)', () => {
  const B = { server: 'http://otro.test' };
  const T = 1700000000000;
  const push = async (token: string, library: string, changes: object[], since = 0) =>
    (await call('POST', '/v1/sync', { library, since, changes }, token)).body;
  const fav = (profile: string, id: number, changedAt = T, data: object | null = {}) => ({ profile, list: 'fav', key: 'movie:' + id, data, changedAt });
  const shown = async (token: string) =>
    (await current(token)).entries.map((e: any) => [e.key, e.changedAt, e.data !== null]).sort();

  async function ready() {
    const token = await signup();
    await put(token);
    const profile = (await call('POST', '/v1/profiles', { name: 'Ana' }, token)).body.id as string;
    return { token, profile, library: (await current(token)).library as string };
  }

  it('S-14: "sí" conserva las listas, también lo que otro dispositivo tenía pendiente', async () => {
    const { token, profile, library } = await ready();
    await push(token, library, [fav(profile, 1)]);
    expect((await put(token, { ...B, sameProvider: true })).status).toBe(204);
    const s = await current(token);
    expect(s.iptv).toEqual({ ...TV, ...B, library });
    expect(s.library).toBe(library);
    await push(token, library, [fav(profile, 2)]); // el otro dispositivo aún usaba la IPTV anterior
    expect(await shown(token)).toEqual([['movie:1', T, true], ['movie:2', T, true]]);
    // La anterior deja de tener biblioteca: ahora es la de la IPTV nueva.
    expect((await put(token, B)).status).toBe(204);
    expect((await put(token)).body).toEqual({ error: 'ASK_PROVIDER' });
  });

  it('S-15: "no" empieza con listas vacías y, al volver, las anteriores siguen ahí', async () => {
    const { token, profile, library } = await ready();
    await push(token, library, [fav(profile, 1)]);
    expect((await put(token, { ...B, sameProvider: false })).status).toBe(204);
    const other = await current(token);
    expect(other.library).not.toBe(library);
    expect(other.iptv.library).toBe(other.library);
    expect(other.entries).toEqual([]);
    // Un dispositivo atrasado sigue guardando en la biblioteca anterior.
    await push(token, library, [fav(profile, 2)]);
    expect(await shown(token)).toEqual([]);
    expect((await put(token, { sameProvider: false })).status).toBe(204);
    expect((await current(token)).library).toBe(library);
    expect(await shown(token)).toEqual([['movie:1', T, true], ['movie:2', T, true]]);
    expect((await env.DB.prepare('SELECT id FROM libraries').all()).results).toHaveLength(2);
  });

  it('"sí" con una IPTV que ya tenía otra biblioteca: se mezclan y la sobrante desaparece', async () => {
    const { token, profile, library } = await ready();
    await put(token, { ...B, sameProvider: false });
    const other = (await current(token)).library as string;
    await push(token, other, [fav(profile, 1, T + 10, null), fav(profile, 2, T), fav(profile, 3, T)]);
    await put(token, { sameProvider: false });
    await push(token, library, [fav(profile, 1, T), fav(profile, 2, T + 10, null), fav(profile, 4, T)]);
    const before = await current(token);

    expect((await put(token, { ...B, sameProvider: true })).status).toBe(204);
    expect(await shown(token)).toEqual([
      ['movie:1', T + 10, false], ['movie:2', T + 10, false], ['movie:3', T, true], ['movie:4', T, true],
    ]);
    expect((await current(token)).library).toBe(library);
    expect((await env.DB.prepare('SELECT id FROM libraries').all()).results).toEqual([{ id: library }]);
    // Un dispositivo que estaba al día recibe lo que ha cambiado de biblioteca.
    const news = await push(token, library, [], before.rev);
    expect(news.entries.map((e: any) => e.key).sort()).toEqual(['movie:1', 'movie:3']);
    // Uno atrasado que pide la biblioteca eliminada recibe la actual entera.
    expect(await push(token, other, [fav(profile, 9)], before.rev)).toMatchObject({ library, entries: expect.objectContaining({ length: 4 }) });
  });

  it('el mismo servidor y usuario no pregunta ni mezcla, se responda lo que se responda', async () => {
    const { token, library } = await ready();
    for (const sameProvider of [true, false]) {
      expect((await put(token, { password: 'p2', sameProvider })).status).toBe(204);
      expect((await current(token)).library).toBe(library);
    }
    expect((await put(token, { sameProvider: 'x' })).body).toEqual({ error: 'INVALID', field: 'sameProvider' });
  });

  it('el primer enlace con respuesta se comporta igual', async () => {
    const token = await signup();
    expect((await put(token, { sameProvider: true })).status).toBe(204);
    expect((await current(token)).iptv).toMatchObject(TV);
  });
});
