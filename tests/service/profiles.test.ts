import { describe, expect, it } from 'vitest';
import { call, env, useService } from './helpers';

useService();

const signup = async (email = 'ana@casa.test') => (await call('POST', '/v1/signup', { email, password: 'clave-buena' })).body.token as string;
const create = (token: string | null, name: unknown) => call('POST', '/v1/profiles', { name }, token);
const rename = (token: string | null, id: string, name: unknown) => call('PATCH', '/v1/profiles/' + id, { name }, token);
const edit = (token: string | null, id: string, change: object) => call('PATCH', '/v1/profiles/' + id, change, token);
const remove = (token: string | null, id: string) => call('DELETE', '/v1/profiles/' + id, undefined, token);
const current = async (token: string) => (await call('POST', '/v1/sync', { library: null, since: 0, changes: [] }, token)).body;
const names = async (token: string) => (await current(token)).profiles.map((p: { name: string }) => p.name);
const outcome = (r: { status: number; body: any }) => [r.status, r.body && r.body.error];

/** Crea los perfiles en orden y devuelve sus identificadores. */
async function seed(token: string, list: string[]): Promise<string[]> {
  const ids: string[] = [];
  for (const name of list) ids.push((await create(token, name)).body.id);
  return ids;
}

describe('crear un perfil', () => {
  it('lo guarda sin espacios alrededor, sin avatar y en orden de creación', async () => {
    const token = await signup();
    const r = await create(token, '  Ana ');
    expect(r.status).toBe(201);
    await create(token, 'Luis');
    expect((await current(token)).profiles).toEqual([
      { id: r.body.id, name: 'Ana', avatar: null },
      { id: expect.any(String), name: 'Luis', avatar: null },
    ]);
  });

  it('S-09: el mismo nombre con otras mayúsculas o espacios → NAME_TAKEN', async () => {
    const token = await signup();
    await create(token, 'Ana');
    expect(outcome(await create(token, ' ana '))).toEqual([409, 'NAME_TAKEN']);
    expect(await names(token)).toEqual(['Ana']);
  });

  it('nombre vacío, de 21 caracteres o que no es texto → INVALID; con 20 vale', async () => {
    const token = await signup();
    for (const name of ['', '   ', 'a'.repeat(21), null, 7]) {
      const r = await create(token, name);
      expect([r.status, r.body]).toEqual([400, { error: 'INVALID', field: 'name' }]);
    }
    expect((await create(token, ' ' + 'ñ'.repeat(20) + ' ')).status).toBe(201);
  });

  it('S-08: dos altas a la vez con 4 perfiles → una entra y la otra MAX_PROFILES', async () => {
    const token = await signup();
    await seed(token, ['1', '2', '3', '4']);
    const r = await Promise.all([create(token, '5'), create(token, '6')]);
    expect(r.map(outcome).sort()).toEqual([[201, undefined], [409, 'MAX_PROFILES']]);
    expect(await names(token)).toHaveLength(5);
  });
});

describe('cambiar el nombre', () => {
  it('se permite cambiar solo las mayúsculas del propio perfil', async () => {
    const token = await signup();
    const [id] = await seed(token, ['Ana']);
    expect((await rename(token, id, 'ANA')).status).toBe(204);
    expect(await names(token)).toEqual(['ANA']);
  });

  it('nombre de otro perfil → NAME_TAKEN; no válido → INVALID; no cambia nada', async () => {
    const token = await signup();
    const [, luis] = await seed(token, ['Ana', 'Luis']);
    const before = (await current(token)).rev;
    expect(outcome(await rename(token, luis, 'ana'))).toEqual([409, 'NAME_TAKEN']);
    expect(outcome(await rename(token, luis, ''))).toEqual([400, 'INVALID']);
    expect(await names(token)).toEqual(['Ana', 'Luis']);
    expect((await current(token)).rev).toBe(before);
  });

  it('perfil que no existe → PROFILE_GONE', async () => {
    const token = await signup();
    await seed(token, ['Ana']);
    expect(outcome(await rename(token, crypto.randomUUID(), 'Luis'))).toEqual([404, 'PROFILE_GONE']);
  });
});

describe('avatar', () => {
  const HEAD = 'data:image/jpeg;base64,';
  const PHOTO = HEAD + '/9j/4AAQSkZJRg==';
  const OTHER = HEAD + '/9j/4AAQSkZJRgAB';
  /** De `length` caracteres en total, con contenido base64 correcto. */
  const sized = (length: number) => HEAD + 'A'.repeat(length - HEAD.length);
  const LIMIT = 100 * 1024;
  // El contenido en base64 va de 4 en 4 caracteres: el mayor que cabe en el límite.
  const BIGGEST = LIMIT - ((LIMIT - HEAD.length) % 4);
  const avatars = async (token: string) => (await current(token)).profiles.map((p: { avatar: string | null }) => p.avatar);

  it('se puede poner al crear el perfil, y `null` es no tener', async () => {
    const token = await signup();
    expect((await call('POST', '/v1/profiles', { name: 'Ana', avatar: PHOTO }, token)).status).toBe(201);
    expect((await call('POST', '/v1/profiles', { name: 'Luis', avatar: null }, token)).status).toBe(201);
    expect(await avatars(token)).toEqual([PHOTO, null]);
  });

  it('se pone, se cambia y se quita sin tocar el nombre ni los demás perfiles', async () => {
    const token = await signup();
    const [ana] = await seed(token, ['Ana', 'Luis']);
    for (const avatar of [PHOTO, OTHER, null]) {
      const before = (await current(token)).rev;
      expect((await edit(token, ana, { avatar })).status).toBe(204);
      const after = await current(token);
      expect(after.profiles).toEqual([{ id: ana, name: 'Ana', avatar }, { id: expect.any(String), name: 'Luis', avatar: null }]);
      expect(after.rev).toBeGreaterThan(before);
    }
  });

  it('si no se envía, no cambia', async () => {
    const token = await signup();
    const [ana] = await seed(token, ['Ana']);
    await edit(token, ana, { avatar: PHOTO });
    expect((await rename(token, ana, 'Eva')).status).toBe(204);
    expect((await current(token)).profiles).toEqual([{ id: ana, name: 'Eva', avatar: PHOTO }]);
  });

  it('nombre y avatar a la vez: si el nombre ya está en uso no cambia ninguno', async () => {
    const token = await signup();
    const [ana, luis] = await seed(token, ['Ana', 'Luis']);
    expect((await edit(token, ana, { name: 'Eva', avatar: PHOTO })).status).toBe(204);
    const before = await current(token);
    expect(outcome(await edit(token, luis, { name: 'eva', avatar: PHOTO }))).toEqual([409, 'NAME_TAKEN']);
    const after = await current(token);
    expect(after.profiles).toEqual([{ id: ana, name: 'Eva', avatar: PHOTO }, { id: luis, name: 'Luis', avatar: null }]);
    expect(after.rev).toBe(before.rev);
  });

  it('100 KB justos valen', async () => {
    const token = await signup();
    const [ana] = await seed(token, ['Ana']);
    expect((await edit(token, ana, { avatar: sized(BIGGEST) })).status).toBe(204);
    expect((await avatars(token))[0]).toHaveLength(BIGGEST);
  });

  it('de más de 100 KB, de otro tipo o que no es base64 → INVALID y no cambia nada', async () => {
    const token = await signup();
    const [ana] = await seed(token, ['Ana']);
    await edit(token, ana, { avatar: PHOTO });
    const before = await current(token);
    const bad = [
      sized(BIGGEST + 4),
      PHOTO.replace('jpeg', 'png'),
      PHOTO.replace('image/jpeg', 'text/html'),
      'https://otro.test/foto.jpg',
      HEAD,
      HEAD + '/9j/4AA',
      HEAD + '/9j/4AA"',
      HEAD + '/9j/\n4AA',
      PHOTO + '\n',
      '',
      7,
      true,
      { data: PHOTO },
    ];
    for (const avatar of bad) {
      const changed = await edit(token, ana, { name: 'Eva', avatar });
      expect([changed.status, changed.body]).toEqual([400, { error: 'INVALID', field: 'avatar' }]);
      const created = await call('POST', '/v1/profiles', { name: 'Luis', avatar }, token);
      expect([created.status, created.body]).toEqual([400, { error: 'INVALID', field: 'avatar' }]);
    }
    const after = await current(token);
    expect([after.profiles, after.rev]).toEqual([before.profiles, before.rev]);
  });

  it('una edición sin nombre ni avatar → INVALID', async () => {
    const token = await signup();
    const [ana] = await seed(token, ['Ana']);
    expect(outcome(await edit(token, ana, {}))).toEqual([400, 'INVALID']);
  });

  it('S-11: no se puede poner en un perfil de otra cuenta', async () => {
    const ana = await signup();
    const luis = await signup('luis@casa.test');
    const [id] = await seed(luis, ['Luis']);
    expect(outcome(await edit(ana, id, { avatar: PHOTO }))).toEqual([404, 'PROFILE_GONE']);
    expect(await avatars(luis)).toEqual([null]);
  });
});

describe('eliminar un perfil', () => {
  it('S-10: el único no se puede eliminar', async () => {
    const token = await signup();
    const [id] = await seed(token, ['Ana']);
    expect(outcome(await remove(token, id))).toEqual([409, 'LAST_PROFILE']);
    expect(await names(token)).toEqual(['Ana']);
  });

  it('dos bajas a la vez con 2 perfiles: siempre queda uno', async () => {
    const token = await signup();
    const ids = await seed(token, ['Ana', 'Luis']);
    const r = await Promise.all(ids.map((id) => remove(token, id)));
    expect(r.map(outcome).sort()).toEqual([[204, ''], [409, 'LAST_PROFILE']]);
    expect(await names(token)).toHaveLength(1);
  });

  it('uno que ya no existe → PROFILE_GONE', async () => {
    const token = await signup();
    const [id] = await seed(token, ['Ana', 'Luis']);
    expect((await remove(token, id)).status).toBe(204);
    expect(outcome(await remove(token, id))).toEqual([404, 'PROFILE_GONE']);
  });

  it('borra sus listas de todas las bibliotecas y no toca las de los demás', async () => {
    const token = await signup();
    const [ana, luis] = await seed(token, ['Ana', 'Luis']);
    const account = await env.DB.prepare('SELECT id FROM accounts').first<{ id: string }>();
    for (const library of ['L1', 'L2']) {
      await env.DB.prepare('INSERT INTO libraries (id, account_id, iptv_key) VALUES (?, ?, ?)').bind(library, account!.id, library).run();
      for (const profile of [ana, luis]) {
        await env.DB.prepare("INSERT INTO entries (profile_id, library_id, list, item_key, data, changed_at, rev) VALUES (?, ?, 'fav', 'movie:1', '{}', 1, 1)").bind(profile, library).run();
      }
    }
    await remove(token, ana);
    const left = (await env.DB.prepare('SELECT profile_id FROM entries').all<{ profile_id: string }>()).results;
    expect(left.map((e) => e.profile_id)).toEqual([luis, luis]);
  });
});

describe('sincronización y aislamiento', () => {
  it('cada cambio sube rev, y los perfiles solo llegan a quien no los tiene al día', async () => {
    const token = await signup();
    await call('PUT', '/v1/iptv', { server: 'http://a.test', username: 'u', password: 'p' }, token);
    let last = await current(token);
    const since = async () => (await call('POST', '/v1/sync', { library: last.library, since: last.rev, changes: [] }, token)).body;
    const [ana] = await seed(token, ['Ana']);
    const steps = [() => create(token, 'Luis'), () => rename(token, ana, 'Eva'), () => remove(token, ana)];
    for (const step of steps) {
      last = await since();
      expect((await since()).profiles).toBeUndefined();
      await step();
      const next = await since();
      expect(next.rev).toBeGreaterThan(last.rev);
      expect(next.profiles).toBeDefined();
      expect(next.iptv).toBeUndefined();
    }
  });

  it('S-11: una cuenta no puede tocar los perfiles de otra, y el mismo nombre vale en las dos', async () => {
    const ana = await signup();
    const luis = await signup('luis@casa.test');
    const [id] = await seed(luis, ['Casa', 'Tele']);
    await seed(ana, ['Casa', 'Otro']);
    const before = await current(luis);
    expect(outcome(await rename(ana, id, 'Robado'))).toEqual([404, 'PROFILE_GONE']);
    expect(outcome(await remove(ana, id))).toEqual([404, 'PROFILE_GONE']);
    const after = await current(luis);
    expect([after.profiles, after.rev]).toEqual([before.profiles, before.rev]);
  });

  it('sin sesión no se puede', async () => {
    expect((await create(null, 'Ana')).status).toBe(401);
    expect((await rename(null, 'x', 'Ana')).status).toBe(401);
    expect((await remove(null, 'x')).status).toBe(401);
  });
});
