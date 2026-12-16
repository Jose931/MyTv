// Momentos de un episodio: desde cuándo se ofrece el siguiente capítulo y dónde está la introducción
// (spec 005, data-model §4 y contracts/momentos.md). De momento no hay datos de la introducción ni de los
// créditos: llegan con la historia 7.

/** Antes del final, cuando no se sabe cuándo empiezan los créditos. */
const NEXT_BEFORE_END_SEC = 60;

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

/** Aplica las reglas de data-model §4. `raw` en null significa "sin datos". */
export function resolveMoments(raw: RawMoments | null, durationSec: number | null, hasNext: boolean): Moments {
  void raw;
  const duration = durationSec && durationSec > 0 ? durationSec : null;
  return {
    intro: null,
    nextFromSec: hasNext && duration !== null ? Math.max(0, duration - NEXT_BEFORE_END_SEC) : null,
  };
}

/** Botón que toca en esa posición. */
export function buttonAt(moments: Moments, positionSec: number, introSkipped: boolean): 'next' | 'intro' | null {
  if (moments.nextFromSec !== null && positionSec >= moments.nextFromSec) return 'next';
  const intro = moments.intro;
  if (intro && !introSkipped && positionSec >= intro.startSec && positionSec < intro.endSec) return 'intro';
  return null;
}
