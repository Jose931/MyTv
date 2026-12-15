import { describe, expect, it } from 'vitest';
import { advance, call, env, useService } from './helpers';

useService();

const ANA = { email: 'ana@casa.test', password: 'clave-buena' };
const signup = (over = {}) => call('POST', '/v1/signup', { ...ANA, ...over });
const login = (over = {}) => call('POST', '/v1/login', { ...ANA, ...over });
const wrong = () => login({ password: 'clave-mala' });
const codes = async (n: number, fn: () => Promise<{ body: any }>) => {
  const out: string[] = [];
  for (let i = 0; i < n; i++) out.push((await fn()).body.error || 'OK');
  return out;
};
const sync = (token: string) => call('POST', '/v1/sync', { library: null, since: 0, changes: [] }, token);

describe('alta', () => {
  it('S-01: correo autorizado, no autorizado y repetido', async () => {
    const ok = await signup();
    expect(ok.status).toBe(201);
    expect(ok.body.token).toMatch(/^[0-9a-f]{64}$/);
    expect((await sync(ok.body.token)).body.email).toBe('ana@casa.test');
    const no = await signup({ email: 'otro@casa.test' });
    expect([no.status, no.body]).toEqual([403, { error: 'EMAIL_NOT_ALLOWED' }]);
    const again = await signup();
    expect([again.status, again.body]).toEqual([409, { error: 'EMAIL_TAKEN' }]);
  });

  it('S-02: correo con mayúsculas y espacios', async () => {
    expect((await signup({ email: '  ANA@Casa.Test ' })).status).toBe(201);
    expect((await login()).status).toBe(200);
    expect((await signup({ email: 'luis@casa.test' })).status).toBe(201); // en la lista, con mayúsculas
  });

  it('datos no válidos → INVALID con el campo, sin crear nada', async () => {
    expect((await signup({ password: '1234567' })).body).toEqual({ error: 'INVALID', field: 'password' });
    expect((await signup({ password: 12345678 })).body).toEqual({ error: 'INVALID', field: 'password' });
    expect((await signup({ email: 'ana' })).body).toEqual({ error: 'INVALID', field: 'email' });
    expect((await login()).body.error).toBe('NO_ACCOUNT');
  });

  it('primero se mira si existe: repetido y retirado de los autorizados → EMAIL_TAKEN', async () => {
    await signup();
    env.ALLOWED_EMAILS = '';
    expect((await signup()).body.error).toBe('EMAIL_TAKEN');
    expect((await login()).status).toBe(200); // retirarlo no bloquea la cuenta que ya existe
  });

  it('dos altas a la vez con el mismo correo: solo una', async () => {
    const r = await Promise.all([signup(), signup()]);
    expect(r.map((x) => x.status).sort()).toEqual([201, 409]);
  });

  it('la contraseña no se guarda', async () => {
    await signup();
    const rows = (await env.DB.prepare('SELECT * FROM accounts').all()).results;
    expect(JSON.stringify(rows)).not.toContain('clave-buena');
  });
});

describe('entrada y bloqueo', () => {
  it('correo sin cuenta → NO_ACCOUNT', async () => {
    const r = await login();
    expect([r.status, r.body]).toEqual([404, { error: 'NO_ACCOUNT' }]);
  });

  it('S-03 y S-04: 5 fallos bloquean 15 minutos, también con la contraseña correcta', async () => {
    const { token } = (await signup()).body;
    expect(await codes(5, wrong)).toEqual(['WRONG_PASSWORD', 'WRONG_PASSWORD', 'WRONG_PASSWORD', 'WRONG_PASSWORD', 'LOCKED']);
    const r = await login();
    expect([r.status, r.body.error]).toEqual([429, 'LOCKED']);
    expect(r.body.retryAfterSec).toBeGreaterThan(14 * 60);
    expect(r.body.retryAfterSec).toBeLessThanOrEqual(15 * 60);
    expect((await sync(token)).status).toBe(200); // quien ya estaba dentro sigue igual (FR-006)
    advance(14 * 60000);
    expect((await login()).body.error).toBe('LOCKED');
    advance(61000);
    expect((await login()).status).toBe(200);
  });

  it('tras el bloqueo se empieza de cero', async () => {
    await signup();
    await codes(5, wrong);
    advance(15 * 60000 + 1000);
    expect(await codes(5, wrong)).toEqual(['WRONG_PASSWORD', 'WRONG_PASSWORD', 'WRONG_PASSWORD', 'WRONG_PASSWORD', 'LOCKED']);
  });

  it('S-05: 4 fallos, un acierto y 4 fallos nunca bloquean', async () => {
    await signup();
    expect(await codes(4, wrong)).not.toContain('LOCKED');
    expect((await login()).status).toBe(200);
    expect(await codes(4, wrong)).not.toContain('LOCKED');
    expect((await login()).status).toBe(200);
  });

  it('muchos intentos a la vez no se saltan el límite', async () => {
    await signup();
    const r = await Promise.all(Array.from({ length: 12 }, wrong));
    expect(r.filter((x) => x.body.error === 'WRONG_PASSWORD')).toHaveLength(4);
    expect((await login()).body.error).toBe('LOCKED');
  });

  it('el bloqueo es de cada cuenta', async () => {
    await signup();
    await signup({ email: 'luis@casa.test' });
    await codes(5, wrong);
    expect((await login({ email: 'luis@casa.test' })).status).toBe(200);
  });
});

describe('cerrar sesión', () => {
  it('cierra solo la de ese dispositivo', async () => {
    const tv = (await signup()).body.token;
    const pc = (await login()).body.token;
    expect((await call('POST', '/v1/logout', undefined, tv)).status).toBe(204);
    expect((await sync(tv)).body.error).toBe('SESSION_REVOKED');
    expect((await sync(pc)).status).toBe(200);
  });
});
