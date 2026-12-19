import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { boot } from '../../src/loader/main';
import type { Deps, MytvLoader } from '../../src/loader/main';
import { check, download } from '../../src/loader/net';
import { store as realStore } from '../../src/loader/store';
import type { DownloadResult } from '../../src/loader/net';
import { emptyState } from '../../src/loader/state';
import type { Published, State } from '../../src/loader/state';

const MINE = 'a'.repeat(64);
const FEED = 'https://tv.test/MyTv/tv/';
const CODE = 'arranca("ñ…");';
const BYTES = Buffer.from(CODE, 'utf8');
const SHA = createHash('sha256').update(BYTES).digest('hex');
const published = (version: string, over: Partial<Published> = {}): Published => ({ version, loader: MINE, sha256: SHA, size: BYTES.length, ...over });

/** Deja que avancen las promesas pendientes, también las de crypto.subtle. */
const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise<void>((r) => realSetTimeout(r, 0));
};
const realSetTimeout = globalThis.setTimeout;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// ---------- la red ----------

class FakeXhr {
  static all: FakeXhr[] = [];
  url = '';
  method = '';
  status = 0;
  responseURL = '';
  responseType = '';
  response: unknown = null;
  responseText = '';
  withCredentials = false;
  headers: string[] = [];
  aborted = false;
  sent = 0;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onprogress: ((e: { loaded: number }) => void) | null = null;
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
    FakeXhr.all.push(this);
  }
  setRequestHeader(name: string) {
    this.headers.push(name);
  }
  send() {
    this.sent++;
  }
  abort() {
    this.aborted = true;
  }
  answer(status: number, body: string | Buffer, responseURL = this.url) {
    this.status = status;
    this.responseURL = responseURL;
    if (typeof body === 'string') this.responseText = body;
    else this.response = new Uint8Array(body).buffer;
    if (this.onload) this.onload();
  }
  progress(loaded: number) {
    if (this.onprogress) this.onprogress({ loaded });
  }
}
const lastXhr = () => FakeXhr.all[FakeXhr.all.length - 1];

describe('comprobar si hay versión (contracts/cargador.md §4)', () => {
  beforeEach(() => {
    FakeXhr.all = [];
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    vi.stubGlobal('navigator', { onLine: true });
    vi.setSystemTime(1234567890123);
  });

  it('pide solo version.json, sin cookies ni cabeceras propias', async () => {
    const r = check();
    expect(lastXhr().url).toBe(FEED + 'version.json?1234567890123');
    expect([lastXhr().method, lastXhr().withCredentials, lastXhr().headers, lastXhr().sent]).toEqual(['GET', false, [], 1]);
    lastXhr().answer(200, JSON.stringify(published('1.3.0')));
    expect(await r).toEqual(published('1.3.0'));
  });

  it('sin conexión no se pide nada', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    expect(await check()).toBeNull();
    expect(FakeXhr.all).toHaveLength(0);
  });

  it('un 404, un error de red o un fichero que no vale son "sin versión nueva"', async () => {
    let r = check();
    lastXhr().answer(404, JSON.stringify(published('1.3.0')));
    expect(await r).toBeNull();
    r = check();
    lastXhr().onerror!();
    expect(await r).toBeNull();
    r = check();
    lastXhr().answer(200, '<html>');
    expect(await r).toBeNull();
  });

  it('L-07: si la respuesta viene de otra dirección, se rechaza', async () => {
    const r = check();
    lastXhr().answer(200, JSON.stringify(published('1.3.0')), 'https://otro.test/version.json');
    expect(await r).toBeNull();
  });

  it('L-08: a los 10 segundos se deja de esperar', async () => {
    const done = vi.fn();
    void check().then(done);
    vi.advanceTimersByTime(9999);
    await settle();
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    await settle();
    expect(done).toHaveBeenCalledWith(null);
    expect(lastXhr().aborted).toBe(true);
  });

  it('nunca falla, aunque XMLHttpRequest dé un error', async () => {
    vi.stubGlobal('XMLHttpRequest', class { open() { throw new Error('no'); } });
    expect(await check()).toBeNull();
  });
});

describe('descargar una versión (contracts/cargador.md §4)', () => {
  beforeEach(() => {
    FakeXhr.all = [];
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
  });

  it('pide el fichero por su SHA-256 y entrega el código como texto', async () => {
    const progress = vi.fn();
    const d = download(published('1.3.0'), progress);
    expect(lastXhr().url).toBe(FEED + SHA + '.js');
    expect([lastXhr().responseType, lastXhr().withCredentials, lastXhr().headers]).toEqual(['arraybuffer', false, []]);
    lastXhr().progress(BYTES.length / 2);
    lastXhr().progress(BYTES.length * 3);
    expect(progress.mock.calls).toEqual([[50], [100]]);
    lastXhr().answer(200, BYTES);
    expect(await d.result).toEqual({ code: CODE });
  });

  it('L-07: desde otra dirección, o con un 404, es un fallo', async () => {
    let d = download(published('1.3.0'), () => {});
    lastXhr().answer(200, BYTES, 'https://otro.test/' + SHA + '.js');
    expect(await d.result).toBe('failed');
    d = download(published('1.3.0'), () => {});
    lastXhr().answer(404, BYTES);
    expect(await d.result).toBe('failed');
    d = download(published('1.3.0'), () => {});
    lastXhr().onerror!();
    expect(await d.result).toBe('failed');
  });

  it('L-09: con otro tamaño u otro SHA-256 es un fallo', async () => {
    let d = download(published('1.3.0', { size: BYTES.length + 1 }), () => {});
    lastXhr().answer(200, BYTES);
    expect(await d.result).toBe('failed');
    d = download(published('1.3.0', { sha256: 'd'.repeat(64) }), () => {});
    lastXhr().answer(200, BYTES);
    expect(await d.result).toBe('failed');
  });

  it('L-10: 30 segundos sin datos es un fallo; con datos, se sigue esperando', async () => {
    const done = vi.fn();
    void download(published('1.3.0'), () => {}).result.then(done);
    vi.advanceTimersByTime(29000);
    lastXhr().progress(5);
    vi.advanceTimersByTime(29000);
    lastXhr().progress(5); // avisa, pero no han llegado datos nuevos
    await settle();
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    await settle();
    expect(done).toHaveBeenCalledWith('failed');
    expect(lastXhr().aborted).toBe(true);
  });

  it('L-11: omitir cancela la descarga y no es un fallo', async () => {
    const d = download(published('1.3.0'), () => {});
    d.skip();
    expect(await d.result).toBe('skipped');
    expect(lastXhr().aborted).toBe(true);
  });

  it('omitir cuando ya ha terminado no hace nada', async () => {
    const d = download(published('1.3.0'), () => {});
    lastXhr().answer(200, BYTES);
    d.skip();
    expect(await d.result).toEqual({ code: CODE });
  });
});

// ---------- la secuencia ----------

/** Una TV de mentira. Lo que se guarda sobrevive a `load()`, que es cada carga de la página. */
class Tv {
  raw: string | null = null;
  codes: Record<string, string> = {};
  published: Published | null = null;
  answer: DownloadResult | 'wait' = { code: 'nueva' };
  isHidden = false;
  time = 1000000;
  saveError = false;
  /** Códigos que dan un error mientras se ejecuta su script. */
  throws: string[] = [];
  /** Marca de sessionStorage: sobrevive a recargar la página, no a cerrar la app. */
  mark: string | null = null;
  checks = 0;
  broken: Partial<Record<'installed' | 'versions' | 'writeState' | 'execute', boolean>> = {};
  log: string[] = [];
  ran: Array<{ code: string | null; state: State | null }> = [];
  api: MytvLoader | null = null;
  reloads = 0;
  finishDownload: (r: DownloadResult) => void = () => {};
  private visibility: Array<() => void> = [];
  private back: Array<() => void> = [];

  set state(over: Partial<State>) {
    this.raw = JSON.stringify({ ...emptyState(MINE), ...over });
  }
  get state(): State {
    return JSON.parse(this.raw as string);
  }
  /** Código de la última versión ejecutada: `null` es la incluida. */
  get opened(): string | null {
    expect(this.ran, 'una versión por carga').toHaveLength(1);
    return this.ran[0].code;
  }
  pressBack() {
    this.back.slice().forEach((cb) => cb());
  }
  get listensBack() {
    return this.back.length > 0;
  }
  closeApp() {
    this.mark = null;
  }
  async wait(ms: number) {
    vi.advanceTimersByTime(ms);
    this.time += ms;
    await settle();
  }
  async setHidden(hidden: boolean, afterMs = 0) {
    this.time += afterMs;
    this.isHidden = hidden;
    this.visibility.slice().forEach((cb) => cb());
    await settle();
  }

  deps(): Deps {
    return {
      installed: () => {
        if (this.broken.installed) throw new Error('falta installed.js');
        return { version: '1.2.0', loader: MINE };
      },
      check: async () => {
        this.checks++;
        return this.published;
      },
      download: (p, onProgress) => {
        this.log.push('descarga ' + p.version);
        onProgress(40);
        const result = new Promise<DownloadResult>((r) => {
          this.finishDownload = r;
          if (this.answer !== 'wait') r(this.answer);
        });
        return { result, skip: () => this.finishDownload('skipped') };
      },
      store: {
        readState: () => this.raw,
        writeState: (s) => {
          if (this.broken.writeState) throw new Error('lleno');
          this.raw = JSON.stringify(s);
          this.log.push('estado');
        },
        language: () => 'es',
        versions: async () => {
          if (this.broken.versions) throw new Error('IndexedDB no contesta');
          return Object.keys(this.codes);
        },
        read: async (v) => this.codes[v],
        save: async (v, code) => {
          if (this.saveError) throw new Error('sin sitio');
          this.codes[v] = code;
          this.log.push('código ' + v);
        },
        keep: async (versions) => {
          Object.keys(this.codes).forEach((v) => {
            if (versions.indexOf(v) < 0) delete this.codes[v];
          });
          this.log.push('limpia');
        },
      },
      screen: {
        show: (version, lang) => void this.log.push('pantalla ' + version + ' ' + lang),
        progress: (percent) => void this.log.push(percent + ' %'),
        downloaded: () => void this.log.push('sin ayuda'),
        hide: () => void this.log.push('quita pantalla'),
      },
      execute: (code) => {
        this.ran.push({ code, state: this.raw === null ? null : this.state });
        if (this.broken.execute) throw new Error('no se puede ejecutar');
        return code !== null && this.throws.indexOf(code) >= 0;
      },
      mark: {
        take: () => {
          const m = this.mark;
          this.mark = null;
          return m;
        },
        set: (value) => {
          this.mark = value;
        },
      },
      expose: (api) => {
        this.api = api;
      },
      hidden: () => this.isHidden,
      onVisibility: (cb) => void this.visibility.push(cb),
      onBack: (cb) => {
        this.back.push(cb);
        return () => void this.back.splice(this.back.indexOf(cb), 1);
      },
      reload: () => void this.reloads++,
      now: () => this.time,
    };
  }

  /** Carga la página y espera a que no quede nada por hacer. */
  async load() {
    this.ran = [];
    this.log = [];
    this.api = null;
    this.reloads = 0;
    this.checks = 0;
    this.visibility = [];
    this.back = [];
    void boot(this.deps());
    await settle();
  }
  async ready() {
    this.api!.ready();
    await settle();
  }
}

describe('abrir MyTv (contracts/cargador.md §3)', () => {
  let tv: Tv;
  beforeEach(() => {
    tv = new Tv();
  });

  it('L-01: sin nada guardado ni publicado se abre la incluida, sin pantalla ni aviso', async () => {
    await tv.load();
    expect(tv.opened).toBeNull();
    expect(tv.log.filter((l) => /pantalla \d|descarga/.test(l))).toEqual([]);
    expect([tv.api!.notice, tv.api!.manual]).toEqual([null, null]);
    expect(tv.listensBack).toBe(false);
  });

  it('L-03: una versión nueva se descarga, se guarda y se abre', async () => {
    tv.published = published('1.3.0');
    await tv.load();
    expect(tv.opened).toBe('nueva');
    // Primero el código y después el estado: un corte entre los dos no deja un estado que apunte a nada.
    expect(tv.log).toEqual(['pantalla 1.3.0 es', 'descarga 1.3.0', '40 %', 'sin ayuda', 'código 1.3.0', 'estado', 'limpia', 'estado']);
    expect([tv.ran[0].state!.next, tv.ran[0].state!.start]).toEqual(['1.3.0', 'starting']); // escrito antes de ejecutar
  });

  it('L-13: cuando pinta su primera pantalla pasa a good y se borran las demás', async () => {
    tv.state = { good: '1.2.5' };
    tv.codes = { '1.2.5': 'anterior' };
    tv.published = published('1.3.0');
    await tv.load();
    expect(Object.keys(tv.codes)).toEqual(['1.2.5', '1.3.0']); // FR-013: la anterior sigue hasta entonces
    await tv.ready();
    expect(tv.state).toEqual({ ...emptyState(MINE), good: '1.3.0' });
    expect(tv.codes).toEqual({ '1.3.0': 'nueva' });
    expect(tv.log[tv.log.length - 3]).toBe('quita pantalla');
    await tv.load();
    expect(tv.opened).toBe('nueva');
    expect(tv.log.some((l) => /pantalla \d/.test(l))).toBe(false);
  });

  it('solo cuenta la primera llamada a ready()', async () => {
    tv.state = { good: '1.2.5' };
    tv.codes = { '1.2.5': 'anterior' };
    await tv.load();
    expect(tv.ran[0].state!.goodStart).toBe('starting');
    await tv.ready();
    expect(tv.state.goodStart).toBe('new');
    tv.log = [];
    await tv.ready();
    expect(tv.log).toEqual([]);
  });

  it('una nueva sustituye a la que estaba en espera', async () => {
    tv.state = { good: '1.2.5', next: '1.2.6', start: 'starting' };
    tv.codes = { '1.2.5': 'anterior', '1.2.6': 'en espera' };
    tv.published = published('1.3.0');
    await tv.load();
    expect(tv.opened).toBe('nueva');
    expect(Object.keys(tv.codes)).toEqual(['1.2.5', '1.3.0']);
  });

  it('L-11: Atrás durante la descarga abre la versión que había', async () => {
    tv.state = { good: '1.2.5' };
    tv.codes = { '1.2.5': 'anterior' };
    tv.published = published('1.3.0');
    tv.answer = 'wait';
    await tv.load();
    expect(tv.ran).toHaveLength(0);
    tv.pressBack();
    await settle();
    expect(tv.opened).toBe('anterior');
    expect(tv.api!.notice).toBeNull();
    expect([tv.state.next, tv.codes]).toEqual([null, { '1.2.5': 'anterior' }]);
    expect(tv.log).toContain('quita pantalla');
  });

  it('L-09, L-10 y L-12: si falla la descarga o no se puede guardar, no se guarda nada y se abre la que había', async () => {
    for (const saveError of [false, true]) {
      tv = new Tv();
      tv.state = { good: '1.2.5' };
      tv.codes = { '1.2.5': 'anterior' };
      tv.published = published('1.3.0');
      tv.saveError = saveError;
      if (!saveError) tv.answer = 'failed';
      await tv.load();
      expect(tv.opened).toBe('anterior');
      expect([tv.state.good, tv.state.next, tv.codes]).toEqual(['1.2.5', null, { '1.2.5': 'anterior' }]);
    }
  });

  it('L-30: si falta el código de good, se abre la incluida y la siguiente comprobación lo descarga', async () => {
    tv.state = { good: '1.3.0' };
    await tv.load();
    expect(tv.opened).toBeNull();
    tv.published = published('1.3.0');
    await tv.load();
    expect(tv.opened).toBe('nueva');
  });

  it('al instalar otro cargador se borran las versiones descargadas', async () => {
    tv.raw = JSON.stringify({ ...emptyState('b'.repeat(64)), good: '1.5.0' });
    tv.codes = { '1.5.0': 'de otro cargador' };
    await tv.load();
    expect(tv.opened).toBeNull();
    expect(tv.codes).toEqual({});
  });
});

describe('salir y volver (contracts/cargador.md §6)', () => {
  const MIN = 60000;
  let tv: Tv;
  beforeEach(() => {
    tv = new Tv();
  });

  it('con MyTv oculta no se ejecuta nada hasta que vuelve', async () => {
    tv.isHidden = true;
    await tv.load();
    expect(tv.ran).toHaveLength(0);
    await tv.setHidden(false, 5 * MIN);
    expect(tv.opened).toBeNull();
    expect(tv.reloads).toBe(0);
  });

  it('L-31: a los 29 minutos no pasa nada; a los 30 se vuelve a cargar', async () => {
    await tv.load();
    await tv.ready();
    await tv.setHidden(true);
    await tv.setHidden(false, 29 * MIN);
    expect(tv.reloads).toBe(0);
    await tv.setHidden(true);
    await tv.setHidden(false, 30 * MIN);
    expect(tv.reloads).toBe(1);
  });

  it('L-39: si me voy durante la descarga y termina, arranca al volver', async () => {
    tv.published = published('1.3.0');
    tv.answer = 'wait';
    await tv.load();
    await tv.setHidden(true);
    tv.finishDownload({ code: 'nueva' });
    await settle();
    expect(tv.ran).toHaveLength(0);
    expect([tv.state.next, tv.state.start]).toEqual(['1.3.0', 'new']);
    await tv.setHidden(false, MIN);
    expect(tv.opened).toBe('nueva');
  });

  it('L-39: si no han llegado datos, se abre la que había', async () => {
    tv.published = published('1.3.0');
    tv.answer = 'wait';
    await tv.load();
    await tv.setHidden(true);
    await tv.setHidden(false, MIN);
    tv.finishDownload('failed');
    await settle();
    expect(tv.opened).toBeNull();
  });

  it('si vuelvo a los 30 minutos y aún no se había ejecutado nada, solo se vuelve a cargar', async () => {
    tv.published = published('1.3.0');
    tv.answer = 'wait';
    await tv.load();
    await tv.setHidden(true);
    tv.finishDownload({ code: 'nueva' });
    await settle();
    await tv.setHidden(false, 31 * MIN);
    expect([tv.reloads, tv.ran.length]).toEqual([1, 0]);
  });
});

describe('cuando algo falla (historia 3)', () => {
  const SEC = 1000;
  const MIN = 60 * SEC;
  let tv: Tv;
  beforeEach(() => {
    tv = new Tv();
    tv.state = { good: '1.2.5' };
    tv.codes = { '1.2.5': 'anterior' };
  });

  it('L-09, L-10 y L-12: si la descarga falla o no se puede guardar, avisa; si se omite, no', async () => {
    tv.published = published('1.3.0');
    tv.answer = 'failed';
    await tv.load();
    expect([tv.opened, tv.api!.notice]).toEqual(['anterior', 'failed']);
    await tv.ready();
    tv.answer = { code: 'nueva' };
    tv.saveError = true;
    await tv.load();
    expect([tv.opened, tv.api!.notice]).toEqual(['anterior', 'failed']);
    await tv.ready();
    tv.answer = 'skipped';
    await tv.load();
    expect([tv.opened, tv.api!.notice]).toEqual(['anterior', null]);
  });

  it('L-14: si next da un error al ejecutarse, se descarta y se abre good con aviso, sin comprobar versiones', async () => {
    tv.published = published('1.3.0');
    tv.throws = ['nueva'];
    await tv.load();
    expect(tv.reloads).toBe(1);
    expect([tv.state.next, tv.state.failed, tv.mark]).toEqual([null, '1.3.0', 'notice']);
    tv.published = published('1.4.0');
    await tv.load();
    expect([tv.opened, tv.api!.notice, tv.checks, tv.mark]).toEqual(['anterior', 'failed', 0, null]);
    await tv.load(); // la siguiente apertura vuelve a comprobar, y recibe la 1.4.0
    expect([tv.checks, tv.opened]).toEqual([1, 'nueva']);
  });

  it('L-15: si next no pinta nada en 30 s, lo mismo', async () => {
    tv.published = published('1.3.0');
    await tv.load();
    await tv.wait(29 * SEC);
    expect(tv.reloads).toBe(0);
    await tv.wait(SEC);
    expect([tv.reloads, tv.state.failed, tv.mark]).toEqual([1, '1.3.0', 'notice']);
    await tv.load();
    expect([tv.opened, tv.api!.notice]).toEqual(['anterior', 'failed']);
  });

  it('un error posterior no la descarta: deciden los 30 s', async () => {
    tv.published = published('1.3.0');
    await tv.load();
    await tv.wait(25 * SEC);
    await tv.ready();
    await tv.wait(MIN);
    expect([tv.reloads, tv.state.good]).toEqual([0, '1.3.0']);
  });

  it('la incluida no se vigila', async () => {
    tv.state = {};
    tv.codes = {};
    await tv.load();
    expect(tv.opened).toBeNull();
    await tv.wait(MIN);
    expect(tv.reloads).toBe(0);
  });

  it('L-16 y L-17: si next seguía arrancando al abrir, se abre good; a la segunda, se descarta con aviso', async () => {
    tv.state = { good: '1.2.5', next: '1.3.0', start: 'starting' };
    tv.codes = { '1.2.5': 'anterior', '1.3.0': 'nueva' };
    await tv.load();
    expect([tv.opened, tv.api!.notice, tv.state.start]).toEqual(['anterior', null, 'again']);
    await tv.ready();
    await tv.load();
    expect([tv.opened, tv.ran[0].state!.start]).toEqual(['nueva', 'starting-again']);
    await tv.load(); // se bloqueó otra vez
    expect([tv.opened, tv.api!.notice, tv.state.next, tv.state.failed]).toEqual(['anterior', 'failed', null, '1.3.0']);
  });

  it('una descartada al abrir no avisa si en la misma carga llega bien otra posterior', async () => {
    tv.state = { good: '1.2.5', next: '1.3.0', start: 'starting-again' };
    tv.codes = { '1.2.5': 'anterior', '1.3.0': 'rota' };
    tv.published = published('1.4.0');
    await tv.load();
    expect([tv.opened, tv.api!.notice]).toEqual(['nueva', null]);
  });

  it('L-18: irse mientras arranca no cuenta, y los 30 s vuelven a empezar al volver', async () => {
    tv.published = published('1.3.0');
    await tv.load();
    await tv.wait(20 * SEC);
    await tv.setHidden(true);
    expect(tv.state.start).toBe('new');
    await tv.wait(5 * MIN);
    await tv.setHidden(false);
    expect(tv.state.start).toBe('starting');
    await tv.wait(29 * SEC);
    expect(tv.reloads).toBe(0);
    await tv.wait(SEC);
    expect([tv.reloads, tv.state.failed]).toEqual([1, '1.3.0']);
  });

  it('L-18: lo mismo con good, y si vuelve tras 30 minutos se recarga sin contar el intento', async () => {
    await tv.load();
    await tv.setHidden(true);
    expect(tv.state.goodStart).toBe('new');
    await tv.wait(31 * MIN);
    await tv.setHidden(false);
    expect([tv.reloads, tv.mark, tv.state.goodStart]).toEqual([1, null, 'new']);
  });

  it('L-35 y L-21: good se reintenta una vez sin aviso, aunque haya un next en espera; a la segunda se abre la incluida con aviso', async () => {
    tv.state = { good: '1.2.5', next: '1.3.0', start: 'again' };
    tv.codes = { '1.2.5': 'anterior', '1.3.0': 'nueva' };
    tv.throws = ['nueva', 'anterior'];
    await tv.load(); // next falla y se descarta
    await tv.load();
    expect([tv.opened, tv.api!.notice]).toEqual(['anterior', 'failed']);
    expect([tv.state.goodStart, tv.mark, tv.reloads]).toEqual(['again', 'retry', 1]);
    tv.published = published('1.4.0');
    await tv.load();
    expect([tv.opened, tv.api!.notice, tv.checks]).toEqual(['anterior', null, 0]);
    expect([tv.state.good, tv.state.failed, tv.mark]).toEqual([null, '1.3.0', 'notice']);
    await tv.load();
    expect([tv.opened, tv.api!.notice, tv.checks]).toEqual([null, 'failed', 0]);
  });

  it('L-35: con retry se abre good aunque next esté pendiente', async () => {
    tv.state = { good: '1.2.5', goodStart: 'again', next: '1.3.0', start: 'again' };
    tv.codes = { '1.2.5': 'anterior', '1.3.0': 'nueva' };
    tv.mark = 'retry';
    await tv.load();
    expect([tv.opened, tv.api!.notice]).toEqual(['anterior', null]);
  });

  it('L-21: también por 30 s sin pintar', async () => {
    await tv.load();
    await tv.wait(30 * SEC);
    expect(tv.mark).toBe('retry');
    await tv.load();
    await tv.wait(30 * SEC);
    expect([tv.mark, tv.state.good]).toEqual(['notice', null]);
  });

  it('L-36 y L-37: good que seguía arrancando se reabre; a la segunda, la incluida con aviso', async () => {
    tv.state = { good: '1.2.5', goodStart: 'starting' };
    await tv.load();
    expect([tv.opened, tv.api!.notice, tv.ran[0].state!.goodStart]).toEqual(['anterior', null, 'starting-again']);
    await tv.load(); // se volvió a bloquear
    expect([tv.opened, tv.api!.notice, tv.state.failed]).toEqual([null, 'failed', '1.2.5']);
  });

  it('L-38: si good falla una vez y después arranca, la cuenta vuelve a empezar', async () => {
    tv.throws = ['anterior'];
    await tv.load();
    tv.throws = [];
    await tv.load();
    await tv.ready();
    expect(tv.state.goodStart).toBe('new');
  });

  it('L-29: con el estado dañado se abre la incluida', async () => {
    tv.raw = '{roto';
    await tv.load();
    expect([tv.opened, tv.api!.notice]).toEqual([null, null]);
  });

  it('si falta installed.js o el almacén da un error, se abre la incluida sin aviso', async () => {
    for (const piece of ['installed', 'versions'] as const) {
      tv = new Tv();
      tv.state = { good: '1.2.5' };
      tv.codes = { '1.2.5': 'anterior' };
      tv.broken[piece] = true;
      await tv.load();
      expect([tv.opened, tv.api!.notice], piece).toEqual([null, null]);
    }
  });

  it('si no se puede anotar el arranque, se abre la incluida sin tocar lo guardado', async () => {
    const before = tv.raw;
    tv.broken.writeState = true;
    await tv.load();
    expect(tv.opened).toBeNull();
    expect(tv.raw).toBe(before);
  });

  it('si la pantalla del cargador falla, también se abre la incluida y no queda en pantalla', async () => {
    tv.published = published('1.3.0');
    const deps = tv.deps();
    deps.screen.show = () => {
      throw new Error('sin pantalla');
    };
    deps.screen.hide = () => void tv.log.push('quita pantalla');
    void boot(deps);
    await settle();
    expect(tv.opened).toBeNull();
    expect(tv.log).toContain('quita pantalla');
  });

  it('una vez ejecutada una versión, no se ejecuta otra', async () => {
    tv.broken.execute = true;
    await tv.load();
    expect(tv.ran.map((r) => r.code)).toEqual(['anterior']);
  });

  it('con la marca no se comprueba, y la marca desaparece al cerrar la app', async () => {
    tv.throws = ['anterior'];
    await tv.load();
    tv.closeApp();
    tv.throws = [];
    await tv.load();
    expect(tv.checks).toBe(1);
  });
});

describe('el almacén de la TV', () => {
  it('si IndexedDB no contesta en 5 s, es un error', async () => {
    vi.stubGlobal('indexedDB', { open: () => ({}) });
    const failed = vi.fn();
    void realStore.versions().catch(failed);
    vi.advanceTimersByTime(4999);
    await settle();
    expect(failed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    await settle();
    expect(failed).toHaveBeenCalled();
  });
});

describe('versiones que hay que instalar a mano (historia 5)', () => {
  const OTHER = 'b'.repeat(64);
  let tv: Tv;
  beforeEach(() => {
    tv = new Tv();
    tv.state = { good: '1.2.5' };
    tv.codes = { '1.2.5': 'anterior' };
  });

  it('L-22: con otra huella no se descarga, sigue la que había y avisa con su número', async () => {
    tv.published = published('1.4.0', { loader: OTHER });
    await tv.load();
    expect([tv.opened, tv.api!.notice, tv.api!.manual]).toEqual(['anterior', 'manual', '1.4.0']);
    expect(tv.log.some((l) => l.indexOf('descarga') === 0)).toBe(false);
  });

  it('L-23: tras aceptarlo no vuelve a salir, pero sigue pendiente', async () => {
    tv.published = published('1.4.0', { loader: OTHER });
    await tv.load();
    await tv.ready();
    tv.api!.manualSeen();
    await tv.load();
    expect([tv.api!.notice, tv.api!.manual]).toEqual([null, '1.4.0']);
  });

  it('si la app no llama a manualSeen(), vuelve a salir', async () => {
    tv.published = published('1.4.0', { loader: OTHER });
    await tv.load();
    await tv.ready();
    await tv.load();
    expect(tv.api!.notice).toBe('manual');
  });

  it('L-24: otra posterior, también con otra huella, avisa de nuevo con el número nuevo', async () => {
    tv.published = published('1.4.0', { loader: OTHER });
    await tv.load();
    await tv.ready();
    tv.api!.manualSeen();
    tv.published = published('1.5.0', { loader: OTHER });
    await tv.load();
    expect([tv.api!.notice, tv.api!.manual]).toEqual(['manual', '1.5.0']);
  });

  it('L-25: sin internet, sigue pendiente', async () => {
    tv.published = published('1.4.0', { loader: OTHER });
    await tv.load();
    await tv.ready();
    tv.published = null;
    await tv.load();
    expect(tv.api!.manual).toBe('1.4.0');
  });

  it('L-26: al instalarla a mano, con otro cargador, ya no queda nada pendiente', async () => {
    tv.state = { good: '1.2.5', manual: '1.4.0', manualSeen: '1.4.0', loader: OTHER };
    await tv.load();
    expect([tv.opened, tv.api!.notice, tv.api!.manual]).toEqual([null, null, null]);
  });

  it('si coinciden los dos avisos, sale el de la actualización fallida y el otro, la vez siguiente', async () => {
    tv.state = { good: '1.2.5', goodStart: 'starting-again', next: null };
    tv.published = published('1.4.0', { loader: OTHER });
    await tv.load();
    expect([tv.opened, tv.api!.notice, tv.api!.manual]).toEqual([null, 'failed', '1.4.0']);
    await tv.ready();
    await tv.load();
    expect(tv.api!.notice).toBe('manual');
  });
});
