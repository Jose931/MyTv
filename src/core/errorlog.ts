// Registro de errores por dispositivo (data-model: ErrorLogEntry). Máximo 50, saneado.
import { getJson, remove, setJson } from './storage';

export type ErrorType =
  | 'no_connection'
  | 'server_timeout'
  | 'server_unreachable'
  | 'bad_credentials'
  | 'account_expired'
  | 'account_rejected'
  | 'not_playable'
  | 'connection_limit'
  | 'playback_lost'
  | 'account_service';

export interface ErrorLogEntry {
  at: number;
  type: ErrorType;
  username: string | null;
  content: string | null;
  message: string;
}

export interface NewErrorEntry {
  type: ErrorType;
  username?: string | null;
  content?: string | null;
  message: string;
}

const KEY = 'errorlog';
export const MAX_ENTRIES = 50;

/** Sustituye la contraseña por *** y elimina cualquier URL. */
export function sanitize(text: string, password?: string | null): string {
  let out = text;
  if (password) out = out.split(password).join('***');
  out = out.replace(/https?:\/\/\S+/gi, '');
  return out.replace(/\s{2,}/g, ' ').trim();
}

/** Guarda un error (de más reciente a más antiguo, máximo 50). */
export function addError(entry: NewErrorEntry, password?: string | null): void {
  const list = getJson<ErrorLogEntry[]>(KEY, []);
  const clean: ErrorLogEntry = {
    at: Date.now(),
    type: entry.type,
    username: entry.username ? entry.username : null,
    content: entry.content ? sanitize(entry.content, password) || null : null,
    message: sanitize(entry.message, password),
  };
  // Guardado de más antigua a más reciente; al pasar de 50 se elimina la más antigua.
  list.push(clean);
  while (list.length > MAX_ENTRIES) list.shift();
  setJson(KEY, list);
}

/** De la más reciente a la más antigua. */
export function listErrors(): ErrorLogEntry[] {
  const list = getJson<ErrorLogEntry[]>(KEY, []);
  return list.slice().reverse();
}

export function clearErrors(): void {
  remove(KEY);
}
