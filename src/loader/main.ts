// Cargador de la TV (spec 006, contracts/cargador.md). Busca una versión nueva, la descarga y ejecuta la que toca en
// esta misma página. Se instala a mano y no puede actualizarse solo: es pequeño, no importa nada de fuera de esta
// carpeta y, ante cualquier fallo suyo, abre la versión incluida.
// Nunca se ejecutan dos versiones en la misma carga: para cambiar de versión se recarga la página.
import { check, download } from './net';
import type { Download } from './net';
import { screen } from './screen';
import type { Screen } from './screen';
import { begin, choose, decide, downloaded, fail, leave, noticeFor, prepare, started } from './state';
import type { Installed, Published, State, Which } from './state';
import { store } from './store';
import type { Store } from './store';

/** Lo que ve la app en `window.mytvLoader`. NO SE PUEDE ROMPER: las versiones nuevas corren sobre cargadores ya instalados. */
export interface MytvLoader {
  /** La app ya ha pintado su primera pantalla. Solo cuenta la primera llamada. */
  ready(): void;
  /** Aviso que toca en esta apertura. */
  readonly notice: 'failed' | 'manual' | null;
  /** Versión pendiente de instalar desde el ordenador. */
  readonly manual: string | null;
  /** El usuario ha aceptado el aviso 'manual'. */
  manualSeen(): void;
}

/** Todo lo que toca la TV. En las pruebas se sustituye. */
export interface Deps {
  installed(): Installed;
  check(): Promise<Published | null>;
  download(published: Published, onProgress: (percent: number) => void): Download;
  store: Store;
  screen: Screen;
  /** `null`: la versión incluida. Devuelve true si el código ha dado un error mientras se ejecutaba. */
  execute(code: string | null): boolean;
  /** Marca de un arranque fallido, en sessionStorage: sobrevive a la recarga, no a cerrar la app. */
  mark: { take(): string | null; set(value: 'notice' | 'retry'): void };
  expose(api: MytvLoader): void;
  hidden(): boolean;
  onVisibility(cb: () => void): void;
  /** Tecla Atrás. Devuelve la función para dejar de escuchar. */
  onBack(cb: () => void): () => void;
  reload(): void;
  now(): number;
}

/** Volver tras este tiempo es como abrir MyTv (D-11). */
const AWAY_MS = 30 * 60000;
/** Una versión descargada que no pinta su primera pantalla en este tiempo, a la vista, no ha arrancado (FR-014). */
const START_MS = 30000;

/** Cada carga de la página. */
export async function boot(d: Deps): Promise<void> {
  let state: State | null = null;
  let ran = false;
  let reloading = false;
  let skip: (() => void) | null = null;
  /** La versión descargada que se está vigilando hasta que pinte su primera pantalla. */
  let watched: 'next' | 'good' | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stopBack = d.onBack(() => {
    if (skip) skip();
  });

  // Registrado antes que nada: si toca recargar, ya no se ejecuta ninguna versión.
  let leftAt = d.hidden() ? d.now() : null;
  d.onVisibility(() => {
    if (d.hidden()) {
      if (leftAt === null) leftAt = d.now();
      return;
    }
    const away = leftAt === null ? 0 : d.now() - leftAt;
    leftAt = null;
    if (reloading) return;
    if (away >= AWAY_MS) reload();
    else if (watched) watch(); // vuelve mientras arrancaba: se anota otra vez y los 30 s empiezan de cero
  });
  // Al ocultarse mientras arranca, no cuenta como intento (contracts/cargador.md §6).
  d.onVisibility(() => {
    if (!d.hidden() || !watched || !state) return;
    clearTimeout(timer);
    state = leave(state, watched);
    save(state);
  });

  function reload() {
    reloading = true;
    clearTimeout(timer);
    d.reload();
  }
  /** Guardar sin fallar: si no se puede, la próxima apertura lo verá como un arranque interrumpido. */
  function save(s: State) {
    try {
      d.store.writeState(s);
    } catch (e) {
      /* nada más que hacer */
    }
  }
  function watch() {
    if (!watched || !state) return;
    state = begin(state, watched);
    save(state);
    clearTimeout(timer);
    timer = setTimeout(failed, START_MS);
  }
  /** No ha arrancado: se anota, se deja la marca para la siguiente carga y se empieza de cero. */
  function failed() {
    if (!watched || !state || reloading) return;
    const r = fail(state, watched);
    watched = null;
    state = r.state;
    save(state);
    try {
      d.mark.set(r.retry ? 'retry' : 'notice');
    } catch (e) {
      /* sin marca, la siguiente carga comprueba versiones y abre la que toque */
    }
    reload();
  }

  const visible = () =>
    new Promise<void>((resolve) => {
      if (!d.hidden()) resolve();
      else d.onVisibility(() => d.hidden() || resolve());
    });

  /** Descarga y guarda. Primero el código y después el estado: un corte entre los dos no estropea nada. */
  async function update(current: State, published: Published): Promise<State | 'failed' | 'skipped'> {
    d.screen.show(published.version, d.store.language());
    const job = d.download(published, (percent) => d.screen.progress(percent));
    skip = job.skip;
    const result = await job.result;
    skip = null;
    d.screen.downloaded();
    if (result === 'skipped') {
      d.screen.hide();
      return 'skipped';
    }
    if (typeof result === 'object') {
      try {
        const after = downloaded(current, published.version);
        await d.store.save(published.version, result.code);
        d.store.writeState(after);
        await d.store.keep([after.good, after.next]).catch(() => {}); // si falla, se borran en ready()
        return after;
      } catch (e) {
        /* no hay sitio: es una descarga fallida */
      }
    }
    d.screen.hide();
    return 'failed';
  }

  /** Ejecuta una versión, con MyTv a la vista. Antes deja escrito que está arrancando, por si se bloquea. */
  async function open(which: Which, code: string | null, failedNotice: boolean): Promise<void> {
    await visible();
    if (reloading) return;
    if (state) {
      if (which !== 'installed') state = begin(state, which);
      d.store.writeState(state);
    }
    let isReady = false;
    const manual = state ? state.manual : null;
    d.expose({
      notice: state ? noticeFor(state, failedNotice) : null,
      manual,
      /** No vuelve a avisar de esta versión (D-14: al pulsar Aceptar o Atrás, no al mostrarlo). */
      manualSeen() {
        if (!state || manual === null) return;
        state = { ...state, manualSeen: manual };
        save(state);
      },
      ready() {
        if (isReady) return;
        isReady = true;
        watched = null;
        clearTimeout(timer);
        d.screen.hide();
        if (!state) return;
        try {
          if (which !== 'installed') state = started(state, which);
          d.store.writeState(state);
          d.store.keep([state.good, state.next]).catch(() => {});
        } catch (e) {
          /* la app ya funciona: no se la molesta */
        }
      },
    });
    stopBack();
    ran = true;
    // Se vigila toda versión descargada, en cada apertura. La incluida no: detrás no hay nada.
    if (which !== 'installed') watched = which;
    if (d.execute(code)) failed();
    else if (watched === which && !isReady) timer = setTimeout(failed, START_MS);
  }

  try {
    // Si esta carga viene de un arranque fallido, no se comprueba nada: se abre la que toca (contracts/cargador.md §3).
    const mark = d.mark.take();
    const installed = d.installed();
    const stored = await d.store.versions();
    const prepared = prepare(d.store.readState(), installed, stored);
    if (prepared.reset && stored.length > 0) await d.store.keep([]);
    state = prepared.state;
    let failedNotice = prepared.discarded || mark === 'notice';
    // Con 'retry' se reintenta good, aunque haya un next pendiente.
    let skipNext = prepared.skipNext || mark === 'retry';
    if (!mark) {
      const plan = decide(state, installed, await d.check());
      state = plan.state;
      if (plan.download) {
        const result = await update(state, plan.download);
        if (result === 'failed') failedNotice = true;
        else if (result !== 'skipped') {
          // Ha llegado bien una versión posterior: el aviso de una descartada ya no sería verdad.
          state = result;
          failedNotice = false;
          skipNext = false;
        }
      }
    }
    const which = choose(state, skipNext);
    const version = which === 'installed' ? null : state[which];
    const code = version === null ? null : await d.store.read(version);
    if (code === undefined) throw new Error('falta el código de ' + version);
    await open(which, code, failedNotice);
  } catch (e) {
    // Red de seguridad: la versión incluida, sin tocar lo guardado y sin aviso. Nunca dos versiones en una carga.
    if (ran) return;
    state = null;
    watched = null;
    try {
      d.screen.hide();
    } catch (e2) {
      /* sin pantalla que quitar */
    }
    await open('installed', null, false);
  }
}

/** Ejecuta el código descargado en esta página, o el fichero del paquete. Un error al ejecutar llega aquí al momento. */
function execute(code: string | null): boolean {
  let threw = false;
  const onError = () => {
    threw = true;
  };
  window.addEventListener('error', onError);
  const script = document.createElement('script');
  if (code === null) script.src = 'app.js';
  else script.textContent = code;
  document.body.appendChild(script);
  window.removeEventListener('error', onError);
  return threw;
}

const MARK_KEY = 'mytv.loader.failed';

if (typeof document !== 'undefined') {
  const w = window as unknown as { mytvInstalled: Installed; mytvLoader: MytvLoader };
  void boot({
    installed: () => w.mytvInstalled,
    check,
    download,
    store,
    screen,
    execute,
    mark: {
      take: () => {
        const value = sessionStorage.getItem(MARK_KEY);
        sessionStorage.removeItem(MARK_KEY);
        return value;
      },
      set: (value) => sessionStorage.setItem(MARK_KEY, value),
    },
    expose: (api) => {
      w.mytvLoader = api;
    },
    hidden: () => document.hidden,
    onVisibility: (cb) => document.addEventListener('visibilitychange', cb),
    onBack: (cb) => {
      const onKey = (e: KeyboardEvent) => {
        if (e.keyCode !== 461) return;
        e.preventDefault();
        cb();
      };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    },
    reload: () => {
      document.documentElement.style.display = 'none'; // para que no se vea ninguna pantalla intermedia
      location.reload();
    },
    now: () => Date.now(),
  });
}
