// Cuenta caducada o rechazada durante el uso: mensaje, sesión cerrada (se conservan los datos) y vuelta al acceso.
import { formatDate } from '../../core/i18n';
import { invalidateSession } from '../../core/session';
import { AppError } from '../../core/errors';
import { showError } from '../components/ErrorDialog';
import { router } from './router';

let handling = false;

export function handleAccountInvalid(reason: 'expired' | 'rejected', expiresAt?: number | null): void {
  if (handling) return;
  handling = true;
  const done = () => {
    handling = false;
    invalidateSession(reason);
    router.resetTo('Login');
  };
  if (reason === 'expired') {
    showError({
      type: 'account_expired',
      params: { fecha: expiresAt ? formatDate(expiresAt) : '' },
      onAccept: done,
    });
  } else {
    showError({ type: 'account_rejected', onAccept: done });
  }
}

/** Si el error es de cuenta rechazada (auth = 0 durante la sesión), lo trata y devuelve true. */
export function handleIfAccountError(e: unknown): boolean {
  if (e instanceof AppError && e.type === 'account_rejected') {
    handleAccountInvalid('rejected');
    return true;
  }
  if (e instanceof AppError && e.type === 'account_expired') {
    handleAccountInvalid('expired');
    return true;
  }
  return false;
}
