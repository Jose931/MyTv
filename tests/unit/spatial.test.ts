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
