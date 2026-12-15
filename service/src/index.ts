// Servicio de cuentas de MyTv: reparto de peticiones, CORS y errores
// (specs/004-mytv-profiles/contracts/servicio-cuentas.md).
import { change, forgot, login, logout, resetPage, resetPassword, signup, verify } from './auth';
import { ApiError, json, MAX_BODY_BYTES } from './common';
import type { Env } from './common';
import { putIptv } from './iptv';
import { createProfile, deleteProfile, updateProfile } from './profiles';
import { sync } from './sync';

export interface Route {
  method: string;
  path: RegExp;
  /** `params` son los grupos de `path`. */
  run(request: Request, env: Env, params: string[]): Promise<Response>;
}

const ROUTES: Route[] = [
  { method: 'POST', path: /^\/v1\/signup$/, run: signup },
  { method: 'POST', path: /^\/v1\/login$/, run: login },
  { method: 'POST', path: /^\/v1\/logout$/, run: logout },
  { method: 'POST', path: /^\/v1\/password\/verify$/, run: verify },
  { method: 'POST', path: /^\/v1\/password\/change$/, run: change },
  { method: 'POST', path: /^\/v1\/password\/forgot$/, run: forgot },
  { method: 'GET', path: /^\/reset$/, run: resetPage },
  { method: 'POST', path: /^\/reset$/, run: resetPassword },
  { method: 'PUT', path: /^\/v1\/iptv$/, run: putIptv },
  { method: 'POST', path: /^\/v1\/profiles$/, run: createProfile },
  { method: 'PATCH', path: /^\/v1\/profiles\/([\w-]+)$/, run: updateProfile },
  { method: 'DELETE', path: /^\/v1\/profiles\/([\w-]+)$/, run: deleteProfile },
  { method: 'POST', path: /^\/v1\/sync$/, run: sync },
];

// "*" es seguro: no se usan cookies, y sin el código de sesión no se obtiene nada (research D-09).
const CORS: Record<string, string> = { 'Access-Control-Allow-Origin': '*' };
const PREFLIGHT: Record<string, string> = {
  ...CORS,
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
};

async function dispatch(request: Request, env: Env, routes: Route[]): Promise<Response> {
  const path = new URL(request.url).pathname;
  try {
    if (Number(request.headers.get('Content-Length')) > MAX_BODY_BYTES) throw new ApiError('INVALID', { field: 'body' });
    for (const route of routes) {
      const m = route.method === request.method ? route.path.exec(path) : null;
      if (m) return await route.run(request, env, m.slice(1));
    }
    return json({ error: 'NOT_FOUND' }, 404);
  } catch (e) {
    if (e instanceof ApiError) return json({ error: e.code, ...e.extra }, e.status);
    // Sin detalles en la respuesta. En el registro, solo el tipo de fallo: ni cuerpos ni cabeceras.
    console.error('Fallo inesperado en', request.method, path, e instanceof Error ? e.name : '');
    return json({ error: 'SERVER_ERROR' }, 500);
  }
}

/** `routes` solo se indica en las pruebas. */
export async function handle(request: Request, env: Env, routes: Route[] = ROUTES): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: PREFLIGHT });
  const response = await dispatch(request, env, routes);
  Object.keys(CORS).forEach((k) => response.headers.set(k, CORS[k]));
  return response;
}

export default {
  fetch: (request: Request, env: Env): Promise<Response> => handle(request, env),
};
