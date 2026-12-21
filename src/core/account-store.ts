// Cuenta MAIN guardada en el dispositivo y perfil en uso (specs/004-mytv-profiles/data-model.md §2).
import type { AccountIptv, Profile } from './account-types';
import { clearCatalog } from './catalog';
import { clearSession } from './session';
import { getJson, keysWithPrefix, remove, removeByPrefix, setJson } from './storage';

export interface MainAccount {
  email: string;
  /** Código de la sesión. Nunca se muestra ni se registra. */
  token: string;
  /** Hora del servicio menos hora del dispositivo (D-12). */
  clockOffset: number;
  /** Último `rev` recibido. */
  rev: number;
  /** Biblioteca a la que pertenecen las listas guardadas. */
  library: string | null;
  /** Lo último que dice la cuenta. Puede ser más nuevo que la sesión de la IPTV hasta reabrir la app (D-15). */
  iptv: AccountIptv | null;
  profiles: Profile[];
}

const MAIN_KEY = 'main';

export function getMain(): MainAccount | null {
  const m = getJson<MainAccount | null>(MAIN_KEY, null);
  return m && m.token ? m : null;
}

export function saveMain(main: MainAccount): void {
  setJson(MAIN_KEY, main);
}

/** Hora del servicio, para fechar los cambios igual en todos los dispositivos (D-12). */
export function serverNow(): number {
  const m = getMain();
  return Date.now() + (m ? m.clockOffset : 0);
}

// Solo en memoria: al abrir la app siempre se elige perfil (FR-016).
let currentProfile: string | null = null;

/** Identificador del perfil en uso. */
export function getCurrentProfile(): string | null {
  return currentProfile;
}

export function setCurrentProfile(id: string | null): void {
  currentProfile = id;
}

/**
 * Borra de este dispositivo la cuenta, la IPTV, las listas, el orden elegido, el catálogo y el perfil en uso. Conserva el
 * idioma y el registro de errores (FR-010). Todo menos el catálogo guardado se borra al momento.
 */
export function signOutLocal(): Promise<void> {
  remove(MAIN_KEY);
  clearSession();
  removeByPrefix('lists.');
  removeByPrefix('sort.');
  setCurrentProfile(null);
  return clearCatalog();
}

/** Restos de versiones anteriores a la cuenta MAIN: acceso a la IPTV, sus listas y catálogo (FR-032). Se llama en cada arranque. */
export function cleanOldVersions(): Promise<void> {
  const old = ['session', 'accounts'].filter((k) => keysWithPrefix(k).indexOf(k) >= 0).concat(keysWithPrefix('acc.'));
  if (old.length === 0) return Promise.resolve();
  old.forEach(remove);
  return clearCatalog();
}
