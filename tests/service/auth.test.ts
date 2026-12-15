import { describe, expect, it, vi } from 'vitest';
import { TEXTS } from '../../service/src/reset-page';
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

const verify = (token: string, password: string) => call('POST', '/v1/password/verify', { password }, token);
const change = (token: string, current: string, next: string) => call('POST', '/v1/password/change', { current, next }, token);

describe('comprobar y cambiar la contraseña', () => {
  it('verify: correcta, incorrecta y sin sesión', async () => {
    const { token } = (await signup()).body;
    expect((await verify(token, 'clave-buena')).status).toBe(204);
    const r = await verify(token, 'clave-mala');
    expect([r.status, r.body]).toEqual([403, { error: 'WRONG_PASSWORD' }]);
    expect((await verify('0'.repeat(64), 'clave-buena')).body.error).toBe('SESSION_REVOKED');
  });

  it('verify y change cuentan para el mismo bloqueo que la entrada', async () => {
    const { token } = (await signup()).body;
    expect(await codes(2, wrong)).not.toContain('LOCKED');
    expect(await codes(2, () => verify(token, 'clave-mala'))).toEqual(['WRONG_PASSWORD', 'WRONG_PASSWORD']);
    expect((await change(token, 'clave-mala', 'clave-nueva')).body.error).toBe('LOCKED');
    expect((await verify(token, 'clave-buena')).body.error).toBe('LOCKED');
    expect((await change(token, 'clave-buena', 'clave-nueva')).body.error).toBe('LOCKED');
    expect((await login()).body.error).toBe('LOCKED');
    expect((await sync(token)).status).toBe(200); // la sesión abierta sigue igual
  });

  it('S-06: la sesión que cambia la contraseña sigue; la otra se cierra', async () => {
    const pc = (await signup()).body.token;
    const tv = (await login()).body.token;
    await signup({ email: 'luis@casa.test' });
    const luis = (await login({ email: 'luis@casa.test' })).body.token;
    expect((await change(pc, 'clave-buena', 'clave-nueva')).status).toBe(204);
    expect((await sync(pc)).status).toBe(200);
    const r = await sync(tv);
    expect([r.status, r.body]).toEqual([401, { error: 'SESSION_REVOKED' }]);
    expect((await sync(luis)).status).toBe(200); // otra cuenta no se entera
    expect((await login()).body.error).toBe('WRONG_PASSWORD');
    expect((await login({ password: 'clave-nueva' })).status).toBe(200);
  });

  it('contraseña nueva corta → INVALID, sin contar como intento ni cambiar nada', async () => {
    const { token } = (await signup()).body;
    for (let i = 0; i < 6; i++) expect((await change(token, 'clave-mala', '1234567')).body).toEqual({ error: 'INVALID', field: 'next' });
    expect((await login()).status).toBe(200);
  });

  it('dos cambios a la vez: uno vale y el otro se queda sin sesión', async () => {
    const a = (await signup()).body.token;
    const b = (await login()).body.token;
    const r = await Promise.all([change(a, 'clave-buena', 'clave-nueva-a'), change(b, 'clave-buena', 'clave-nueva-b')]);
    expect(r.filter((x) => x.status === 204)).toHaveLength(1);
    const winner = r[0].status === 204 ? a : b;
    expect((await sync(winner)).status).toBe(200);
    expect((await sync(winner === a ? b : a)).body.error).toBe('SESSION_REVOKED');
  });
});

describe('recuperar la contraseña', () => {
  const HOUR = 60 * 60000;
  const MINUTE = 60000;

  /** Sustituye a Brevo y guarda lo que se le envía. */
  function mailbox(status = 201) {
    env.BREVO_API_KEY = 'clave-de-brevo';
    env.MAIL_FROM = 'responsable@casa.test';
    const box = { status, sent: [] as Array<{ url: string; headers: Headers; body: any }> };
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      box.sent.push({ url: String(input), headers: new Headers(init!.headers), body: JSON.parse(String(init!.body)) });
      return new Response('{}', { status: box.status });
    });
    return box;
  }
  type Box = ReturnType<typeof mailbox>;
  const forgot = (over = {}) => call('POST', '/v1/password/forgot', { email: ANA.email, lang: 'es', ...over });
  /** Ruta del enlace del último correo. */
  const link = (box: Box): string => {
    const m = /https:\/\/servicio\.test(\/reset\?token=[0-9a-f]{64}&lang=(?:es|en))/.exec(box.sent[box.sent.length - 1].body.textContent);
    if (!m) throw new Error('El correo no trae el enlace');
    return m[1];
  };
  const open = (path: string) => call('GET', path);
  const save = (path: string, password: string, repeat = password) => {
    const q = new URL('https://servicio.test' + path).searchParams;
    const form = new URLSearchParams({ token: q.get('token') || '', lang: q.get('lang') || '', password, repeat });
    return call('POST', '/reset', form.toString());
  };

  it('sin cuenta → NO_ACCOUNT, sin enviar nada', async () => {
    const box = mailbox();
    const r = await forgot();
    expect([r.status, r.body]).toEqual([404, { error: 'NO_ACCOUNT' }]);
    expect(box.sent).toHaveLength(0);
  });

  it('envía el correo con Brevo, en el idioma pedido', async () => {
    const box = mailbox();
    await signup();
    expect((await forgot({ email: ' ANA@casa.test ', lang: 'en' })).status).toBe(204);
    const { url, headers, body } = box.sent[0];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(headers.get('api-key')).toBe('clave-de-brevo');
    expect(body.sender).toEqual({ name: 'MyTv', email: 'responsable@casa.test' });
    expect(body.to).toEqual([{ email: 'ana@casa.test' }]);
    expect(body.subject).toBe(TEXTS.en.subject);
    for (const text of [TEXTS.en.body, TEXTS.en.validity, TEXTS.en.ignore]) expect(body.textContent).toContain(text);
    expect(body.htmlContent).toContain(link(box).replace('&', '&amp;'));
    expect(link(box)).toContain('lang=en');
  });

  it('S-07: el enlace vale una vez; se conservan la IPTV, los perfiles y las listas', async () => {
    const box = mailbox();
    const pc = (await signup()).body.token;
    const tv = (await login()).body.token;
    await call('PUT', '/v1/iptv', { server: 'http://proveedor.test', username: 'u', password: 'p' }, pc);
    const profile = (await call('POST', '/v1/profiles', { name: 'Ana' }, pc)).body.id;
    const { library } = (await sync(pc)).body;
    await call('POST', '/v1/sync', { library, since: 0, changes: [{ profile, list: 'fav', key: 'movie:1', data: {}, changedAt: 1000 }] }, pc);
    const before = (await sync(pc)).body;

    await forgot();
    const path = link(box);
    const ok = await save(path, 'clave-nueva');
    expect(ok.status).toBe(200);
    expect(ok.body).toContain(TEXTS.es.done);
    for (const token of [pc, tv]) expect((await sync(token)).body.error).toBe('SESSION_REVOKED'); // cierra todas
    expect((await login()).body.error).toBe('WRONG_PASSWORD');
    const token = (await login({ password: 'clave-nueva' })).body.token;
    const after = (await sync(token)).body;
    expect([after.iptv, after.profiles, after.entries]).toEqual([before.iptv, before.profiles, before.entries]);
    expect(after.entries).toHaveLength(1);

    expect((await save(path, 'clave-tercera')).body).toContain(TEXTS.es.badLink);
    expect((await open(path)).body).toContain(TEXTS.es.badLink);
    expect((await login({ password: 'clave-nueva' })).status).toBe(200);
    expect((await sync(token)).status).toBe(200); // un enlace gastado no cierra nada
  });

  it('S-07: el enlace caduca a la hora', async () => {
    const box = mailbox();
    await signup();
    await forgot();
    advance(HOUR - MINUTE);
    expect((await open(link(box))).body).toContain('<form');
    advance(MINUTE + 1000);
    expect((await open(link(box))).body).toContain(TEXTS.es.badLink);
    expect((await save(link(box), 'clave-nueva')).body).toContain(TEXTS.es.badLink);
    expect((await login()).status).toBe(200);
  });

  it('pone los fallos a 0 y levanta el bloqueo', async () => {
    const box = mailbox();
    await signup();
    await codes(5, wrong);
    expect((await login()).body.error).toBe('LOCKED');
    await forgot();
    await save(link(box), 'clave-nueva');
    expect((await login({ password: 'clave-nueva' })).status).toBe(200);
    expect(await codes(4, wrong)).not.toContain('LOCKED');
  });

  it('dos peticiones en menos de 1 minuto envían un solo correo', async () => {
    const box = mailbox();
    await signup();
    expect((await Promise.all([forgot(), forgot()])).map((r) => r.status)).toEqual([204, 204]);
    expect((await forgot()).status).toBe(204);
    expect(box.sent).toHaveLength(1);
    expect((await open(link(box))).body).toContain('<form'); // el que llegó sigue valiendo
    advance(MINUTE + 1000);
    await forgot();
    expect(box.sent).toHaveLength(2);
  });

  it('un enlace nuevo anula el anterior', async () => {
    const box = mailbox();
    await signup();
    await forgot();
    const old = link(box);
    advance(MINUTE + 1000);
    await forgot();
    expect((await open(old)).body).toContain(TEXTS.es.badLink);
    expect((await save(old, 'clave-vieja')).body).toContain(TEXTS.es.badLink);
    expect((await save(link(box), 'clave-nueva')).body).toContain(TEXTS.es.done);
  });

  it('cambiar la contraseña en la app anula el enlace pendiente', async () => {
    const box = mailbox();
    const { token } = (await signup()).body;
    await forgot();
    await change(token, 'clave-buena', 'clave-nueva');
    expect((await open(link(box))).body).toContain(TEXTS.es.badLink);
  });

  it('abrir el enlace no lo gasta, y en la base solo está su huella', async () => {
    const box = mailbox();
    await signup();
    await forgot();
    for (let i = 0; i < 3; i++) expect((await open(link(box))).body).toContain('<form');
    const token = /token=([0-9a-f]+)/.exec(link(box))![1];
    expect(JSON.stringify((await env.DB.prepare('SELECT * FROM accounts').all()).results)).not.toContain(token);
    expect((await save(link(box), 'clave-nueva')).body).toContain(TEXTS.es.done);
  });

  it('contraseña corta o distinta: aviso, y el enlace sigue valiendo', async () => {
    const box = mailbox();
    await signup();
    await forgot();
    const short = await save(link(box), '1234567');
    expect(short.body).toContain(TEXTS.es.shortPassword);
    expect(short.body).toContain('<form');
    const other = await save(link(box), 'clave-nueva', 'clave-nuev4');
    expect(other.body).toContain(TEXTS.es.mismatch);
    expect(other.body).not.toContain('clave-nuev'); // lo escrito no vuelve en la página
    expect((await login()).status).toBe(200);
    expect((await save(link(box), 'clave-nueva')).body).toContain(TEXTS.es.done);
  });

  it('si el correo falla → MAIL_FAILED, se puede repetir al momento y el enlace anterior sigue valiendo', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const box = mailbox();
    await signup();
    await forgot();
    const first = link(box);
    advance(MINUTE + 1000);
    box.status = 401;
    const r = await forgot();
    expect([r.status, r.body]).toEqual([502, { error: 'MAIL_FAILED' }]);
    expect((await open(first)).body).toContain('<form');
    box.status = 201;
    expect((await forgot()).status).toBe(204);
    expect(box.sent).toHaveLength(3);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/token=|ana@|clave-de-brevo/);
  });

  it('sin clave de Brevo: publicado → MAIL_FAILED sin escribir el enlace; en local lo escribe en la consola', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    await signup();
    expect((await forgot()).body).toEqual({ error: 'MAIL_FAILED' });
    expect(JSON.stringify([log.mock.calls, error.mock.calls])).not.toContain('token=');
    const r = await call('POST', 'http://localhost:8790/v1/password/forgot', { email: ANA.email, lang: 'es' });
    expect(r.status).toBe(204);
    expect(JSON.stringify(log.mock.calls)).toMatch(/http:\/\/localhost:8790\/reset\?token=[0-9a-f]{64}&lang=es/);
  });

  it('la página: idioma, sin recursos de otros sitios y sin repetir lo que llega en la dirección', async () => {
    const box = mailbox();
    await signup();
    await forgot();
    const es = await open(link(box));
    expect(es.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
    expect(es.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(es.headers.get('Cache-Control')).toBe('no-store');
    expect(es.body).toContain('name="viewport"');
    expect(es.body).not.toMatch(/https?:\/\//);
    expect(es.body).toContain('<html lang="es">');
    expect((await open(link(box).replace('lang=es', 'lang=en'))).body).toContain(TEXTS.en.title);
    const evil = encodeURIComponent('"><script>alert(1)</script>');
    for (const path of ['/reset', `/reset?token=${evil}&lang=${evil}`, link(box).replace('lang=es', 'lang=' + evil)]) {
      expect((await open(path)).body, path).not.toContain('<script');
    }
    expect((await open('/reset')).body).toContain(TEXTS.es.badLink);
  });

  it('los textos del correo y de la página están en los dos idiomas', () => {
    expect(Object.keys(TEXTS.en).sort()).toEqual(Object.keys(TEXTS.es).sort());
    for (const dict of [TEXTS.es, TEXTS.en]) for (const [k, v] of Object.entries(dict)) expect(v.trim().length, k).toBeGreaterThan(0);
  });
});
