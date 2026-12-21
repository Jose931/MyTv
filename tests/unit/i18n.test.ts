import { beforeEach, describe, expect, it } from 'vitest';
import es from '../../src/core/i18n/es.json';
import en from '../../src/core/i18n/en.json';
import { formatDate, formatRating, getLanguage, resetLanguageCache, setLanguage, t } from '../../src/core/i18n';
import { clock } from '../../src/core/text';

function installLocalStorage() {
  const data = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe('i18n', () => {
  beforeEach(() => {
    installLocalStorage();
    resetLanguageCache();
  });

  it('es.json y en.json tienen exactamente las mismas claves', () => {
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
  });

  it('ningún valor está vacío', () => {
    for (const dict of [es, en] as Record<string, string>[]) {
      for (const [k, v] of Object.entries(dict)) {
        expect(v.trim().length, k).toBeGreaterThan(0);
      }
    }
  });

  it('los dos idiomas usan los mismos parámetros {…} en cada clave', () => {
    const params = (s: string) => (s.match(/\{[^}]+\}/g) || []).sort();
    for (const k of Object.keys(es)) {
      expect(params((en as Record<string, string>)[k]), k).toEqual(params((es as Record<string, string>)[k]));
    }
  });

  it('el idioma por defecto es español', () => {
    expect(getLanguage()).toBe('es');
    expect(t('common.accept')).toBe('Aceptar');
  });

  it('t sustituye parámetros', () => {
    expect(t('err.account_expired', { fecha: '01/12/2026' })).toBe('Tu servicio caducó el 01/12/2026');
  });

  it('cambiar de idioma se recuerda', () => {
    setLanguage('en');
    expect(t('common.accept')).toBe('OK');
    resetLanguageCache();
    expect(getLanguage()).toBe('en');
  });

  it('formatDate: dd/mm/aaaa en español y mm/dd/yyyy en inglés', () => {
    const ms = new Date(2026, 11, 1, 12, 0, 0).getTime();
    expect(formatDate(ms)).toBe('01/12/2026');
    setLanguage('en');
    expect(formatDate(ms)).toBe('12/01/2026');
  });

  it('formatRating: un decimal, con coma en español y punto en inglés', () => {
    expect(formatRating(7)).toBe('★ 7,0');
    expect(formatRating(8.14)).toBe('★ 8,1');
    setLanguage('en');
    expect(formatRating(8.1)).toBe('★ 8.1');
    expect(formatRating(10)).toBe('★ 10.0');
  });

  it('los textos nuevos de orden y de episodio están en los dos idiomas', () => {
    ['sort.button', 'sort.title', 'sort.rating', 'sort.yearAsc', 'sort.yearDesc', 'sort.name', 'sort.default', 'player.episodeCode'].forEach((k) => {
      expect((es as Record<string, string>)[k], k).toBeTruthy();
      expect((en as Record<string, string>)[k], k).toBeTruthy();
    });
    expect(t('sort.button', { orden: t('sort.rating') })).toBe('Orden: Valoración');
    setLanguage('en');
    expect(t('sort.button', { orden: t('sort.rating') })).toBe('Sort: Rating');
  });

  it('una clave desconocida devuelve la propia clave', () => {
    expect(t('no.existe')).toBe('no.existe');
  });

  it('clock: mm:ss, y hh:mm:ss a partir de una hora', () => {
    expect(clock(0)).toBe('00:00');
    expect(clock(754)).toBe('12:34');
    expect(clock(4354)).toBe('01:12:34');
  });

  it('clock: un valor negativo o que no es un número es 00:00', () => {
    expect(clock(-5)).toBe('00:00');
    expect(clock(NaN)).toBe('00:00');
  });
});
