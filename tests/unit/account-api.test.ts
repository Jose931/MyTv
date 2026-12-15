import { beforeEach, describe, expect, it } from 'vitest';
import { AccountError, accountRequest } from '../../src/core/account-api';

let last: any;
let reply: (xhr: any) => void;

class FakeXhr {
  headers: Record<string, string> = {};
  status = 0;
  responseText = '';
  timeout = 0;
  method = '';
  url = '';
  body: unknown;
  onload = () => {};
  onerror = () => {};
  ontimeout = () => {};
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(k: string, v: string) {
    this.headers[k] = v;
  }
  send(body: unknown) {
    this.body = body;
    last = this;
    reply(this);
  }
}

const respond = (status: number, text: string) => (x: any) => {
  x.status = status;
  x.responseText = text;
  x.onload();
};
const failure = (): Promise<AccountError> => accountRequest('POST', '/v1/login', { body: { password: 'secreta' } }).then(
  () => { throw new Error('debía fallar'); },
  (e) => e,
);

describe('accountRequest', () => {
  beforeEach(() => {
    (globalThis as any).XMLHttpRequest = FakeXhr;
  });

  it('envía la sesión y el cuerpo, con tiempo máximo', async () => {
    reply = respond(200, '{"token":"t"}');
    expect(await accountRequest('POST', '/v1/x', { body: { a: 1 }, token: 'abc' })).toEqual({ token: 't' });
    expect(last.url).toBe('http://localhost:8790/v1/x');
    expect(last.headers).toEqual({ Authorization: 'Bearer abc', 'Content-Type': 'application/json' });
    expect(last.body).toBe('{"a":1}');
    expect(last.timeout).toBeGreaterThan(0);
  });

  it('204 → sin contenido; sin sesión ni cuerpo no añade cabeceras', async () => {
    reply = respond(204, '');
    expect(await accountRequest('GET', '/v1/x')).toBeUndefined();
    expect(last.headers).toEqual({});
  });

  it('los códigos del contrato llegan con sus campos', async () => {
    reply = respond(429, '{"error":"LOCKED","retryAfterSec":900}');
    expect(await failure()).toMatchObject({ code: 'LOCKED', retryAfterSec: 900 });
    reply = respond(400, '{"error":"INVALID","field":"password"}');
    expect(await failure()).toMatchObject({ code: 'INVALID', field: 'password' });
  });

  it('todo lo demás es OFFLINE, sin contraseñas en el mensaje', async () => {
    const replies: Array<(x: any) => void> = [
      (x) => x.onerror(),
      (x) => x.ontimeout(),
      respond(500, '{"error":"SERVER_ERROR"}'),
      respond(404, '{"error":"NOT_FOUND"}'),
      respond(503, '<html>bloqueado</html>'),
      respond(200, '<html>portal del wifi</html>'),
      () => { throw new Error('secreta'); },
    ];
    for (const r of replies) {
      reply = r;
      const e = await failure();
      expect(e).toBeInstanceOf(AccountError);
      expect(e.code).toBe('OFFLINE');
      expect(e.message).not.toContain('secreta');
    }
  });
});
