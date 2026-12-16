import { describe, expect, it } from 'vitest';
import { centerCrop, isAvatarFile } from '../../src/app/components/avatar-image';

const MB = 1024 * 1024;

describe('isAvatarFile (FR-022)', () => {
  it('admite JPG, PNG y WebP de hasta 5 MB', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp']) {
      expect(isAvatarFile({ type, size: 1 })).toBe(true);
      expect(isAvatarFile({ type, size: 5 * MB })).toBe(true);
    }
  });

  it('rechaza los demás tipos, los archivos vacíos y los de más de 5 MB', () => {
    for (const type of ['application/pdf', 'image/gif', 'image/svg+xml', 'text/plain', '']) {
      expect(isAvatarFile({ type, size: 1000 })).toBe(false);
    }
    expect(isAvatarFile({ type: 'image/jpeg', size: 0 })).toBe(false);
    expect(isAvatarFile({ type: 'image/jpeg', size: 5 * MB + 1 })).toBe(false);
  });
});

describe('centerCrop: el cuadrado más grande, centrado', () => {
  it('apaisada: quita lo mismo de la izquierda que de la derecha', () => {
    expect(centerCrop(4000, 3000)).toEqual({ x: 500, y: 0, size: 3000 });
  });

  it('vertical: quita lo mismo de arriba que de abajo', () => {
    expect(centerCrop(1080, 1920)).toEqual({ x: 0, y: 420, size: 1080 });
  });

  it('cuadrada: entera, aunque sea pequeña', () => {
    expect(centerCrop(64, 64)).toEqual({ x: 0, y: 0, size: 64 });
  });

  it('con un número impar de píxeles sobrantes no se sale de la imagen', () => {
    expect(centerCrop(101, 100)).toEqual({ x: 0, y: 0, size: 100 });
  });
});
