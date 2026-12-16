// Tipos y códigos de error compartidos por la app y el servicio de cuentas
// (specs/004-mytv-profiles/contracts/servicio-cuentas.md). No importa nada.

export const ACCOUNT_ERROR_CODES = [
  'SESSION_REVOKED', 'WRONG_PASSWORD', 'LOCKED', 'NO_ACCOUNT', 'EMAIL_TAKEN', 'EMAIL_NOT_ALLOWED', 'INVALID',
  'MAIL_FAILED', 'ASK_PROVIDER', 'NAME_TAKEN', 'MAX_PROFILES', 'LAST_PROFILE', 'PROFILE_GONE',
] as const;
export type AccountErrorCode = (typeof ACCOUNT_ERROR_CODES)[number];

export interface Profile {
  id: string;
  name: string;
  /** `data:image/jpeg;base64,…`, o null si se muestra la inicial. */
  avatar: string | null;
}

export const MAX_PROFILES = 5;

/** Nombre de perfil sin espacios alrededor, o null si no tiene de 1 a 20 caracteres (FR-019). */
export function profileName(text: unknown): string | null {
  const name = typeof text === 'string' ? text.trim() : '';
  const length = Array.from(name).length;
  return length >= 1 && length <= 20 ? name : null;
}

const AVATAR_HEAD = 'data:image/jpeg;base64,';
const MAX_AVATAR_LENGTH = 100 * 1024;

/** Imagen de avatar que se puede guardar: JPEG en base64 de 100 KB como máximo (research D-17). */
export function isAvatar(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > MAX_AVATAR_LENGTH || value.indexOf(AVATAR_HEAD) !== 0) return false;
  const content = value.slice(AVATAR_HEAD.length);
  return content.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(content);
}

/** Lo que se envía al crear o editar un perfil. Lo que falta no cambia; `avatar: null` quita la imagen. */
export interface ProfileChange {
  name?: string;
  avatar?: string | null;
}

/** IPTV enlazada a la cuenta, con la biblioteca de listas que le corresponde. */
export interface AccountIptv {
  server: string;
  username: string;
  password: string;
  library: string;
}

export type ListName = 'fav' | 'progress';

/** Un favorito o un contenido a medias. `data: null` significa que se quitó. */
export interface SyncChange {
  profile: string;
  list: ListName;
  key: string;
  data: object | null;
  changedAt: number;
}
export type SyncEntry = SyncChange;

export interface SyncRequest {
  library: string | null;
  since: number;
  changes: SyncChange[];
}

export interface SyncResponse {
  /** Hora del servicio. */
  now: number;
  rev: number;
  email: string;
  library: string | null;
  /** Solo si cambió después de `since`. Null: no hay ninguna enlazada. */
  iptv?: AccountIptv | null;
  /** Solo si cambiaron después de `since`. Siempre la lista completa. */
  profiles?: Profile[];
  entries: SyncEntry[];
}
