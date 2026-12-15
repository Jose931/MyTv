// Pila de pantallas: push, replace, back, resetTo. Al volver con Atrás se restaura la pantalla anterior
// y el foco en el elemento desde el que se entró (US2-6).
import { spatial } from './spatial';
import type { FocusSnapshot } from './spatial';

export type ScreenName =
  | 'MainLogin' | 'MainSignup' | 'MainForgot' | 'IptvLogin' | 'Profiles' | 'ProfileEdit'
  | 'PasswordConfirm' | 'PasswordChange' | 'Loading' | 'Home' | 'Section' | 'Category' | 'MovieDetail' | 'SeriesDetail'
  | 'Search' | 'Player' | 'ChannelGuide' | 'Settings' | 'ErrorLog' | 'Updating';

export interface ScreenEntry {
  name: ScreenName;
  params: Record<string, any>;
  focus: FocusSnapshot | null;
  /** Identificador único: cambia en cada entrada para remontar la pantalla. */
  key: number;
}

let stack: ScreenEntry[] = [];
let keyCounter = 1;
let exitHandler: () => void = () => {};
const listeners: Array<() => void> = [];

function notify() {
  listeners.slice().forEach((l) => l());
}

function makeEntry(name: ScreenName, params?: Record<string, any>): ScreenEntry {
  return { name, params: params || {}, focus: null, key: keyCounter++ };
}

export const router = {
  /** Qué hace Atrás en la pantalla de inicio (webOS: salir; Windows: nada). */
  setExitHandler(fn: () => void) {
    exitHandler = fn;
  },

  current(): ScreenEntry | null {
    return stack.length ? stack[stack.length - 1] : null;
  },

  depth(): number {
    return stack.length;
  },

  subscribe(cb: () => void): () => void {
    listeners.push(cb);
    return () => {
      const i = listeners.indexOf(cb);
      if (i >= 0) listeners.splice(i, 1);
    };
  },

  push(name: ScreenName, params?: Record<string, any>) {
    const top = router.current();
    if (top) top.focus = spatial.snapshot();
    spatial.clearPending();
    stack.push(makeEntry(name, params));
    notify();
  },

  replace(name: ScreenName, params?: Record<string, any>) {
    spatial.clearPending();
    if (stack.length) stack.pop();
    stack.push(makeEntry(name, params));
    notify();
  },

  resetTo(name: ScreenName, params?: Record<string, any>) {
    spatial.clearPending();
    stack = [makeEntry(name, params)];
    notify();
  },

  /** Guarda parámetros de la pantalla actual (p. ej. la pestaña de Inicio) sin remontarla. */
  updateParams(patch: Record<string, any>) {
    const top = router.current();
    if (top) top.params = { ...top.params, ...patch };
  },

  /** Primera pantalla de la pila (la de inicio). */
  root(): ScreenEntry | null {
    return stack.length ? stack[0] : null;
  },

  /**
   * Deja solo la primera pantalla, le aplica `patch` a sus parámetros y la vuelve a montar una sola
   * vez, sin pintar las intermedias (spec 003, FR-010a). Si se indica `focus`, se pide ese foco; si no,
   * lo decide la pantalla montada.
   */
  popToRoot(patch: Record<string, any>, focus?: FocusSnapshot) {
    if (!stack.length) return;
    spatial.clearPending();
    const first = stack[0];
    stack = [first];
    first.params = { ...first.params, ...patch };
    first.focus = null;
    first.key = keyCounter++;
    if (focus) spatial.requestFocus(focus);
    notify();
  },

  /** Vuelve a la pantalla anterior. Con una sola pantalla (inicio) aplica la regla de salida. */
  back(): boolean {
    if (stack.length <= 1) {
      exitHandler();
      return false;
    }
    stack.pop();
    const top = stack[stack.length - 1];
    // Se remonta la pantalla anterior y se pide el foco en el elemento desde el que se entró.
    top.key = keyCounter++;
    spatial.requestFocus(top.focus);
    notify();
    return true;
  },
};
