// Sesión de la IPTV en este dispositivo (spec 004, D-15). La cuenta MAIN está en account-store.ts.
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
  /** Se borra al cerrar sesión. También está en la cuenta MAIN. */
  password: string;
  expiresAt: number | null;
  status: 'active' | 'expired' | 'rejected';
  maxConnections: number;
  liveFormat: 'm3u8' | 'ts';
}

const SESSION_KEY = 'iptv';
const DAY = 86400000;

export function makeAccountId(normalizedServer: string, username: string): string {
  return encodeURIComponent(normalizedServer + '|' + username);
}

export function getSession(): Session | null {
  const s = getJson<Session | null>(SESSION_KEY, null);
  return s && s.accountId && s.password !== undefined ? s : null;
}

export function saveSession(session: Session): void {
  setJson(SESSION_KEY, session);
}

/**
 * Valida los datos y los comprueba con el proveedor, SIN guardar nada (FR-013: antes hay que guardarlos en
 * la cuenta MAIN). Lanza ValidationError o AppError.
 */
export async function verifyIptv(platform: Platform, serverInput: string, usernameInput: string, passwordInput: string): Promise<Session> {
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

  return {
    accountId: makeAccountId(server, username), server, username, password,
    expiresAt: info.expiresAt, status: 'active',
    maxConnections: info.maxConnections, liveFormat: info.liveFormat,
  };
}

/** Comprueba los datos y, si valen, guarda la sesión. */
export async function login(platform: Platform, serverInput: string, usernameInput: string, passwordInput: string): Promise<Session> {
  const session = await verifyIptv(platform, serverInput, usernameInput, passwordInput);
  saveSession(session);
  return session;
}

/** El proveedor ha cambiado la contraseña: mismo servidor y usuario, así que el catálogo sigue valiendo. */
export function updatePassword(password: string): void {
  const s = getSession();
  if (s) saveSession({ ...s, password });
}

/**
 * Estado actual de la IPTV. Pregunta SIEMPRE al proveedor, aunque la caducidad guardada ya haya pasado:
 * si la ha renovado, vuelve a funcionar sola (FR-015).
 */
export async function checkAccount(platform: Platform): Promise<AccountInfo> {
  const s = getSession();
  if (!s) throw new AppError('account_rejected');
  const info = await getAccountInfo(platform, s.server, s.username, s.password);
  // Si mientras tanto se cerró sesión o se cambió de IPTV, no se vuelven a guardar los datos de antes.
  const now = getSession();
  if (info.status === 'active' && now && now.accountId === s.accountId && now.password === s.password) {
    saveSession({ ...s, expiresAt: info.expiresAt, maxConnections: info.maxConnections, liveFormat: info.liveFormat });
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

/** Borra del dispositivo los datos de la IPTV. No toca la cuenta MAIN ni las listas. */
export function clearSession(): void {
  remove(SESSION_KEY);
}
