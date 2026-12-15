// Segundo plano (research D-18.1, contracts/pantallas.md §8): tras 30 minutos fuera sin reproducir se vuelve
// a elegir perfil. Al salir se envía lo pendiente y al volver se sincroniza.
import { getCurrentProfile, getMain } from '../../core/account-store';
import { pendingChanges } from '../../core/lists';
import { syncNow } from '../../core/sync';
import type { Platform } from '../../platform/types';
import { router } from './router';

export const AWAY_MS = 30 * 60000;

export function shouldAskProfile(awayMs: number, isPlaying: boolean, hasProfile: boolean): boolean {
  return hasProfile && !isPlaying && awayMs >= AWAY_MS;
}

/** Tiempo fuera. Al salir y al volver pueden llegar dos avisos seguidos: cuenta el primero. */
export function createAway() {
  let since: number | null = null;
  return {
    leave(now: number): void {
      if (since === null) since = now;
    },
    /** Milisegundos fuera, o null si no se había salido. */
    back(now: number): number | null {
      if (since === null) return null;
      const ms = Math.max(0, now - since);
      since = null;
      return ms;
    },
  };
}

let playing = false;
/** Lo actualiza el reproductor. */
export function setPlaying(value: boolean): void {
  playing = value;
}

export function installBackground(platform: Platform, onLongAway: () => void): void {
  const away = createAway();
  const leave = () => {
    away.leave(Date.now());
    // Si el sistema suspende la app antes de terminar, se envían al volver.
    if (getMain() && pendingChanges().length > 0) void syncNow();
  };
  const back = () => {
    const ms = away.back(Date.now());
    if (ms === null) return;
    const root = router.root();
    const chosen = getCurrentProfile() !== null && root !== null && root.name !== 'IptvLogin';
    // En la TV el sistema detiene la reproducción al salir: cuenta como no reproducir.
    if (shouldAskProfile(ms, playing && platform.id === 'windows', chosen)) onLongAway();
    if (getMain()) void syncNow();
  };
  document.addEventListener('visibilitychange', () => (document.hidden ? leave() : back()));
  window.addEventListener('blur', leave);
  window.addEventListener('focus', back);
}
