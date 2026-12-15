import { describe, expect, it } from 'vitest';
import { call, env, useService } from './helpers';

useService();

const TV = { server: 'http://proveedor.test:8080', username: 'u', password: 'p' };
const signup = async (email = 'ana@casa.test') => (await call('POST', '/v1/signup', { email, password: 'clave-buena' })).body.token as string;
const sync = async (token: string, over = {}) => (await call('POST', '/v1/sync', { library: null, since: 0, changes: [], ...over }, token)).body;

describe('POST /v1/sync: cuenta', () => {
  it('cuenta nueva: correo, sin IPTV, sin perfiles, hora y rev', async () => {
    const token = await signup();
    const before = Date.now();
    const s = await sync(token);
    expect(s).toMatchObject({ email: 'ana@casa.test', library: null, iptv: null, profiles: [], entries: [] });
    expect(s.now).toBeGreaterThanOrEqual(before);
    expect(s.now).toBeLessThanOrEqual(Date.now());
    expect(s.rev).toBeGreaterThan(0);
  });

  it('desde 0 trae la IPTV y los perfiles; con el último rev, no', async () => {
    const token = await signup();
    await call('PUT', '/v1/iptv', TV, token);
    const account = await env.DB.prepare('SELECT id FROM accounts').first<{ id: string }>();
    const add = (id: string, name: string, at: number) =>
      env.DB.prepare('INSERT INTO profiles (id, account_id, name, name_key, created_at) VALUES (?, ?, ?, ?, ?)').bind(id, account!.id, name, name.toLowerCase(), at).run();
    await add('p2', 'Luis', 2);
    await add('p1', 'Ana', 1);
    const first = await sync(token);
    expect(first.iptv).toMatchObject(TV);
    expect(first.profiles).toEqual([{ id: 'p1', name: 'Ana', avatar: null }, { id: 'p2', name: 'Luis', avatar: null }]);
    const second = await sync(token, { library: first.library, since: first.rev });
    expect(second).not.toHaveProperty('iptv');
    expect(second).not.toHaveProperty('profiles');
    expect(second).toMatchObject({ rev: first.rev, library: first.library, email: 'ana@casa.test' });
  });

  it('un cambio posterior a since sí llega', async () => {
    const token = await signup();
    await call('PUT', '/v1/iptv', TV, token);
    const first = await sync(token);
    await call('PUT', '/v1/iptv', { ...TV, password: 'nueva' }, token);
    const second = await sync(token, { library: first.library, since: first.rev });
    expect(second.iptv.password).toBe('nueva');
    expect(second).not.toHaveProperty('profiles');
  });

  it('biblioteca null, inexistente o de otra cuenta → la actual, como si since fuera 0', async () => {
    const ana = await signup();
    const luis = await signup('luis@casa.test');
    await call('PUT', '/v1/iptv', TV, ana);
    await call('PUT', '/v1/iptv', TV, luis);
    const mine = await sync(ana);
    const other = await sync(luis);
    for (const library of [null, 'no-existe', other.library]) {
      const s = await sync(ana, { library, since: mine.rev });
      expect(s.library).toBe(mine.library);
      expect(s.iptv).toMatchObject(TV);
      expect(s.profiles).toEqual([]);
    }
  });

  it('sin sesión → 401; petición mal formada → INVALID', async () => {
    expect((await call('POST', '/v1/sync', { library: null, since: 0, changes: [] })).status).toBe(401);
    const token = await signup();
    expect(await sync(token, { since: 'x' })).toEqual({ error: 'INVALID', field: 'since' });
    expect(await sync(token, { library: 7 })).toEqual({ error: 'INVALID', field: 'library' });
  });
});
