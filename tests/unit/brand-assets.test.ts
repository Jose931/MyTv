import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Lee los ficheros del repositorio sin compilar (contracts/marca.md §6).
const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (path: string) => readFileSync(root + path);

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Medidas y tipo de color de la cabecera IHDR de un PNG. */
function pngInfo(buffer: Buffer): { width: number; height: number; colorType: number } {
  expect(buffer.subarray(0, 8).equals(SIGNATURE)).toBe(true);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20), colorType: buffer[25] };
}

describe('imágenes de marca (spec 009, contracts/marca.md §6)', () => {
  it('A-01: webos/icon.png mide 80×80 y tiene canal alfa', () => {
    expect(pngInfo(read('webos/icon.png'))).toEqual({ width: 80, height: 80, colorType: 6 });
  });

  it('A-02: webos/largeIcon.png mide 130×130 y tiene canal alfa', () => {
    expect(pngInfo(read('webos/largeIcon.png'))).toEqual({ width: 130, height: 130, colorType: 6 });
  });

  it('A-03: el logotipo sin recuadro existe, tiene canal alfa y mide al menos 224 px de alto', () => {
    const info = pngInfo(read('assets/logo/mytv-logo-dark-transparent.png'));
    expect(info.colorType).toBe(6);
    expect(info.height).toBeGreaterThanOrEqual(224);
  });

  it('A-04: appinfo.json lleva iconColor y apunta a los dos iconos', () => {
    const info = JSON.parse(read('webos/appinfo.json').toString('utf8'));
    expect(info.iconColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(info.icon).toBe('icon.png');
    expect(info.largeIcon).toBe('largeIcon.png');
  });
});
