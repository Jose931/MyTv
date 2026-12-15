// Servicio completo con una base D1 local y vacía (research D-20). No toca la base real.
import { afterAll, beforeAll, beforeEach, vi } from 'vitest';
import { getPlatformProxy } from 'wrangler';
import schema from '../../service/schema.sql?raw';
import type { Env } from '../../service/src/common';
import { handle } from '../../service/src/index';
import type { Route } from '../../service/src/index';

export const env = {} as Env;

const TABLES = ['entries', 'profiles', 'libraries', 'sessions', 'accounts'];

/** Prepara la base para el fichero de pruebas y la vacía antes de cada una. */
export function useService(): void {
  let dispose: () => Promise<void>;
  beforeAll(async () => {
    const proxy = await getPlatformProxy<{ DB: any }>({ configPath: 'service/wrangler.jsonc', persist: false, remoteBindings: false });
    dispose = proxy.dispose;
    env.DB = proxy.env.DB;
    const sql = schema.replace(/--.*$/gm, '').split(';').map((s) => s.trim()).filter((s) => s !== '');
    await env.DB.batch(sql.map((s) => env.DB.prepare(s)));
  }, 60000);
  beforeEach(async () => {
    vi.restoreAllMocks(); // la hora vuelve a ser la real
    env.PEPPER = 'pepper-de-prueba';
    env.DATA_KEY = btoa('clave-de-prueba-de-32-bytes-ok!!');
    env.ALLOWED_EMAILS = 'ana@casa.test, Luis@Casa.test';
    env.MAIL_FROM = undefined;
    env.BREVO_API_KEY = undefined;
    await env.DB.batch(TABLES.map((t) => env.DB.prepare('DELETE FROM ' + t)));
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    await dispose();
  });
}

export interface Result {
  status: number;
  body: any;
  headers: Headers;
}

export async function call(method: string, path: string, body?: unknown, token?: string | null, routes?: Route[]): Promise<Result> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = 'Bearer ' + token;
  // `path` puede ser también una dirección completa, para probar el servicio en local.
  const request = new Request(new URL(path, 'https://servicio.test').href, {
    method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const response = await handle(request, env, routes);
  const text = await response.text();
  const isJson = (response.headers.get('Content-Type') || '').indexOf('json') >= 0;
  return { status: response.status, body: isJson ? JSON.parse(text) : text, headers: response.headers };
}

/** Adelanta la hora. Solo se simula Date.now: los temporizadores falsos bloquean la base local. */
export function advance(ms: number): void {
  const now = Date.now() + ms;
  vi.spyOn(Date, 'now').mockImplementation(() => now);
}
