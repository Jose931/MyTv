// Siguiente pantalla según la cuenta guardada (specs/004-mytv-profiles/data-model.md §4).
import { getMain, saveMain, signOutLocal } from '../../core/account-store';
import type { MainAccount } from '../../core/account-store';
import { clearCatalog, getCatalog } from '../../core/catalog';
import { clearSession, getSession, makeAccountId, updatePassword } from '../../core/session';
import type { Session } from '../../core/session';
import { syncNow } from '../../core/sync';
import { router } from './router';

export type Step = 'MainLogin' | 'IptvLogin' | 'Loading' | 'Home';

/** Paso pendiente. También resuelve la app cerrada a medio alta. */
export function nextStep(main: MainAccount | null, session: Session | null, catalogReady: boolean): Step {
  // rev 0: se entró, pero no llegó a saberse si la cuenta tiene IPTV.
  if (!main || main.rev === 0) return 'MainLogin';
  if (!main.iptv) return 'IptvLogin';
  return session && catalogReady ? 'Home' : 'Loading';
}

/**
 * Qué hacer con la IPTV que dice la cuenta (D-15). `online`: se acaba de sincronizar.
 * Solo se aplica al abrir la app o al entrar, nunca a media sesión.
 */
export function iptvChange(main: MainAccount | null, session: Session | null, online: boolean): 'none' | 'password' | 'replace' {
  if (!main || !main.iptv) return 'none';
  if (!session) return 'replace';
  if (session.accountId === makeAccountId(main.iptv.server, main.iptv.username)) {
    return session.password === main.iptv.password ? 'none' : 'password';
  }
  // Las listas de la otra biblioteca no están en el dispositivo: se espera a tener conexión.
  if (!online && main.library !== null && main.library !== main.iptv.library) return 'none';
  return 'replace';
}

/** Va a la pantalla que toca y la devuelve. `online`: se acaba de sincronizar. */
export function goNext(online: boolean): Step {
  const main = getMain();
  const change = iptvChange(main, getSession(), online);
  if (change === 'password' && main && main.iptv) updatePassword(main.iptv.password);
  if (change === 'replace') {
    clearSession();
    void clearCatalog(); // el de memoria se vacía al momento
  }
  const session = getSession();
  const catalog = getCatalog();
  const step = nextStep(main, session, !!session && !!catalog && catalog.accountId === session.accountId);
  router.resetTo(step);
  return step;
}

/**
 * Abre la cuenta en este dispositivo tras entrar o crearla, y sigue el recorrido. Devuelve false si no se ha
 * podido sincronizar: sin eso no se sabe si tiene IPTV, así que no queda nada abierto.
 */
export async function enterMain(email: string, token: string): Promise<boolean> {
  saveMain({ email, token, clockOffset: 0, rev: 0, library: null, iptv: null, profiles: [] });
  const result = await syncNow();
  if (result === 'offline') {
    await signOutLocal();
    return false;
  }
  if (result === 'ok') goNext(true);
  return true;
}
