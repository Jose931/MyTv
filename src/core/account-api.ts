// Peticiones al servicio de cuentas (specs/004-mytv-profiles/contracts/servicio-cuentas.md).
// XMLHttpRequest en las dos plataformas: Chromium 53 no tiene AbortController (research D-09).
import { ACCOUNT_ERROR_CODES } from './account-types';
import type { AccountErrorCode, ProfileChange, SyncRequest, SyncResponse } from './account-types';

const TIMEOUT_MS = 15000;

/** OFFLINE: no hay respuesta útil del servicio (sin red, tiempo agotado, 5xx…). */
export class AccountError extends Error {
  code: AccountErrorCode | 'OFFLINE';
  field?: string;
  retryAfterSec?: number;
  constructor(code: AccountErrorCode | 'OFFLINE', extra?: { field?: string; retryAfterSec?: number }) {
    super(code);
    this.code = code;
    if (extra && extra.field !== undefined) this.field = extra.field;
    if (extra && extra.retryAfterSec !== undefined) this.retryAfterSec = extra.retryAfterSec;
    Object.setPrototypeOf(this, AccountError.prototype);
  }
}

function parse(text: string): any {
  try {
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
}

/** Único camino hacia el servicio. Rechaza siempre con AccountError. */
export function accountRequest<T = void>(method: string, path: string, opts: { body?: object; token?: string } = {}): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const offline = () => reject(new AccountError('OFFLINE'));
    const xhr = new XMLHttpRequest();
    xhr.onerror = offline;
    xhr.ontimeout = offline;
    xhr.onabort = offline;
    xhr.onload = () => {
      if (xhr.status === 204) {
        resolve(undefined as unknown as T);
        return;
      }
      const data = parse(xhr.responseText);
      if (xhr.status >= 200 && xhr.status < 300 && data) {
        resolve(data as T);
        return;
      }
      const known = data ? ACCOUNT_ERROR_CODES.filter((c) => c === data.error)[0] : undefined;
      if (known) reject(new AccountError(known, data));
      else offline();
    };
    try {
      xhr.open(method, __ACCOUNT_URL__ + path);
      xhr.timeout = TIMEOUT_MS;
      if (opts.token) xhr.setRequestHeader('Authorization', 'Bearer ' + opts.token);
      if (opts.body) xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.send(opts.body ? JSON.stringify(opts.body) : null);
    } catch (e) {
      offline();
    }
  });
}

// ---------- operaciones ----------

export function signup(email: string, password: string): Promise<{ token: string }> {
  return accountRequest('POST', '/v1/signup', { body: { email, password } });
}

export function login(email: string, password: string): Promise<{ token: string }> {
  return accountRequest('POST', '/v1/login', { body: { email, password } });
}

export function logout(token: string): Promise<void> {
  return accountRequest('POST', '/v1/logout', { token });
}

export function verifyPassword(token: string, password: string): Promise<void> {
  return accountRequest('POST', '/v1/password/verify', { token, body: { password } });
}

/** Cierra la sesión de los demás dispositivos. */
export function changePassword(token: string, current: string, next: string): Promise<void> {
  return accountRequest('POST', '/v1/password/change', { token, body: { current, next } });
}

/** Envía el correo para poner otra contraseña, en el idioma indicado. */
export function forgotPassword(email: string, lang: string): Promise<void> {
  return accountRequest('POST', '/v1/password/forgot', { body: { email, lang } });
}

/** `sameProvider` es la respuesta a ASK_PROVIDER, que llega si cambia el servidor o el usuario (D-14). */
export function putIptv(token: string, data: { server: string; username: string; password: string; sameProvider?: boolean }): Promise<void> {
  return accountRequest('PUT', '/v1/iptv', { token, body: data });
}

export function createProfile(token: string, profile: { name: string; avatar: string | null }): Promise<{ id: string }> {
  return accountRequest('POST', '/v1/profiles', { token, body: profile });
}

export function updateProfile(token: string, id: string, change: ProfileChange): Promise<void> {
  return accountRequest('PATCH', '/v1/profiles/' + id, { token, body: change });
}

export function deleteProfile(token: string, id: string): Promise<void> {
  return accountRequest('DELETE', '/v1/profiles/' + id, { token });
}

export function sync(token: string, request: SyncRequest): Promise<SyncResponse> {
  return accountRequest('POST', '/v1/sync', { token, body: request });
}
