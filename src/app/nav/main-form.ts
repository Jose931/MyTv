// Validación y avisos comunes de los formularios de la cuenta MAIN (contracts/pantallas.md §2).
import { useState } from 'preact/hooks';
import { AccountError } from '../../core/account-api';
import { t } from '../../core/i18n';
import { showError } from '../components/ErrorDialog';
import { router } from './router';
import { spatial } from './spatial';

/** Aviso junto a un campo. Se guarda la clave y no el texto, para que siga al idioma. */
export interface MainWarning {
  field: 'email' | 'current' | 'password' | 'repeat';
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
    case 'MAIL_FAILED': return { field: 'email', key: 'main.mailFailed' };
    case 'WRONG_PASSWORD': return { field: 'password', key: 'main.wrongPassword' };
    case 'LOCKED': return { field: 'password', key: 'main.locked', params: { n: Math.max(1, Math.ceil((e.retryAfterSec || 0) / 60)) } };
    case 'INVALID': return e.field === 'password' ? { field: 'password', key: 'main.shortPassword' } : { field: 'email', key: 'main.badEmail' };
    default: return null;
  }
}

/** Avisos y envío de un formulario de la cuenta. El campo `x` es la zona `main-x`. */
export function useMainForm() {
  const [entry] = useState(() => router.current());
  const [warn, setWarn] = useState<MainWarning | null>(null);
  const [busy, setBusy] = useState(false);

  const fail = (w: MainWarning) => {
    setWarn(w);
    spatial.focusZone('main-' + w.field);
  };

  /**
   * Hace la petición y, si va bien, `done`. Si mientras tanto se ha salido de la pantalla, no hace nada más.
   * `passwordField`: campo de los avisos sobre la contraseña de la cuenta.
   */
  const send = async (request: () => Promise<void>, done: () => void, passwordField: MainWarning['field'] = 'password') => {
    setWarn(null);
    setBusy(true);
    let error: unknown = null;
    try {
      await request();
    } catch (e) {
      error = e;
    }
    if (router.current() !== entry) return; // SESSION_REVOKED también: ya se ha avisado y se ha ido a MainLogin
    setBusy(false);
    if (!error) return done();
    const w = mainWarning(error);
    if (w) fail(w.field === 'password' ? { ...w, field: passwordField } : w);
    else showError({ type: 'account_service', onRetry: () => void send(request, done, passwordField) });
  };

  const text = (field: MainWarning['field']) => (warn && warn.field === field ? t(warn.key, warn.params) : null);
  return { busy, fail, send, text };
}
