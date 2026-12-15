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

describe('POST /v1/sync: listas', () => {
  const T = 1700000000000;
  const fav = (profile: string, key: string, changedAt = T, data: object | null = {}) => ({ profile, list: 'fav', key, data, changedAt });
  const seen = (profile: string, key: string, changedAt: number, data: object | null) => ({ profile, list: 'progress', key, data, changedAt });

  /** Cuenta con IPTV y un perfil, ya sincronizada. */
  async function ready(email = 'ana@casa.test') {
    const token = await signup(email);
    await call('PUT', '/v1/iptv', TV, token);
    const profile = (await call('POST', '/v1/profiles', { name: 'Ana' }, token)).body.id as string;
    const { library, rev } = await sync(token);
    return { token, profile, library, rev };
  }
  const entriesOf = async (a: { token: string }) => (await sync(a.token)).entries as any[];

  it('guarda los cambios, los devuelve y solo trae los posteriores a since', async () => {
    const a = await ready();
    const one = fav(a.profile, 'movie:10');
    const two = seen(a.profile, 'series:7', T + 1, { key: 'episode:71', positionSec: 60 });
    const first = await sync(a.token, { library: a.library, since: a.rev, changes: [one] });
    expect(first.entries).toEqual([one]);
    expect(first.rev).toBeGreaterThan(a.rev);
    const second = await sync(a.token, { library: a.library, since: first.rev, changes: [two] });
    expect(second.entries).toEqual([two]);
    const third = await sync(a.token, { library: a.library, since: second.rev });
    expect([third.entries, third.rev]).toEqual([[], second.rev]);
    expect(await entriesOf(a)).toEqual([one, two]);
    expect(first).not.toHaveProperty('iptv');
    expect(first).not.toHaveProperty('profiles');
  });

  it('S-12: un alta más antigua que la baja no la deshace, y el quitado llega a los demás', async () => {
    const a = await ready();
    await sync(a.token, { library: a.library, changes: [fav(a.profile, 'movie:10', T)] });
    const before = await sync(a.token);
    const removed = fav(a.profile, 'movie:10', T + 100, null);
    await sync(a.token, { library: a.library, changes: [removed] });
    await sync(a.token, { library: a.library, changes: [fav(a.profile, 'movie:10', T + 50)] });
    expect((await sync(a.token, { library: a.library, since: before.rev })).entries).toEqual([removed]);
  });

  it('con la misma fecha se queda lo que ya había', async () => {
    const a = await ready();
    await sync(a.token, { library: a.library, changes: [seen(a.profile, 'movie:1', T, { n: 1 })] });
    await sync(a.token, { library: a.library, changes: [seen(a.profile, 'movie:1', T, { n: 2 })] });
    expect((await entriesOf(a))[0].data).toEqual({ n: 1 });
  });

  it('S-13: dos dispositivos cambian elementos distintos y se conservan los dos', async () => {
    const a = await ready();
    await Promise.all(['movie:1', 'movie:2'].map((key) => sync(a.token, { library: a.library, since: a.rev, changes: [fav(a.profile, key)] })));
    expect((await entriesOf(a)).map((e) => e.key).sort()).toEqual(['movie:1', 'movie:2']);
  });

  it('S-17: una fecha futura se guarda y se devuelve con la hora del servicio', async () => {
    const a = await ready();
    const s = await sync(a.token, { library: a.library, changes: [fav(a.profile, 'movie:1', Date.now() + 3600000)] });
    expect(s.entries[0].changedAt).toBe(s.now);
    expect((await entriesOf(a))[0].changedAt).toBe(s.now);
  });

  it('S-11: con un perfil o una biblioteca de otra cuenta, los cambios se ignoran', async () => {
    const a = await ready();
    const b = await ready('luis@casa.test');
    const s = await sync(a.token, { library: a.library, changes: [fav(b.profile, 'movie:1'), fav(a.profile, 'movie:2')] });
    expect(s.entries.map((e: any) => e.key)).toEqual(['movie:2']);
    const t = await sync(a.token, { library: b.library, since: 999, changes: [fav(a.profile, 'movie:3'), fav(b.profile, 'movie:3')] });
    expect(t.library).toBe(a.library);
    expect(t.entries.map((e: any) => e.key)).toEqual(['movie:2']);
    expect(await entriesOf(b)).toEqual([]);
    expect((await sync(b.token)).rev).toBe(b.rev);
  });

  it('los cambios de un perfil eliminado se ignoran sin error', async () => {
    const a = await ready();
    const other = (await call('POST', '/v1/profiles', { name: 'Luis' }, a.token)).body.id;
    await sync(a.token, { library: a.library, changes: [fav(other, 'movie:1')] });
    await call('DELETE', '/v1/profiles/' + other, undefined, a.token);
    const s = await sync(a.token, { library: a.library, changes: [fav(other, 'movie:2'), fav(a.profile, 'movie:3')] });
    expect(s.entries.map((e: any) => e.key)).toEqual(['movie:3']);
  });

  it('admite 500 cambios en una petición', async () => {
    const a = await ready();
    const changes = Array.from({ length: 500 }, (_, i) => fav(a.profile, 'movie:' + i));
    expect((await sync(a.token, { library: a.library, changes })).entries).toHaveLength(500);
  });

  it('cambios mal formados → INVALID, sin guardar ninguno', async () => {
    const a = await ready();
    const good = fav(a.profile, 'movie:1');
    const bad = [
      7, null, { ...good, list: 'otra' }, { ...good, key: 'movie' }, { ...good, key: 'disco:1' }, { ...good, key: 'movie:' },
      { ...good, list: 'progress', key: 'live:1' }, { ...good, data: 'x' }, { ...good, data: [1] }, { ...good, data: undefined },
      { ...good, changedAt: 'x' }, { ...good, changedAt: -1 }, { ...good, profile: 3 },
    ];
    for (const change of bad) {
      expect(await sync(a.token, { library: a.library, changes: [good, change] })).toEqual({ error: 'INVALID', field: 'changes' });
    }
    expect(await sync(a.token, { changes: {} })).toEqual({ error: 'INVALID', field: 'changes' });
    expect(await entriesOf(a)).toEqual([]);
  });
});
