import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const { readState, writeState, pickDisplay, parseState } = createRequire(import.meta.url)('../../windows/window-state.js');

// Spec 008, contracts/ventana-windows.md §2 (W-1 a W-9).
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mytv-'));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

let n = 0;
/** Un fichero nuevo en la carpeta temporal, con `content` dentro (o sin crear, si no se pasa). */
function file(content?: string): string {
  const f = path.join(dir, 'window-state-' + n++ + '.json');
  if (content !== undefined) fs.writeFileSync(f, content);
  return f;
}

const FULL_HD = { x: 0, y: 0, width: 1920, height: 1080 };
const primary = { id: 1, bounds: FULL_HD };
const second = { id: 2, bounds: { x: 1920, y: 0, width: 2560, height: 1440 } };

describe('window-state: leer la preferencia de pantalla completa', () => {
  it('W-1: sin fichero, ventana normal', () => {
    expect(readState(file())).toEqual({ fullscreen: false });
  });

  it('W-2: contenido que no es JSON, ventana normal', () => {
    expect(readState(file('{ esto no es JSON'))).toEqual({ fullscreen: false });
  });

  it('W-3: fullscreen que no es true, null, array o texto, ventana normal', () => {
    for (const content of ['{ "fullscreen": "yes" }', '{ "fullscreen": 1 }', 'null', '[]', '"fullscreen"']) {
      expect(readState(file(content)), content).toEqual({ fullscreen: false });
    }
  });

  it('W-4: pantalla completa con su monitor, tal cual', () => {
    const state = { fullscreen: true, display: FULL_HD };
    expect(readState(file(JSON.stringify(state)))).toEqual(state);
  });

  it('W-5: monitor con un campo que no es un número o que falta, pantalla completa sin monitor', () => {
    const bad = [
      { x: 0, y: 0, width: '1920', height: 1080 },
      { x: 0, y: 0, width: 1920 },
      { x: 0, y: null, width: 1920, height: 1080 },
      'monitor',
    ];
    for (const display of bad) {
      expect(readState(file(JSON.stringify({ fullscreen: true, display }))), JSON.stringify(display)).toEqual({ fullscreen: true });
    }
    expect(parseState({ fullscreen: true, display: { x: 0, y: 0, width: Infinity, height: 1080 } })).toEqual({ fullscreen: true });
  });

  it('W-6: lo que se escribe es lo que se lee', () => {
    const f = file();
    writeState(f, { fullscreen: true, display: second.bounds });
    expect(readState(f)).toEqual({ fullscreen: true, display: second.bounds });
    writeState(f, { fullscreen: false });
    expect(readState(f)).toEqual({ fullscreen: false });
  });

  it('si no se puede escribir, no lanza', () => {
    expect(() => writeState(path.join(dir, 'no-existe', 'window-state.json'), { fullscreen: true })).not.toThrow();
  });
});

describe('window-state: en qué monitor abrir', () => {
  it('W-7: el centro guardado cae en el segundo monitor', () => {
    expect(pickDisplay({ x: 2000, y: 100, width: 2560, height: 1440 }, [primary, second], primary)).toBe(second);
  });

  it('W-8: el monitor guardado ya no está conectado, el principal', () => {
    expect(pickDisplay({ x: 5000, y: 0, width: 1920, height: 1080 }, [primary], primary)).toBe(primary);
  });

  it('W-9: sin monitor guardado, el principal', () => {
    expect(pickDisplay(undefined, [primary, second], primary)).toBe(primary);
  });
});
