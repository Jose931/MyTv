// Momentos de un episodio: desde cuándo se ofrece el siguiente capítulo y dónde está la introducción
// (spec 005, data-model §4 y contracts/momentos.md). Los datos son de TheIntroDB, cuando los tiene.
import { HttpError } from '../platform/types';
import type { Platform } from '../platform/types';

/** Antes del final, cuando no se sabe cuándo empiezan los créditos. */
const NEXT_BEFORE_END_SEC = 60;
/** Diferencia de duración a partir de la cual los datos son de otro vídeo (research D-06). */
const MAX_DIFFERENCE_SEC = 60;

/** Lo que se sabe de un episodio por la base de datos pública. */
export interface RawMoments {
  intro: Array<{ startSec: number; endSec: number }>;
  credits: Array<{ startSec: number }>;
  /** Duración del vídeo con el que se tomaron. */
  baseSec: number | null;
}

export interface Moments {
  intro: { startSec: number; endSec: number } | null;
  /** Desde cuándo sale "Ver siguiente capítulo". */
  nextFromSec: number | null;
}

// ---------- consulta ----------

const num = (v: unknown): number => (typeof v === 'number' && isFinite(v) && v > 0 ? v : 0);
const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);

/** De milisegundos a segundos. Un tramo sin el dato imprescindible no vale. */
function parse(body: any): RawMoments {
  return {
    // Un inicio vacío es desde el principio.
    intro: list(body && body.intro)
      .filter((x) => num(x && x.end_ms) > 0)
      .map((x) => ({ startSec: num(x.start_ms) / 1000, endSec: num(x.end_ms) / 1000 })),
    credits: list(body && body.credits)
      .filter((x) => num(x && x.start_ms) > 0)
      .map((x) => ({ startSec: num(x.start_ms) / 1000 })),
    baseSec: num(body && body.group_duration_ms) / 1000 || null,
  };
}

// Respuestas y 404, hasta cerrar la app. También la consulta en curso, para no repetirla.
const cache: Record<string, Promise<RawMoments | null>> = {};

/**
 * Datos del episodio, o null si no hay. No falla nunca: ni avisa, ni reintenta, ni lo anota. A la base de
 * datos solo se le envían el identificador de la serie, la temporada y el número (FR-024).
 */
export function getRawMoments(platform: Platform, tmdbId: string, season: number, episode: number): Promise<RawMoments | null> {
  const url =
    __INTRO_URL__ + '/media?tmdb_id=' + encodeURIComponent(tmdbId) + '&season=' + season + '&episode=' + episode + '&details=true';
  if (url in cache) return cache[url];
  const request = platform
    .getText(url)
    .then((text): RawMoments | null => parse(JSON.parse(text)))
    .catch((e: unknown): null => {
      // Sin datos de ese episodio, se recuerda; cualquier otro fallo se vuelve a intentar al reproducirlo.
      if (!(e instanceof HttpError && e.status === 404)) delete cache[url];
      return null;
    });
  cache[url] = request;
  return request;
}

// ---------- reglas ----------

/** Aplica las reglas de data-model §4. `raw` en null significa "sin datos". */
export function resolveMoments(raw: RawMoments | null, durationSec: number | null, hasNext: boolean): Moments {
  const duration = durationSec && durationSec > 0 ? durationSec : null;
  const otherVideo = !!raw && raw.baseSec !== null && duration !== null && Math.abs(raw.baseSec - duration) > MAX_DIFFERENCE_SEC;
  const data = otherVideo ? null : raw;

  // La introducción, en la primera mitad; los créditos, en la segunda. Sin duración no se comparan.
  const intro =
    (data &&
      data.intro.filter(
        (x) => x.startSec >= 0 && x.startSec < x.endSec && (duration === null || (x.startSec < duration / 2 && x.endSec < duration)),
      )[0]) ||
    null;
  const credits =
    (data && data.credits.filter((x) => duration === null || (x.startSec >= duration / 2 && x.startSec < duration))[0]) || null;

  let nextFromSec: number | null = null;
  if (hasNext) {
    if (credits) nextFromSec = credits.startSec;
    else if (duration !== null) nextFromSec = Math.max(0, duration - NEXT_BEFORE_END_SEC);
  }
  return { intro, nextFromSec };
}

/** Botón que toca en esa posición. */
export function buttonAt(moments: Moments, positionSec: number, introSkipped: boolean): 'next' | 'intro' | null {
  if (moments.nextFromSec !== null && positionSec >= moments.nextFromSec) return 'next';
  const intro = moments.intro;
  if (intro && !introSkipped && positionSec >= intro.startSec && positionSec < intro.endSec) return 'intro';
  return null;
}
