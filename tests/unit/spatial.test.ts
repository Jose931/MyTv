import { beforeEach, describe, expect, it, vi } from 'vitest';
import { spatial } from '../../src/app/nav/spatial';

/** Zona de un solo elemento que recuerda si está pintada con el foco. */
function zone(id: string) {
  const z = { rows: 1, focused: false, off: () => {} };
  z.off = spatial.register({
    id, el: () => null, rows: () => z.rows, cols: () => 1,
    onFocus: () => void (z.focused = true), onBlur: () => void (z.focused = false), onSelect: () => {},
  });
  return z;
}

beforeEach(() => {
  (globalThis as any).window = globalThis;
  vi.useFakeTimers();
});

describe('foco', () => {
  it('una zona que se queda sin elementos deja de pintarse al pasar el foco a otra', () => {
    const name = zone('name');
    const button = zone('button');
    vi.runAllTimers();
    spatial.focusZone('button');
    expect([name.focused, button.focused]).toEqual([false, true]);
    button.rows = 0; // p. ej. botones desactivados mientras se guarda
    spatial.refresh();
    vi.runAllTimers();
    expect([name.focused, button.focused]).toEqual([true, false]);
    button.rows = 1;
    spatial.refresh();
    vi.runAllTimers();
    expect([name.focused, button.focused]).toEqual([true, false]);
    name.off();
    button.off();
  });
});

/** Zona de filas × columnas que apunta cada aviso de foco: [fila, columna, byMouse]. */
function tracked(id: string, rows: number, cols: number) {
  const calls: Array<[number, number, boolean | undefined]> = [];
  const off = spatial.register({
    id, el: () => null, rows: () => rows, cols: () => cols,
    onFocus: (row, col, byMouse) => void calls.push([row, col, byMouse]), onBlur: () => {}, onSelect: () => {},
  });
  return { calls, off };
}

// Spec 008, contracts/raton-windows.md §10 (SP-1 a SP-4).
describe('foco por clic y reveal (spec 008)', () => {
  it('SP-1: reveal vuelve a avisar del foco sin moverlo', () => {
    const z = tracked('z', 1, 5);
    vi.runAllTimers();
    spatial.focusZone('z', 0, 2);
    expect(z.calls[z.calls.length - 1]).toEqual([0, 2, false]);
    const before = z.calls.length;
    expect(spatial.reveal()).toBe(true);
    expect(z.calls.length).toBe(before + 1);
    expect(z.calls[z.calls.length - 1]).toEqual([0, 2, false]);
    expect(spatial.snapshot()).toEqual({ zoneId: 'z', row: 0, col: 2 });
    z.off();
  });

  it('SP-2 y SP-3: el clic marca el foco con byMouse; la flecha siguiente, no', () => {
    const z = tracked('z', 2, 6);
    vi.runAllTimers();
    spatial.focusZone('z', 1, 3, true);
    expect(z.calls[z.calls.length - 1]).toEqual([1, 3, true]);
    spatial.move('right');
    expect(z.calls[z.calls.length - 1]).toEqual([1, 4, false]);
    z.off();
  });

  it('SP-4: reveal sin foco pone el foco automático en la primera zona disponible', () => {
    vi.runAllTimers();
    expect(spatial.snapshot()).toBe(null);
    const a = tracked('a', 1, 3);
    const b = tracked('b', 1, 3);
    expect(spatial.reveal()).toBe(true);
    expect(a.calls).toEqual([[0, 0, false]]);
    expect(b.calls).toEqual([]);
    a.off();
    b.off();
  });
});
