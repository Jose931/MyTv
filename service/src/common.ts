// Piezas comunes del servicio: entorno, errores y lectura de peticiones.
import type { AccountErrorCode } from '../../src/core/account-types';

/** Lo mínimo de D1 que se usa, sin añadir dependencias de tipos. */
export interface D1Result<T> {
  results: T[];
  meta: { changes: number };
}
export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<D1Result<T>>;
  run(): Promise<D1Result<unknown>>;
}
export interface D1Database {
  prepare(sql: string): D1Statement;
  /** Todo en una sola transacción. */
  batch<T = unknown>(statements: D1Statement[]): Promise<D1Result<T>[]>;
}

export interface Env {
  DB: D1Database;
  PEPPER: string;
  /** 32 bytes en base64. */
  DATA_KEY: string;
  /** Correos que pueden crear una cuenta, separados por comas. */
  ALLOWED_EMAILS?: string;
  MAIL_FROM?: string;
  BREVO_API_KEY?: string;
}

const STATUS: Record<AccountErrorCode, number> = {
  SESSION_REVOKED: 401,
  WRONG_PASSWORD: 403,
  LOCKED: 429,
  NO_ACCOUNT: 404,
  EMAIL_TAKEN: 409,
  EMAIL_NOT_ALLOWED: 403,
  INVALID: 400,
  MAIL_FAILED: 502,
  ASK_PROVIDER: 409,
  NAME_TAKEN: 409,
  MAX_PROFILES: 409,
  LAST_PROFILE: 409,
  PROFILE_GONE: 404,
};

/** Error previsto en el contrato. Nunca lleva contraseñas ni datos de la IPTV. */
export class ApiError extends Error {
  status: number;
  constructor(public code: AccountErrorCode, public extra: { field?: string; retryAfterSec?: number } = {}) {
    super(code);
    this.status = STATUS[code];
  }
}

export const MAX_BODY_BYTES = 1024 * 1024;

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}

export function noContent(): Response {
  return new Response(null, { status: 204 });
}

/** Cuerpo de la petición, con el límite de tamaño aplicado mientras se lee. */
export async function readText(request: Request): Promise<string> {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new ApiError('INVALID', { field: 'body' });
    }
    text += decoder.decode(value, { stream: true });
  }
}

/** Cuerpo JSON. Debe ser un objeto. */
export async function readJson(request: Request): Promise<Record<string, unknown>> {
  let data: unknown;
  try {
    data = JSON.parse(await readText(request));
  } catch (e) {
    if (e instanceof ApiError) throw e;
    data = null;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new ApiError('INVALID', { field: 'body' });
  return data as Record<string, unknown>;
}
