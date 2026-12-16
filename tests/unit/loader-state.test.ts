import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  begin, choose, compareVersions, decide, downloaded, emptyState, fail, leave, noticeFor, parsePublished, prepare, started,
} from '../../src/loader/state';
import type { Published, State } from '../../src/loader/state';

const MINE = 'a'.repeat(64);
const OTHER = 'b'.repeat(64);
const INSTALLED = { version: '1.2.0', loader: MINE };
const published = (version: string, loader = MINE): Published => ({ version, loader, sha256: 'c'.repeat(64), size: 1000 });
const state = (over: Partial<State> = {}): State => ({ ...emptyState(MINE), ...over });
/** Abre MyTv con ese estado guardado y con el código de todas sus versiones en la TV. */
const open = (over: Partial<State>, stored?: string[]) => {
  const s = state(over);
  return prepare(JSON.stringify(s), INSTALLED, stored || [s.good, s.next].filter((v): v is string => v !== null));
};

describe('versiones y version.json (data-model §1)', () => {
  it('L-05: se comparan por números', () => {
    expect(compareVersions('1.10.0', '1.9.0')).toBeGreaterThan(0);
    expect(compareVersions('1.9.9', '2.0.0')).toBeLessThan(0);
    expect(compareVersions('1.2.10', '1.2.9')).toBeGreaterThan(0);
    expect(compareVersions('1.2.0', '1.2.0')).toBe(0);
  });

  const good = { version: '1.3.0', loader: MINE, sha256: 'c'.repeat(64), size: 247366 };
  it('acepta uno correcto, aunque traiga campos de más', () => {
    expect(parsePublished(JSON.stringify({ ...good, nuevo: 1 }))).toEqual(good);
    expect(parsePublished(JSON.stringify({ ...good, size: 5000000 }))).not.toBeNull();
  });

  const bad: Record<string, unknown[]> = {
    version: ['1.3', '1.3.0-beta', 'v1.3.0', '1.3.0.1', '', 130, null],
    loader: ['a'.repeat(63), 'g'.repeat(64), '', 1, null],
    sha256: ['c'.repeat(65), '../' + 'c'.repeat(61), '', null],
    size: [0, -1, 1.5, 5000001, '247366', null],
  };
  Object.keys(bad).forEach((field) => {
    it('L-06: ' + field + ' mal o sin poner es como si no hubiera versión', () => {
      bad[field].forEach((value) => expect(parsePublished(JSON.stringify({ ...good, [field]: value })), String(value)).toBeNull());
      const missing: Record<string, unknown> = { ...good };
      delete missing[field];
      expect(parsePublished(JSON.stringify(missing))).toBeNull();
    });
  });

  it('L-06: lo que no es un objeto JSON tampoco vale', () => {
    ['', '<html>', 'null', '[]', '"1.3.0"', '3'].forEach((text) => expect(parsePublished(text), text).toBeNull());
  });
});

describe('revisar el estado al abrir (data-model §3)', () => {
  it('L-01: sin estado, se abre la incluida', () => {
    const r = prepare(null, INSTALLED, []);
    expect(r.state).toEqual(emptyState(MINE));
    expect(choose(r.state, r.skipNext)).toBe('installed');
    expect(noticeFor(r.state, r.discarded)).toBeNull();
  });

  it('L-29: dañado o con un campo raro, se empieza de cero y se borran las versiones', () => {
    const broken = ['{', 'null', '[]', '""', '{}', JSON.stringify({ ...state(), good: 5 }), JSON.stringify({ ...state(), next: 'x' }),
      JSON.stringify({ ...state(), start: 'otro' }), JSON.stringify({ ...state(), goodStart: null })];
    broken.forEach((raw) => {
      const r = prepare(raw, INSTALLED, ['1.3.0']);
      expect(r.state, raw).toEqual(emptyState(MINE));
      expect(r.reset, raw).toBe(true);
    });
  });

  it('L-26 y D-10: con otro cargador se olvida todo', () => {
    const raw = JSON.stringify({ ...state({ good: '1.5.0', manual: '1.6.0', failed: '1.4.0' }), loader: OTHER });
    const r = prepare(raw, INSTALLED, ['1.5.0']);
    expect(r).toEqual({ state: emptyState(MINE), reset: true, skipNext: false, discarded: false });
  });

  it('L-27: la incluida mayor o igual que good gana', () => {
    for (const good of ['1.1.0', '1.2.0']) {
      const r = open({ good });
      expect(r.state.good).toBeNull();
      expect(r.reset).toBe(false);
      expect(choose(r.state, r.skipNext)).toBe('installed');
    }
  });

  it('L-28: la incluida menor que good, no', () => {
    const r = open({ good: '1.3.0' });
    expect(choose(r.state, r.skipNext)).toBe('good');
  });

  it('la incluida también retira next y manual', () => {
    const r = open({ next: '1.2.0', manual: '1.2.0' });
    expect([r.state.next, r.state.manual]).toEqual([null, null]);
    expect(open({ manual: '1.4.0' }).state.manual).toBe('1.4.0');
  });

  it('L-30: sin el código de good, se abre la incluida y se vuelve a descargar', () => {
    const r = open({ good: '1.3.0', goodStart: 'starting-again' }, []);
    expect(r.discarded).toBe(false);
    expect(choose(r.state, r.skipNext)).toBe('installed');
    expect(decide(r.state, INSTALLED, published('1.3.0')).download).toEqual(published('1.3.0'));
  });

  it('sin el código de next, se abre good', () => {
    const r = open({ good: '1.3.0', next: '1.4.0' }, ['1.3.0']);
    expect(choose(r.state, r.skipNext)).toBe('good');
  });

  it('sin next, el valor de start no cambia nada', () => {
    for (const start of ['new', 'starting', 'again', 'starting-again'] as const) {
      const r = open({ good: '1.3.0', start });
      expect([choose(r.state, r.skipNext), r.discarded, r.state.failed], start).toEqual(['good', false, null]);
    }
  });
});

describe('una versión nueva (data-model §5)', () => {
  it('L-13: cuando arranca bien pasa a good', () => {
    const s = started(begin(downloaded(state({ good: '1.3.0', goodStart: 'again' }), '1.4.0'), 'next'), 'next');
    expect(s).toEqual(state({ good: '1.4.0' }));
  });

  it('L-16: si al abrir seguía arrancando, esta vez se abre la anterior, y la siguiente vuelve a probarse', () => {
    const r = open({ good: '1.3.0', next: '1.4.0', start: 'starting' });
    expect(r.state.start).toBe('again');
    expect(r.discarded).toBe(false);
    expect(choose(r.state, r.skipNext)).toBe('good');
    const later = prepare(JSON.stringify(r.state), INSTALLED, ['1.3.0', '1.4.0']);
    expect(choose(later.state, later.skipNext)).toBe('next');
    expect(begin(later.state, 'next').start).toBe('starting-again');
  });

  it('L-17: si tampoco termina la segunda, queda descartada con aviso', () => {
    const r = open({ good: '1.3.0', next: '1.4.0', start: 'starting-again' });
    expect([r.state.next, r.state.failed, r.discarded]).toEqual([null, '1.4.0', true]);
    expect(noticeFor(r.state, r.discarded)).toBe('failed');
    expect(choose(r.state, r.skipNext)).toBe('good');
  });

  it('ante un error o 30 s, se descarta a la primera', () => {
    const r = fail(begin(state({ good: '1.3.0', next: '1.4.0' }), 'next'), 'next');
    expect(r.state).toEqual(state({ good: '1.3.0', failed: '1.4.0' }));
    expect(r.retry).toBe(false);
  });

  it('L-18: irse mientras arranca no cuenta como intento', () => {
    expect(leave(begin(state({ next: '1.4.0' }), 'next'), 'next').start).toBe('new');
    expect(leave(begin(state({ next: '1.4.0', start: 'again' }), 'next'), 'next').start).toBe('again');
    expect(leave(begin(state({ good: '1.4.0' }), 'good'), 'good').goodStart).toBe('new');
    expect(leave(begin(state({ good: '1.4.0', goodStart: 'again' }), 'good'), 'good').goodStart).toBe('again');
  });

  it('una descargada en la misma carga se abre aunque la anterior estuviera en espera', () => {
    const r = open({ good: '1.3.0', next: '1.4.0', start: 'starting' });
    const s = downloaded(r.state, '1.5.0');
    expect([s.next, s.start]).toEqual(['1.5.0', 'new']);
    expect(choose(s, false)).toBe('next');
  });

  it('failed guarda siempre la mayor', () => {
    expect(fail(state({ next: '1.3.0', start: 'starting', failed: '1.10.0' }), 'next').state.failed).toBe('1.10.0');
    expect(fail(state({ next: '1.10.0', start: 'starting', failed: '1.9.0' }), 'next').state.failed).toBe('1.10.0');
  });
});

describe('una versión que ya funcionaba (data-model §5)', () => {
  it('L-35: al primer fallo se reintenta', () => {
    const r = fail(begin(state({ good: '1.3.0' }), 'good'), 'good');
    expect(r.state).toEqual(state({ good: '1.3.0', goodStart: 'again' }));
    expect(r.retry).toBe(true);
    expect(begin(r.state, 'good').goodStart).toBe('starting-again');
  });

  it('L-21: al segundo seguido se descarta y queda la incluida', () => {
    const r = fail(state({ good: '1.3.0', goodStart: 'starting-again' }), 'good');
    expect(r.state).toEqual(state({ failed: '1.3.0' }));
    expect(r.retry).toBe(false);
    expect(choose(r.state, false)).toBe('installed');
  });

  it('L-36: si al abrir seguía arrancando, se vuelve a abrir sin aviso', () => {
    const r = open({ good: '1.3.0', goodStart: 'starting' });
    expect([r.state.goodStart, r.discarded, choose(r.state, r.skipNext)]).toEqual(['again', false, 'good']);
  });

  it('L-37: si pasa dos veces, se descarta con aviso', () => {
    const r = open({ good: '1.3.0', goodStart: 'starting-again' });
    expect([r.state.good, r.state.failed, choose(r.state, r.skipNext)]).toEqual([null, '1.3.0', 'installed']);
    expect(noticeFor(r.state, r.discarded)).toBe('failed');
  });

  it('L-38: si arranca, la cuenta vuelve a empezar', () => {
    const s = started(begin(state({ good: '1.3.0', goodStart: 'again' }), 'good'), 'good');
    expect(s).toEqual(state({ good: '1.3.0' }));
  });
});

describe('qué se descarga (data-model §6)', () => {
  it('sin version.json no cambia nada', () => {
    const s = state({ manual: '1.5.0' });
    expect(decide(s, INSTALLED, null)).toEqual({ state: s, download: null }); // L-25
  });

  it('L-02: igual o menor que la incluida, no', () => {
    for (const v of ['1.2.0', '1.1.9']) expect(decide(state({ manual: '1.5.0' }), INSTALLED, published(v))).toEqual({ state: state(), download: null });
  });

  it('L-03 y L-04: mayor y con la misma huella, sí, sin pasar por las de en medio', () => {
    for (const v of ['1.3.0', '1.5.0', '1.10.0']) {
      const r = decide(state({ good: '1.2.1', manual: '1.2.5' }), INSTALLED, published(v));
      expect(r.download && r.download.version).toBe(v);
      expect(r.state.manual).toBeNull();
    }
  });

  it('ni la que ya es good ni la que está en espera se descargan otra vez', () => {
    expect(decide(state({ good: '1.3.0' }), INSTALLED, published('1.3.0')).download).toBeNull();
    expect(decide(state({ good: '1.3.0', next: '1.4.0', start: 'again' }), INSTALLED, published('1.4.0')).download).toBeNull();
  });

  it('L-19: la que falló no se descarga, aunque necesite otro cargador', () => {
    expect(decide(state({ failed: '1.4.0' }), INSTALLED, published('1.4.0'))).toEqual({ state: state({ failed: '1.4.0' }), download: null });
    expect(decide(state({ failed: '1.4.0' }), INSTALLED, published('1.4.0', OTHER)).state.manual).toBeNull();
  });

  it('L-20: una posterior a la que falló, sí', () => {
    expect(decide(state({ failed: '1.4.0' }), INSTALLED, published('1.4.1')).download).not.toBeNull();
  });

  it('L-22 a L-24: con otra huella no se descarga y se avisa una vez por versión', () => {
    const first = decide(state({ good: '1.3.0' }), INSTALLED, published('1.4.0', OTHER));
    expect(first.download).toBeNull();
    expect(first.state.manual).toBe('1.4.0');
    expect(noticeFor(first.state, false)).toBe('manual');
    const seen = { ...first.state, manualSeen: '1.4.0' };
    expect(noticeFor(decide(seen, INSTALLED, published('1.4.0', OTHER)).state, false)).toBeNull(); // L-23
    expect(seen.manual).toBe('1.4.0');
    const second = decide(seen, INSTALLED, published('1.5.0', OTHER)).state; // L-24
    expect([second.manual, noticeFor(second, false)]).toEqual(['1.5.0', 'manual']);
  });

  it('si coinciden los dos avisos, primero el de la actualización fallida', () => {
    expect(noticeFor(state({ manual: '1.5.0' }), true)).toBe('failed');
  });
});

describe('el cargador está aislado (D-05)', () => {
  it('L-34: ninguna importación sale de su carpeta', () => {
    const dir = resolve(__dirname, '../../src/loader');
    const files = readdirSync(dir);
    expect(files.length).toBeGreaterThan(0);
    files.forEach((name) => {
      const text = readFileSync(resolve(dir, name), 'utf8');
      const paths = (text.match(/(?:\bfrom|\bimport)\s*\(?\s*['"][^'"]+['"]/g) || []).map((m) => m.replace(/^[^'"]*['"]|['"]$/g, ''));
      paths.forEach((path) => expect(path, name).toMatch(/^\.\/[^/]+$/));
    });
  });
});
