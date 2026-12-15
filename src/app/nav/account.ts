// Cuenta MAIN e IPTV durante el uso: IPTV caducada o rechazada, sesión cerrada desde otro sitio y cierre de sesión.
import { logout } from '../../core/account-api';
import { getCurrentProfile, getMain, setCurrentProfile, signOutLocal } from '../../core/account-store';
import { formatDate, t } from '../../core/i18n';
import { AppError } from '../../core/errors';
import { getSession } from '../../core/session';
import { confirm, showDialog } from '../components/Dialog';
import { showError } from '../components/ErrorDialog';
import { clearDrafts, prefillIptv } from './drafts';
import { router } from './router';

let handling = false;

/**
 * El proveedor no admite la IPTV: se explica y se pasa a su pantalla de acceso, con el servidor y el usuario
 * escritos. La cuenta MAIN sigue abierta y la IPTV, enlazada: si se renueva, vuelve a funcionar sola (FR-015).
 */
export function handleAccountInvalid(reason: 'expired' | 'rejected', expiresAt?: number | null): void {
  showInvalid(reason, { fecha: expiresAt ? formatDate(expiresAt) : '' });
}

function showInvalid(reason: 'expired' | 'rejected', params?: Record<string, string | number>): void {
  if (handling) return;
  handling = true;
  showError({
    type: reason === 'expired' ? 'account_expired' : 'account_rejected',
    params: reason === 'expired' ? params : undefined,
    onAccept: () => {
      handling = false;
      const main = getMain();
      if (!main) return; // mientras tanto se cerró la sesión de MAIN
      prefillIptv(getSession() || main.iptv);
      router.resetTo('IptvLogin');
    },
  });
}

/** Si el error es de cuenta rechazada (auth = 0 durante la sesión), lo trata y devuelve true. */
export function handleIfAccountError(e: unknown): boolean {
  if (!(e instanceof AppError)) return false;
  if (e.type === 'account_rejected') showInvalid('rejected');
  else if (e.type === 'account_expired') showInvalid('expired', e.params);
  else return false;
  return true;
}

/** La contraseña de MAIN se cambió o recuperó desde otro sitio: se explica y se vuelve al acceso (FR-008). */
export function handleRevoked(): void {
  void signOutLocal();
  clearDrafts();
  router.resetTo('MainLogin');
  showDialog({ message: t('main.revoked'), buttons: [{ label: t('common.accept') }] });
}

let waitingPlayer = false;

/**
 * Se llama tras cada sincronización: si el perfil en uso se ha eliminado desde otro dispositivo, se avisa y se
 * vuelve a elegir. Durante una reproducción se espera a salir de ella.
 */
export function checkProfile(): void {
  const main = getMain();
  const id = getCurrentProfile();
  if (!main || !id || main.profiles.some((p) => p.id === id)) return;
  const inPlayer = () => {
    const entry = router.current();
    return entry !== null && entry.name === 'Player';
  };
  if (inPlayer()) {
    if (waitingPlayer) return;
    waitingPlayer = true;
    const off = router.subscribe(() => {
      if (inPlayer()) return;
      off();
      waitingPlayer = false;
      checkProfile();
    });
    return;
  }
  setCurrentProfile(null);
  router.resetTo('Profiles');
  showDialog({ message: t('profiles.gone'), buttons: [{ label: t('common.accept') }] });
}

/** Cerrar sesión a mano, con confirmación. Solo afecta a este dispositivo (FR-010). */
export function signOut(): void {
  confirm(t('settings.logoutConfirm'), t('settings.logout'), () => {
    const main = getMain();
    // Sin esperar: sin conexión también se cierra aquí.
    if (main) logout(main.token).catch(() => undefined);
    void signOutLocal();
    clearDrafts();
    router.resetTo('MainLogin');
  });
}
