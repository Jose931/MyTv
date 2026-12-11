// Decisión del arranque ante una actualización (spec 002, contracts/update-bridge.md §4).
// Lógica sin interfaz, para poder probarla con Vitest; no importa nada de src/app/.
import type { UpdateCheck, UpdateResult, Updater } from '../platform/types';

/** Qué hace el arranque cuando termina la pantalla de actualización. */
export type BootUpdateOutcome =
  | { kind: 'continue' } // seguir con el arranque normal, sin aviso
  | { kind: 'continue-with-notice' } // seguir y mostrar "No se ha podido actualizar…"
  | { kind: 'installing' }; // no seguir: la app se va a cerrar

const NONE: UpdateCheck = { status: 'none' };

/**
 * Pregunta si hay una versión nueva. Nunca falla ni se queda colgada por culpa del puente:
 * sin puente (webOS, navegador), con un error o con una respuesta rara → { status: 'none' }
 * y la app arranca con normalidad (FR-009, FR-016).
 */
export async function checkForUpdate(updates?: Updater): Promise<UpdateCheck> {
  if (!updates) return NONE;
  try {
    const r = await updates.check();
    if (r && r.status === 'available' && typeof r.version === 'string' && r.version !== '') {
      return { status: 'available', version: r.version };
    }
    return NONE;
  } catch (_e) {
    return NONE;
  }
}

/** Qué hacer con el resultado de la descarga: Omitir no avisa; un fallo sí (FR-017, FR-024). */
export function outcomeFor(result: UpdateResult): BootUpdateOutcome {
  if (result === 'installing') return { kind: 'installing' };
  if (result === 'cancelled') return { kind: 'continue' };
  return { kind: 'continue-with-notice' };
}
