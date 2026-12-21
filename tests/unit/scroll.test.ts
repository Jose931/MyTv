import { describe, expect, it } from 'vitest';
import { clampScroll, pageStep } from '../../src/app/nav/scroll';

// Spec 008, contracts/raton-windows.md §10 (S-1 a S-5).
describe('scroll: desplazamiento con la rueda y las flechas ‹ ›', () => {
  it('S-1: no baja de 0', () => {
    expect(clampScroll(-50, 2000, 860)).toBe(0);
  });

  it('S-2: no pasa del final (contenido − vista)', () => {
    expect(clampScroll(5000, 2000, 860)).toBe(1140);
  });

  it('S-3: si el contenido cabe, siempre 0', () => {
    expect(clampScroll(300, 500, 860)).toBe(0);
  });

  it('S-4: el paso de las flechas son las carátulas enteras que caben', () => {
    expect(pageStep(1712, 244)).toBe(1708);
  });

  it('S-5: una fila de 50 carátulas se recorre en 7 pasos (SC-009)', () => {
    const view = 1712;
    const content = 49 * 244 + 220;
    const max = content - view;
    expect(max).toBe(10464);
    const step = pageStep(view, 244);
    let off = 0;
    let steps = 0;
    while (off < max) {
      off = clampScroll(off + step, content, view);
      steps++;
    }
    expect(steps).toBe(7);
    expect(off).toBe(max);
  });
});
