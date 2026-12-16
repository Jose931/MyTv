import { describe, expect, it } from 'vitest';
import { buttonAt, getRawMoments, resolveMoments } from '../../src/core/moments';
import { HttpError } from '../../src/platform/types';
import type { Platform } from '../../src/platform/types';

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

// contracts/momentos.md §2 (respuesta de ejemplo).
const RESPONSE = {
  tvdb_id: 81189,
  type: 'tv',
  season: 1,
  episode: 2,
  group_duration_ms: 2901000,
  intro: [{ start_ms: 314499, end_ms: 331126, confidence: 0.85, submission_count: 31 }],
  credits: [{ start_ms: 2848809, end_ms: null, confidence: 0.7, submission_count: 20 }],
};

function platformThat(answer: () => Promise<string>) {
  const urls: string[] = [];
  const platform = {
    getText: (url: string) => {
      urls.push(url);
      return answer();
    },
  } as unknown as Platform;
  return { platform, urls };
}
const json = (body: unknown) => platformThat(() => Promise.resolve(JSON.stringify(body)));

let nextId = 0;
/** Cada prueba pide una serie distinta: las respuestas se recuerdan. */
const freshId = () => String(++nextId);

async function moments(body: unknown, duration: number | null, hasNext = true) {
  const { platform } = json(body);
  return resolveMoments(await getRawMoments(platform, freshId(), 1, 2), duration, hasNext);
}

describe('momentos con datos (contracts/momentos.md §6)', () => {
  it('M-01: introducción y créditos', async () => {
    const m = await moments(RESPONSE, 2880);
    expect(m.intro).toEqual({ startSec: 314.499, endSec: 331.126 });
    expect(m.nextFromSec).toBe(2848.809);
  });

  it('M-02: sin episodio siguiente, solo la introducción', async () => {
    const m = await moments(RESPONSE, 2880, false);
    expect(m.intro).not.toBeNull();
    expect(m.nextFromSec).toBeNull();
  });

  it('M-03: con datos de un vídeo de otra duración se descartan', async () => {
    expect(await moments({ ...RESPONSE, group_duration_ms: 2545000 }, 4200)).toEqual({ intro: null, nextFromSec: 4140 });
  });

  it('M-04: unos créditos al principio se ignoran', async () => {
    const m = await moments({ credits: [{ start_ms: 0, end_ms: 50000 }, { start_ms: 40000 }, { start_ms: 2769000 }] }, 2900);
    expect(m.nextFromSec).toBe(2769);
  });

  it('M-05: un inicio vacío es desde el principio', async () => {
    expect((await moments({ intro: [{ start_ms: null, end_ms: 14600 }] }, 2700)).intro).toEqual({ startSec: 0, endSec: 14.6 });
  });

  it('M-06: una introducción sin final, o que acaba después del vídeo, no vale', async () => {
    expect((await moments({ intro: [{ start_ms: 1000, end_ms: 0 }] }, 2700)).intro).toBeNull();
    expect((await moments({ intro: [{ start_ms: 1000, end_ms: 2800000 }] }, 2700)).intro).toBeNull();
    expect((await moments({ intro: [{ start_ms: 2000000, end_ms: 2100000 }] }, 2700)).intro).toBeNull();
  });

  it('M-09: sin duración valen los créditos', async () => {
    expect((await moments(RESPONSE, null)).nextFromSec).toBe(2848.809);
  });

  it('campos que faltan, son 0 o no son números', async () => {
    const m = await moments({ group_duration_ms: 'x', intro: [{ start_ms: 1000 }, { start_ms: 'a', end_ms: 'b' }], credits: [{ start_ms: 'x' }, {}] }, 2700);
    expect(m).toEqual({ intro: null, nextFromSec: 2640 });
  });
});

describe('botón en la introducción', () => {
  const m = { intro: { startSec: 30, endSec: 90 }, nextFromSec: 80 };

  it('M-10: recién saltada no sale; si no, "saltar"', () => {
    const only = { ...m, nextFromSec: null };
    expect(buttonAt(only, 40, false)).toBe('intro');
    expect(buttonAt(only, 40, true)).toBeNull();
    expect(buttonAt(only, 90, false)).toBeNull();
  });

  it('pasado el momento del siguiente capítulo, gana "siguiente"', () => {
    expect(buttonAt(m, 85, false)).toBe('next');
  });
});

describe('getRawMoments', () => {
  it('M-11: dos peticiones del mismo episodio hacen una sola consulta', async () => {
    const { platform, urls } = json(RESPONSE);
    const id = freshId();
    await Promise.all([getRawMoments(platform, id, 1, 2), getRawMoments(platform, id, 1, 2)]);
    await getRawMoments(platform, id, 1, 2);
    expect(urls).toHaveLength(1);
  });

  it.each([
    ['sin conexión', () => Promise.reject(new HttpError('offline'))],
    ['límite superado', () => Promise.reject(new HttpError('http', 429))],
    ['error del servidor', () => Promise.reject(new HttpError('http', 503))],
    ['texto que no es JSON', () => Promise.resolve('<html>')],
  ])('M-12: %s → sin datos, y se vuelve a pedir', async (_name, answer) => {
    const { platform, urls } = platformThat(answer as () => Promise<string>);
    const id = freshId();
    expect(await getRawMoments(platform, id, 1, 2)).toBeNull();
    await getRawMoments(platform, id, 1, 2);
    expect(urls).toHaveLength(2);
  });

  it('un 404 se recuerda', async () => {
    const { platform, urls } = platformThat(() => Promise.reject(new HttpError('http', 404)));
    const id = freshId();
    expect(await getRawMoments(platform, id, 1, 2)).toBeNull();
    await getRawMoments(platform, id, 1, 2);
    expect(urls).toHaveLength(1);
  });

  it('M-13: en la dirección solo van los cuatro parámetros', async () => {
    const { platform, urls } = json(RESPONSE);
    await getRawMoments(platform, '1396', 3, 7);
    expect(urls).toEqual(['http://intro.test/v4/media?tmdb_id=1396&season=3&episode=7&details=true']);
  });
});
