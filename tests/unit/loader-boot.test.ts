import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { boot } from '../../src/loader/main';
import type { Deps, MytvLoader } from '../../src/loader/main';
import { check, download } from '../../src/loader/net';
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
  async setHidden(hidden: boolean, afterMs = 0) {
    this.time += afterMs;
    this.isHidden = hidden;
    this.visibility.slice().forEach((cb) => cb());
    await settle();
  }

  deps(): Deps {
    return {
      installed: () => ({ version: '1.2.0', loader: MINE }),
      check: async () => this.published,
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
          this.raw = JSON.stringify(s);
          this.log.push('estado');
        },
        language: () => 'es',
        versions: async () => Object.keys(this.codes),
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
      execute: (code) => void this.ran.push({ code, state: this.raw === null ? null : this.state }),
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
