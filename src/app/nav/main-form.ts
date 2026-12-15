// Validación y avisos comunes de los formularios de la cuenta MAIN (contracts/pantallas.md §2).
import { AccountError } from '../../core/account-api';

/** Aviso junto a un campo. Se guarda la clave y no el texto, para que siga al idioma. */
export interface MainWarning {
  field: 'email' | 'password' | 'repeat';
  key: string;
  params?: Record<string, string | number>;
}

export const validEmail = (text: string): boolean => /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(text.trim());
export const validPassword = (text: string): boolean => text.length >= 8;

/** Aviso que corresponde a una respuesta del servicio, o null si es un fallo de conexión. */
export function mainWarning(e: unknown): MainWarning | null {
  if (!(e instanceof AccountError)) return null;
  switch (e.code) {
    case 'NO_ACCOUNT': return { field: 'email', key: 'main.noAccount' };
    case 'EMAIL_TAKEN': return { field: 'email', key: 'main.emailTaken' };
    case 'EMAIL_NOT_ALLOWED': return { field: 'email', key: 'main.emailNotAllowed' };
    case 'WRONG_PASSWORD': return { field: 'password', key: 'main.wrongPassword' };
    case 'LOCKED': return { field: 'password', key: 'main.locked', params: { n: Math.max(1, Math.ceil((e.retryAfterSec || 0) / 60)) } };
    case 'INVALID': return e.field === 'password' ? { field: 'password', key: 'main.shortPassword' } : { field: 'email', key: 'main.badEmail' };
    default: return null;
  }
}
