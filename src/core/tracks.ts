// Audio y subtítulos recordados (spec 005, data-model §2 y §3).
import type { Track } from '../platform/types';
import { languageCode } from './i18n';
import type { TrackChoice, TracksChoice } from './types';

/** La elección que corresponde a la pista `id` de la lista. */
export function describeTrack(tracks: Track[], id: string): TrackChoice | null {
  const index = tracks.map((x) => x.id).indexOf(id);
  if (index < 0) return null;
  const lang = languageCode(tracks[index].language);
  // Sin idioma cuenta la posición en la lista completa; con idioma, entre las de ese idioma.
  const pos = lang === null ? index : tracks.slice(0, index).filter((x) => languageCode(x.language) === lang).length;
  return { lang, pos };
}

/**
 * La pista recordada en este vídeo: su identificador; `null`, quitar los subtítulos (igual que en
 * `selectText`); `undefined`, se queda la de por defecto y no se toca nada.
 */
export function findTrack(tracks: Track[], choice: TrackChoice | 'off' | null | undefined): string | null | undefined {
  if (choice === 'off') return null;
  if (!choice) return undefined;
  if (choice.lang === null) {
    const track = tracks[choice.pos];
    return track && languageCode(track.language) === null ? track.id : undefined;
  }
  const same = tracks.filter((x) => languageCode(x.language) === choice.lang);
  const found = same[choice.pos] || same[0];
  return found ? found.id : undefined;
}

/** Una columna de la ventana: sus pistas y la marca al abrirla y al pulsar Aceptar. */
export interface ColumnMarks {
  tracks: Track[];
  before: string | null;
  after: string | null;
}

function decide<T>(column: ColumnMarks, saved: T | null, marked: () => T | null): T | null {
  if (column.tracks.length === 0) return saved;
  if (column.after === column.before && saved !== null) return saved;
  const value = marked();
  return value !== null ? value : saved;
}

/** Lo que se recuerda al pulsar Aceptar: cada columna por separado. En subtítulos, sin marca = "Desactivados". */
export function mergeChoice(saved: TracksChoice | null | undefined, audio: ColumnMarks, text: ColumnMarks): TracksChoice {
  return {
    audio: decide<TrackChoice>(audio, saved ? saved.audio : null, () => (audio.after === null ? null : describeTrack(audio.tracks, audio.after))),
    text: decide<TrackChoice | 'off'>(text, saved ? saved.text : null, () => (text.after === null ? 'off' : describeTrack(text.tracks, text.after))),
  };
}
