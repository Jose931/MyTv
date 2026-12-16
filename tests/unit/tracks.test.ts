import { describe, expect, it } from 'vitest';
import { describeTrack, findTrack, mergeChoice } from '../../src/core/tracks';
import type { TracksChoice } from '../../src/core/types';
import type { Track } from '../../src/platform/types';

function tracks(...langs: Array<string | null>): Track[] {
  return langs.map((language, i) => ({ id: String(i + 1), label: 'x', language, selected: false }));
}

describe('describeTrack', () => {
  it('guarda el idioma unificado y la posición entre las de ese idioma', () => {
    const list = tracks('eng', 'spa', 'es-ES');
    expect(describeTrack(list, '2')).toEqual({ lang: 'es', pos: 0 });
    expect(describeTrack(list, '3')).toEqual({ lang: 'es', pos: 1 });
  });

  it('sin idioma, la posición en la lista completa', () => {
    expect(describeTrack(tracks('eng', null, 'und'), '3')).toEqual({ lang: null, pos: 2 });
  });

  it('una pista que no está → null', () => {
    expect(describeTrack(tracks('eng'), '9')).toBeNull();
  });
});

describe('findTrack (data-model §3)', () => {
  it('sin elección se queda la de por defecto', () => {
    expect(findTrack(tracks('eng', 'spa'), null)).toBeUndefined();
    expect(findTrack(tracks('eng', 'spa'), undefined)).toBeUndefined();
  });

  it("'off' quita los subtítulos", () => {
    expect(findTrack(tracks('spa'), 'off')).toBeNull();
    expect(findTrack([], 'off')).toBeNull();
  });

  it('con idioma: la de esa posición entre las de ese idioma, la primera si no hay tantas, o la de por defecto', () => {
    const list = tracks('eng', 'spa', 'spa');
    expect(findTrack(list, { lang: 'es', pos: 1 })).toBe('3');
    expect(findTrack(list, { lang: 'es', pos: 5 })).toBe('2');
    expect(findTrack(list, { lang: 'fr', pos: 0 })).toBeUndefined();
  });

  it('sin idioma: la de esa posición si tampoco lo indica', () => {
    const list = tracks('eng', null, 'und');
    expect(findTrack(list, { lang: null, pos: 2 })).toBe('3');
    expect(findTrack(list, { lang: null, pos: 0 })).toBeUndefined();
    expect(findTrack(list, { lang: null, pos: 7 })).toBeUndefined();
  });
});

describe('mergeChoice (data-model §2)', () => {
  const audio = tracks('eng', 'spa');
  const text = tracks('eng');
  const saved: TracksChoice = { audio: { lang: 'en', pos: 0 }, text: { lang: 'es', pos: 0 } };

  it('lo que el usuario ha cambiado se guarda tal como lo marca', () => {
    expect(mergeChoice(saved, { tracks: audio, before: '1', after: '2' }, { tracks: text, before: '1', after: null })).toEqual({
      audio: { lang: 'es', pos: 0 },
      text: 'off',
    });
  });

  it('cambiar solo el audio no borra los subtítulos recordados que este capítulo no tiene (research D-09)', () => {
    expect(mergeChoice(saved, { tracks: audio, before: '1', after: '2' }, { tracks: text, before: null, after: null })).toEqual({
      audio: { lang: 'es', pos: 0 },
      text: { lang: 'es', pos: 0 },
    });
  });

  it('sin cambios y sin nada recordado, se guarda lo marcado', () => {
    expect(mergeChoice(undefined, { tracks: audio, before: '1', after: '1' }, { tracks: text, before: null, after: null })).toEqual({
      audio: { lang: 'en', pos: 0 },
      text: 'off',
    });
  });

  it('una columna vacía conserva lo recordado o queda sin elección', () => {
    const empty = { tracks: [], before: null, after: null };
    expect(mergeChoice(saved, empty, empty)).toEqual(saved);
    expect(mergeChoice(undefined, empty, empty)).toEqual({ audio: null, text: null });
  });
});
