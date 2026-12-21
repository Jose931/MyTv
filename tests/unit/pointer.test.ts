import { describe, expect, it } from 'vitest';
import { createPointerState } from '../../src/app/nav/pointer';

// Spec 008, contracts/raton-windows.md §10 (P-1 a P-6).
/** Estado de Windows con el ratón ya visto en (0, 0): el primer aviso solo apunta la posición. */
function desktop() {
  const s = createPointerState(true);
  s.move(0, 0);
  return s;
}

describe('pointer: modo ratón y modo teclado', () => {
  it('P-1: al abrir la app, modo teclado', () => {
    const s = createPointerState(true);
    expect(s.mouseMode()).toBe(false);
    expect(s.desktopMouse()).toBe(true);
  });

  it('el primer aviso de movimiento solo dice dónde está el ratón (abrir la app bajo un ratón quieto)', () => {
    const s = createPointerState(true);
    s.move(10, 10);
    expect(s.mouseMode()).toBe(false);
  });

  it('P-2: mover el ratón pasa a modo ratón', () => {
    const s = desktop();
    s.move(10, 10);
    expect(s.mouseMode()).toBe(true);
  });

  it('P-3: una flecha vuelve al modo teclado; solo la primera dice que venía del ratón', () => {
    const s = desktop();
    s.move(10, 10);
    expect(s.arrow()).toBe(true);
    expect(s.mouseMode()).toBe(false);
    expect(s.arrow()).toBe(false);
  });

  it('P-4: un aviso de movimiento en el mismo sitio no cuenta', () => {
    const s = desktop();
    s.move(10, 10);
    s.arrow();
    s.move(10, 10);
    expect(s.mouseMode()).toBe(false);
    s.move(11, 10);
    expect(s.mouseMode()).toBe(true);
  });

  it('P-5: en el reproductor no hay modo ratón; al salir, vuelve el de antes', () => {
    const s = desktop();
    s.move(10, 10);
    s.setPlayer(true);
    expect(s.mouseMode()).toBe(false);
    expect(s.desktopMouse()).toBe(false);
    // La primera flecha en el reproductor se atiende como siempre.
    s.setPlayer(false);
    expect(s.mouseMode()).toBe(true);
    expect(s.desktopMouse()).toBe(true);
    s.setPlayer(true);
    expect(s.arrow()).toBe(false);
  });

  it('P-6: en la TV, nunca', () => {
    const s = createPointerState(false);
    s.move(0, 0);
    s.move(10, 10);
    expect(s.desktopMouse()).toBe(false);
    expect(s.mouseMode()).toBe(false);
    expect(s.arrow()).toBe(false);
  });
});
