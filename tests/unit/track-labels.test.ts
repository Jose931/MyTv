import { beforeEach, describe, expect, it } from 'vitest';
import { resetLanguageCache, setLanguage, trackLabel } from '../../src/core/i18n';

function installLocalStorage() {
  const data = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe('trackLabel', () => {
  beforeEach(() => {
    installLocalStorage();
    resetLanguageCache();
  });

  it('nombra el idioma en el idioma de la app (español)', () => {
    expect(trackLabel('eng', 0)).toBe('Inglés');
    expect(trackLabel('en', 0)).toBe('Inglés');
    expect(trackLabel('spa', 1)).toBe('Español');
    expect(trackLabel('es', 1)).toBe('Español');
  });

  it('nombra el idioma en inglés cuando la app está en inglés', () => {
    setLanguage('en');
    expect(trackLabel('eng', 0)).toBe('English');
    expect(trackLabel('spa', 0)).toBe('Spanish');
  });

  it('admite variantes regionales', () => {
    expect(trackLabel('es-ES', 0)).toBe('Español');
  });

  it('sin idioma o desconocido → "Pista N"', () => {
    expect(trackLabel(null, 0)).toBe('Pista 1');
    expect(trackLabel(undefined, 1)).toBe('Pista 2');
    expect(trackLabel('xx', 2)).toBe('Pista 3');
    setLanguage('en');
    expect(trackLabel(null, 0)).toBe('Track 1');
  });
});
