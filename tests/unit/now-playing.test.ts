import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetLanguageCache, setLanguage } from '../../src/core/i18n';
import { episodeTitle, nowPlayingTitle } from '../../src/core/now-playing';
import type { Episode } from '../../src/core/types';

beforeEach(() => {
  const data = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
  };
  resetLanguageCache();
});
afterEach(() => setLanguage('es'));

describe('episodeTitle (research D-11)', () => {
  const cases: Array<[string, string | null]> = [
    ['Trinity (2026) 1080p S01E01', null],
    ['Veep 1080p - S01E02 - Yogur helado', 'Yogur helado'],
    ['Copia de Las Voces De Auschwitz - S01E01 - La Persécution [1080p TV h264]', 'La Persécution'],
    ['Faraones - S01E01 - Episodio 1 [1080p WEB-DL]', null],
    ['Wataha 720p - S01E01 - Episodio 1', null],
    ['Show - s02e05: Halloween', 'Halloween'],
    ['S1 E2', null],
    ['Doble agente', 'Doble agente'],
    ['En el corredor de la muerte(720p_x264) - S01E01 - 1993-1994', '1993-1994'],
    ['', null],
  ];
  cases.forEach(([raw, out]) => it(JSON.stringify(raw), () => expect(episodeTitle(raw)).toBe(out)));
});

describe('nowPlayingTitle', () => {
  const ep = (title: string): Episode => ({ id: '1', seriesId: 's', season: 2, number: 5, title, durationSec: null, ext: 'mkv' });

  it('película: su nombre', () => {
    expect(nowPlayingTitle({ kind: 'movie', title: 'Harry Potter y la piedra filosofal (2001) 1080p' })).toBe(
      'Harry Potter y la piedra filosofal (2001) 1080p',
    );
  });

  it('episodio con título', () => {
    expect(nowPlayingTitle({ kind: 'episode', seriesTitle: 'The Office', episode: ep('The Office - S02E05 - Halloween') })).toBe(
      'The Office · T2 E5 · Halloween',
    );
  });

  it('episodio sin título', () => {
    expect(nowPlayingTitle({ kind: 'episode', seriesTitle: 'The Office', episode: ep('The Office S02E05') })).toBe('The Office · T2 E5');
  });

  it('episodio sin nombre de serie: nada', () => {
    expect(nowPlayingTitle({ kind: 'episode', episode: ep('x S02E05 - Algo') })).toBe('');
    expect(nowPlayingTitle({ kind: 'episode', seriesTitle: 'Serie' })).toBe('');
  });

  it('película sin título: nada', () => {
    expect(nowPlayingTitle({ kind: 'movie' })).toBe('');
  });

  it('en inglés', () => {
    setLanguage('en');
    expect(nowPlayingTitle({ kind: 'episode', seriesTitle: 'The Office', episode: ep('The Office - S02E05 - Halloween') })).toBe(
      'The Office · S2 E5 · Halloween',
    );
  });
});
