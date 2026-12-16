// Reglas del cargador (spec 006, data-model): qué se descarga, qué se abre y qué se avisa.
// Solo funciones sin efectos: ni pantalla, ni red, ni almacén.

/** En qué punto está el arranque de una versión descargada (data-model §5). */
export type Start = 'new' | 'starting' | 'again' | 'starting-again';

export interface State {
  /** Huella del cargador que creó este estado. */
  loader: string;
  /** Versión descargada que ya ha arrancado bien. */
  good: string | null;
  /** Versión descargada que aún no ha arrancado bien. */
  next: string | null;
  start: Start;
  goodStart: Start;
  /** La mayor versión que no consiguió arrancar. */
  failed: string | null;
  /** Versión publicada que hay que instalar a mano. */
  manual: string | null;
  /** Última versión cuyo aviso se aceptó. */
  manualSeen: string | null;
}

export interface Installed {
  version: string;
  loader: string;
}

export interface Published {
  version: string;
  loader: string;
  sha256: string;
  size: number;
}

/** Las dos versiones que se descargan, o la que viene en el paquete. */
export type Which = 'next' | 'good' | 'installed';
type Downloaded = 'next' | 'good';

const MAX_SIZE = 5000000;
const STARTS = ['new', 'starting', 'again', 'starting-again'];

// ---------- versiones ----------

function isVersion(v: unknown): v is string {
  return typeof v === 'string' && /^\d+\.\d+\.\d+$/.test(v);
}

/** Mayor que 0 si `a` es posterior a `b`. Por números: 1.10.0 va después de 1.9.0. */
export function compareVersions(a: string, b: string): number {
  const x = a.split('.');
  const y = b.split('.');
  for (let i = 0; i < 3; i++) {
    const diff = Number(x[i]) - Number(y[i]);
    if (diff !== 0) return diff;
  }
  return 0;
}

function latest(versions: Array<string | null>): string | null {
  return versions.reduce((max, v) => (v !== null && (max === null || compareVersions(v, max) > 0) ? v : max), null);
}

function parseObject(text: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(text);
    return value !== null && typeof value === 'object' ? value : null;
  } catch (e) {
    return null;
  }
}

/** Lee version.json. Si un campo falta o no cumple su regla, es como si no hubiera versión (data-model §1). */
export function parsePublished(text: string): Published | null {
  const o = parseObject(text);
  if (!o) return null;
  const isHash = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);
  const { version, loader, sha256, size } = o;
  if (!isVersion(version) || !isHash(loader) || !isHash(sha256)) return null;
  if (typeof size !== 'number' || size % 1 !== 0 || size < 1 || size > MAX_SIZE) return null;
  return { version, loader, sha256, size };
}

// ---------- al abrir ----------

export function emptyState(loader: string): State {
  return { loader, good: null, next: null, start: 'new', goodStart: 'new', failed: null, manual: null, manualSeen: null };
}

function parseState(raw: string | null, loader: string): State | null {
  const o = raw === null ? null : parseObject(raw);
  if (!o || o.loader !== loader) return null;
  const { good, next, start, goodStart, failed, manual, manualSeen } = o as unknown as State;
  const versions = [good, next, failed, manual, manualSeen];
  if (!versions.every((v) => v === null || isVersion(v))) return null;
  if (STARTS.indexOf(start) < 0 || STARTS.indexOf(goodStart) < 0) return null;
  return { loader, good, next, start, goodStart, failed, manual, manualSeen };
}

export interface Prepared {
  state: State;
  /** Hay que borrar todas las versiones descargadas. */
  reset: boolean;
  /** `next` no terminó de arrancar la última vez: en esta carga no se abre. */
  skipNext: boolean;
  /** Se ha descartado una versión: toca el aviso, salvo que ahora se descargue otra. */
  discarded: boolean;
}

/**
 * Revisa el estado guardado (data-model §3) y los arranques que no terminaron (§5).
 * `stored` son las versiones cuyo código está en la TV.
 */
export function prepare(raw: string | null, installed: Installed, stored: string[]): Prepared {
  const saved = parseState(raw, installed.loader);
  if (!saved) return { state: emptyState(installed.loader), reset: true, skipNext: false, discarded: false };

  const s = { ...saved };
  const old = (v: string | null) => v !== null && compareVersions(v, installed.version) <= 0;
  const usable = (v: string | null) => v !== null && !old(v) && stored.indexOf(v) >= 0;
  if (old(s.manual)) s.manual = null;
  if (!usable(s.good)) {
    s.good = null;
    s.goodStart = 'new';
  }
  if (!usable(s.next)) {
    s.next = null;
    s.start = 'new';
  }

  // Si al abrir una versión sigue "arrancando", se bloqueó o se fue la luz: no se puede saber cuál de las dos.
  let state: State = s;
  let skipNext = false;
  let discarded = false;
  if (state.start === 'starting') {
    state = { ...state, start: 'again' };
    skipNext = true;
  } else if (state.start === 'starting-again') {
    state = discard(state, 'next');
    discarded = true;
  }
  if (state.goodStart === 'starting') {
    state = { ...state, goodStart: 'again' };
  } else if (state.goodStart === 'starting-again') {
    state = discard(state, 'good');
    discarded = true;
  }
  return { state, reset: false, skipNext, discarded };
}

/** Qué hacer con lo publicado (data-model §6). `null`: no ha llegado o no vale. */
export function decide(state: State, installed: Installed, published: Published | null): { state: State; download: Published | null } {
  if (!published) return { state, download: null };
  const reference = latest([installed.version, state.good, state.next, state.failed]) as string;
  if (compareVersions(published.version, reference) <= 0) return { state: { ...state, manual: null }, download: null };
  if (published.loader !== installed.loader) return { state: { ...state, manual: published.version }, download: null };
  return { state: { ...state, manual: null }, download: published };
}

/** Qué versión se abre. */
export function choose(state: State, skipNext: boolean): Which {
  if (state.next !== null && !skipNext) return 'next';
  return state.good !== null ? 'good' : 'installed';
}

/** Aviso de esta apertura: uno como mucho. */
export function noticeFor(state: State, failed: boolean): 'failed' | 'manual' | null {
  if (failed) return 'failed';
  return state.manual !== null && state.manual !== state.manualSeen ? 'manual' : null;
}

// ---------- vida de una versión descargada (data-model §5) ----------

function withStart(state: State, which: Downloaded, start: Start): State {
  return which === 'next' ? { ...state, start } : { ...state, goodStart: start };
}
function startOf(state: State, which: Downloaded): Start {
  return which === 'next' ? state.start : state.goodStart;
}
function discard(state: State, which: Downloaded): State {
  const failed = latest([state.failed, state[which]]);
  return which === 'next' ? { ...state, next: null, start: 'new', failed } : { ...state, good: null, goodStart: 'new', failed };
}

/** Descargada y guardada: pasa a ser la siguiente que se abre. */
export function downloaded(state: State, version: string): State {
  return { ...state, next: version, start: 'new' };
}

/** Va a ejecutarse. Se guarda ANTES de hacerlo, por si se bloquea. */
export function begin(state: State, which: Downloaded): State {
  const start = startOf(state, which);
  return withStart(state, which, start === 'again' || start === 'starting-again' ? 'starting-again' : 'starting');
}

/** MyTv se oculta mientras arranca: no cuenta como intento. */
export function leave(state: State, which: Downloaded): State {
  return withStart(state, which, startOf(state, which) === 'starting-again' ? 'again' : 'new');
}

/** Ha pintado su primera pantalla. */
export function started(state: State, which: Downloaded): State {
  if (which === 'next') return { ...state, good: state.next, next: null, start: 'new', goodStart: 'new' };
  return { ...state, goodStart: 'new' };
}

/** Da un error o no pinta nada en 30 s. Una que ya funcionaba se reintenta una vez; las demás se descartan. */
export function fail(state: State, which: Downloaded): { state: State; retry: boolean } {
  if (which === 'good' && state.goodStart === 'starting') return { state: { ...state, goodStart: 'again' }, retry: true };
  return { state: discard(state, which), retry: false };
}
