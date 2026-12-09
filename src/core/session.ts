// Cuentas y sesión (data-model: Account). La contraseña vive solo en la sesión activa.
import { AppError } from './errors';
import { formatDate } from './i18n';
import { normalizeServer, ValidationError } from './server-url';
import { getJson, remove, setJson } from './storage';
import { getAccountInfo } from './xtream';
import type { AccountInfo } from './types';
import type { Platform } from '../platform/types';

export interface Session {
  accountId: string;
  server: string;
  username: string;
  /** Solo aquí; se borra al cerrar sesión (FR-008). */
  password: string;
  expiresAt: number | null;
  status: 'active' | 'expired' | 'rejected';
  maxConnections: number;
  liveFormat: 'm3u8' | 'ts';
}

export interface AccountRecord {
  id: string;
  server: string;
  username: string;
  lastLoginAt: number;
}

const SESSION_KEY = 'session';
const ACCOUNTS_KEY = 'accounts';
const DAY = 86400000;

export function makeAccountId(normalizedServer: string, username: string): string {
  return encodeURIComponent(normalizedServer + '|' + username);
}

export function getSession(): Session | null {
  const s = getJson<Session | null>(SESSION_KEY, null);
  return s && s.accountId && s.password !== undefined ? s : null;
}

function saveAccount(rec: AccountRecord): void {
  const list = getJson<AccountRecord[]>(ACCOUNTS_KEY, []).filter((a) => a.id !== rec.id);
  list.push(rec);
  setJson(ACCOUNTS_KEY, list);
}

export function listAccounts(): AccountRecord[] {
  return getJson<AccountRecord[]>(ACCOUNTS_KEY, []);
}

/** Valida, comprueba la cuenta y, si está activa, guarda la sesión. Lanza ValidationError o AppError. */
export async function login(platform: Platform, serverInput: string, usernameInput: string, passwordInput: string): Promise<Session> {
  const username = (usernameInput || '').trim();
  const password = (passwordInput || '').trim();
  const server = normalizeServer(serverInput);
  if (!username || !password) throw new ValidationError('credentials');

  const info = await getAccountInfo(platform, server, username, password);
  if (info.status === 'bad_credentials') throw new AppError('bad_credentials');
  if (info.status === 'expired') {
    throw new AppError('account_expired', { fecha: info.expiresAt ? formatDate(info.expiresAt) : '' });
  }
  if (info.status === 'rejected') throw new AppError('account_rejected');

  const accountId = makeAccountId(server, username);
  const session: Session = {
    accountId, server, username, password,
    expiresAt: info.expiresAt, status: 'active',
    maxConnections: info.maxConnections, liveFormat: info.liveFormat,
  };
  setJson(SESSION_KEY, session);
  saveAccount({ id: accountId, server, username, lastLoginAt: Date.now() });
  return session;
}

/** Estado actual de la cuenta. Si la caducidad local ya pasó, devuelve expired sin consultar. */
export async function checkAccount(platform: Platform): Promise<AccountInfo> {
  const s = getSession();
  if (!s) throw new AppError('account_rejected');
  if (s.expiresAt !== null && s.expiresAt <= Date.now()) {
    return { status: 'expired', expiresAt: s.expiresAt, maxConnections: s.maxConnections, activeCons: 0, liveFormat: s.liveFormat };
  }
  const info = await getAccountInfo(platform, s.server, s.username, s.password);
  if (info.status === 'active') {
    setJson(SESSION_KEY, { ...s, expiresAt: info.expiresAt, maxConnections: info.maxConnections, liveFormat: info.liveFormat });
  }
  return info;
}

/** Aviso de caducidad (FR-006): caduca dentro de 7 días o menos, y aún no ha caducado. */
export function shouldWarnExpiry(expiresAt: number | null, now: number): boolean {
  if (expiresAt === null) return false;
  const left = expiresAt - now;
  return left > 0 && left <= 7 * DAY;
}

let warningDismissed = false;
/** El cierre del aviso vive solo en memoria: vuelve a salir en cada apertura. */
export function dismissExpiryWarning(): void {
  warningDismissed = true;
}
export function isExpiryWarningDismissed(): boolean {
  return warningDismissed;
}

/** Cerrar sesión: borra la contraseña (la sesión entera). Conserva cuentas, idioma, registro y datos por cuenta. */
export function logout(): void {
  remove(SESSION_KEY);
}

/** La cuenta caducó o fue rechazada: se cierra la sesión conservando los mismos datos. */
export function invalidateSession(_reason: 'expired' | 'rejected'): void {
  remove(SESSION_KEY);
}
