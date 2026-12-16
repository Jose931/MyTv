import { describe, expect, it } from 'vitest';
import { buttonAt, resolveMoments } from '../../src/core/moments';

// contracts/momentos.md §6, casos sin datos.
describe('resolveMoments sin datos', () => {
  it('M-07: a falta de 60 segundos sale "siguiente", sin introducción', () => {
    expect(resolveMoments(null, 2700, true)).toEqual({ intro: null, nextFromSec: 2640 });
  });

  it('M-08: sin duración no hay momento', () => {
    expect(resolveMoments(null, null, true)).toEqual({ intro: null, nextFromSec: null });
    expect(resolveMoments(null, 0, true).nextFromSec).toBeNull();
  });

  it('sin episodio siguiente no hay botón', () => {
    expect(resolveMoments(null, 2700, false).nextFromSec).toBeNull();
  });

  it('en un vídeo de menos de 60 segundos, desde el principio', () => {
    expect(resolveMoments(null, 45, true).nextFromSec).toBe(0);
  });
});

describe('buttonAt', () => {
  const moments = { intro: null, nextFromSec: 2640 };

  it('antes del momento no hay botón; justo en él y después, "siguiente"', () => {
    expect(buttonAt(moments, 2639.9, false)).toBeNull();
    expect(buttonAt(moments, 2640, false)).toBe('next');
    expect(buttonAt(moments, 2699, false)).toBe('next');
  });

  it('sin momento no hay botón', () => {
    expect(buttonAt({ intro: null, nextFromSec: null }, 100, false)).toBeNull();
  });
});
