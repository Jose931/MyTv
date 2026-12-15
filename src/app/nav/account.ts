// Cuenta MAIN e IPTV durante el uso: IPTV caducada o rechazada, sesión cerrada desde otro sitio y cierre de sesión.
import { logout } from '../../core/account-api';
import { getCurrentProfile, getMain, setCurrentProfile, signOutLocal } from '../../core/account-store';
import { clearCatalog } from '../../core/catalog';
import { formatDate, t } from '../../core/i18n';
import { AppError } from '../../core/errors';
import { pendingChanges } from '../../core/lists';
import { getSession, saveSession, verifyIptv } from '../../core/session';
import type { Session } from '../../core/session';
import { syncNow, syncWithin } from '../../core/sync';
import { getPlatform } from '../../platform';
import { confirm, showDialog } from '../components/Dialog';
import { showError } from '../components/ErrorDialog';
import { clearDrafts, prefillIptv } from './drafts';
import { router } from './router';

type Login = { server: string; username: string; password: string };

let handling = false;

/**
 * El proveedor no admite la IPTV (al abrir, al reproducir o al actualizar el contenido). Primero se mira si la
 * cuenta tiene otros datos, puestos desde otro dispositivo: si valen, se usan sin preguntar. Si no, se explica
 * el motivo y se pasa a su pantalla de acceso, con el servidor y el usuario escritos. La cuenta MAIN sigue
 * abierta y la IPTV, enlazada: si se renueva, vuelve a funcionar sola (FR-015).
 */
export function handleAccountInvalid(reason: 'expired' | 'rejected', expiresAt?: number | null): void {
  void recoverIptv(reason, { fecha: expiresAt ? formatDate(expiresAt) : '' });
}

const sameIptv = (a: Login, b: Login): boolean => a.server === b.server && a.username === b.username && a.password === b.password;

async function recoverIptv(reason: 'expired' | 'rejected', params: Record<string, string | number>): Promise<void> {
  const before = getMain();
  if (handling || !before) return;
  handling = true;
  const refused: Login | null = getSession() || before.iptv;
  /** Mientras se esperaba se cerró la sesión de MAIN o se conectó otra IPTV: no hay nada que tratar. */
  const outdated = () => {
    const main = getMain();
    const session = getSession();
    return !main || main.token !== before.token || (!!session && !!refused && !sameIptv(session, refused));
  };

  await syncWithin(5000);
  if (outdated()) {
    handling = false;
    return;
  }
  const main = getMain();
  const latest = main && main.iptv;
  let problem: AppError = new AppError(reason === 'expired' ? 'account_expired' : 'account_rejected', params);
  let canRetry = false;
  if (latest && !(refused && sameIptv(latest, refused))) {
    try {
      const session = await verifyIptv(getPlatform(), latest.server, latest.username, latest.password);
      handling = false;
      if (!outdated()) switchIptv(session);
      return;
    } catch (e) {
      if (outdated()) {
        handling = false;
        return;
      }
      problem = e instanceof AppError ? e : new AppError('server_unreachable');
      // Eran datos guardados, no algo recién escrito.
      if (problem.type === 'bad_credentials') problem = new AppError('account_rejected');
      canRetry = problem.type !== 'account_rejected' && problem.type !== 'account_expired';
    }
  }
  showError({
    type: problem.type,
    params: problem.params,
    onRetry: canRetry
      ? () => {
          handling = false;
          void recoverIptv(reason, params);
        }
      : undefined,
    onAccept: () => {
      handling = false;
      const now = getMain();
      if (!now) return; // mientras tanto se cerró la sesión de MAIN
      prefillIptv(now.iptv || getSession());
      router.resetTo('IptvLogin');
    },
  });
}

/** Pasa a usar la IPTV nueva de la cuenta a media sesión y recarga el contenido. */
function switchIptv(session: Session): void {
  const before = getSession();
  saveSession(session);
  if (!before || before.accountId !== session.accountId) {
    void clearCatalog(); // el de memoria se vacía al momento
    void syncNow(); // trae las listas de su biblioteca, si es otra
  }
  // Sin perfil elegido, el contenido se carga al elegirlo.
  if (getCurrentProfile()) router.resetTo('Loading');
}

/** Si el error es de cuenta rechazada (auth = 0 durante la sesión), lo trata y devuelve true. */
export function handleIfAccountError(e: unknown): boolean {
  if (!(e instanceof AppError)) return false;
  if (e.type === 'account_rejected') void recoverIptv('rejected', {});
  else if (e.type === 'account_expired') void recoverIptv('expired', e.params);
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

/**
 * Cerrar sesión a mano, con confirmación. Solo afecta a este dispositivo (FR-010). Si quedan cambios sin enviar,
 * antes se intenta (5 s como mucho); la promesa termina al mostrar la pregunta.
 */
export async function signOut(): Promise<void> {
  const entry = router.current();
  if (pendingChanges().length > 0) {
    await syncWithin(5000);
    if (!getMain() || router.current() !== entry) return; // mientras tanto se salió de la pantalla o de la cuenta
  }
  const message = pendingChanges().length > 0 ? 'settings.logoutPending' : 'settings.logoutConfirm';
  confirm(t(message), t('settings.logout'), () => {
    const main = getMain();
    // Sin esperar: sin conexión también se cierra aquí.
    if (main) logout(main.token).catch(() => undefined);
    void signOutLocal();
    clearDrafts();
    router.resetTo('MainLogin');
  });
}
