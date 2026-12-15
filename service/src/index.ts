// Servicio de cuentas de MyTv: reparto de peticiones, CORS y errores
// (specs/004-mytv-profiles/contracts/servicio-cuentas.md).
import { ApiError, json, MAX_BODY_BYTES } from './common';
import type { Env } from './common';

export interface Route {
  method: string;
  path: RegExp;
  /** `params` son los grupos de `path`. */
  run(request: Request, env: Env, params: string[]): Promise<Response>;
}

const ROUTES: Route[] = [];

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
