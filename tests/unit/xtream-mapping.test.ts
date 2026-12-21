import { describe, expect, it } from 'vitest';
import { mapCategories, mapLive, mapMovies, mapSeries, parseAccountInfo } from '../../src/core/xtream';

const NOW = Date.UTC(2026, 11, 9, 12);
const future = String(Math.floor((NOW + 30 * 86400000) / 1000));
const past = String(Math.floor(Date.UTC(2026, 11, 1, 12) / 1000));

function acc(user: Record<string, unknown>) {
  return { user_info: { auth: 1, status: 'Active', exp_date: future, max_connections: '2', active_cons: '1', allowed_output_formats: ['m3u8', 'ts'], ...user } };
}

describe('parseAccountInfo', () => {
  it('auth = 0, cuerpo vacío o [] → bad_credentials', () => {
    expect(parseAccountInfo({ user_info: { auth: 0 } }, NOW).status).toBe('bad_credentials');
    expect(parseAccountInfo(null, NOW).status).toBe('bad_credentials');
    expect(parseAccountInfo([], NOW).status).toBe('bad_credentials');
    expect(parseAccountInfo({}, NOW).status).toBe('bad_credentials');
  });
  it('activa', () => {
    const a = parseAccountInfo(acc({}), NOW);
    expect(a.status).toBe('active');
    expect(a.maxConnections).toBe(2);
    expect(a.activeCons).toBe(1);
    expect(a.expiresAt).toBe(Number(future) * 1000);
  });
  it('status Expired o exp_date pasado → expired', () => {
    expect(parseAccountInfo(acc({ status: 'Expired' }), NOW).status).toBe('expired');
    const a = parseAccountInfo(acc({ exp_date: past }), NOW);
    expect(a.status).toBe('expired');
    expect(a.expiresAt).toBe(Number(past) * 1000);
  });
  it('Banned / Disabled / otro → rejected', () => {
    expect(parseAccountInfo(acc({ status: 'Banned' }), NOW).status).toBe('rejected');
    expect(parseAccountInfo(acc({ status: 'Disabled' }), NOW).status).toBe('rejected');
    expect(parseAccountInfo(acc({ status: 'Raro' }), NOW).status).toBe('rejected');
  });
  it('exp_date nulo → sin caducidad', () => {
    const a = parseAccountInfo(acc({ exp_date: null }), NOW);
    expect(a.status).toBe('active');
    expect(a.expiresAt).toBeNull();
  });
  it('liveFormat: m3u8 si está permitido, si no ts', () => {
    expect(parseAccountInfo(acc({}), NOW).liveFormat).toBe('m3u8');
    expect(parseAccountInfo(acc({ allowed_output_formats: ['ts'] }), NOW).liveFormat).toBe('ts');
    expect(parseAccountInfo(acc({ allowed_output_formats: [] }), NOW).liveFormat).toBe('ts');
  });
});

describe('mapeo del catálogo', () => {
  it('categorías en orden del proveedor', () => {
    const c = mapCategories([{ category_id: '5', category_name: 'Acción' }, { category_id: 2, category_name: 'Drama' }, { category_id: '', category_name: 'x' }], 'movie');
    expect(c).toEqual([
      { id: '5', kind: 'movie', name: 'Acción', order: 0 },
      { id: '2', kind: 'movie', name: 'Drama', order: 1 },
    ]);
  });
  it('una respuesta que no es array → lista vacía', () => {
    expect(mapMovies({ error: 1 })).toEqual([]);
    expect(mapSeries(null)).toEqual([]);
    expect(mapLive('x')).toEqual([]);
    expect(mapCategories({}, 'live')).toEqual([]);
  });
  it('películas: descarta sin id o sin nombre; icono vacío → null; números como texto', () => {
    const m = mapMovies([
      { stream_id: 1, name: 'Camión', category_id: '3', stream_icon: '', added: '1700000000', rating: '7.5', container_extension: 'mkv' },
      { stream_id: 2, name: '' },
      { name: 'Sin id' },
      { stream_id: '3', name: 'Otra', stream_icon: 'http://x/y.jpg', added: null, rating: 'abc' },
    ]);
    expect(m).toHaveLength(2);
    expect(m[0]).toMatchObject({ id: '1', kind: 'movie', name: 'Camión', search: 'camion', categoryId: '3', image: null, addedAt: 1700000000, rating: 7.5, ext: 'mkv' });
    expect(m[1]).toMatchObject({ id: '3', image: 'http://x/y.jpg', addedAt: null, rating: null, ext: 'mp4' });
  });
  it('series', () => {
    const s = mapSeries([{ series_id: 9, name: 'Serie', category_id: 1, cover: '', last_modified: '1690000000', rating: 8 }]);
    expect(s[0]).toMatchObject({ id: '9', kind: 'series', image: null, addedAt: 1690000000, rating: 8 });
  });
  it('canales: num y epgId', () => {
    const l = mapLive([
      { stream_id: 1, name: 'La 1', num: '5', category_id: '1', stream_icon: 'i.png', epg_channel_id: 'la1.es' },
      { stream_id: 2, name: 'Sin guía', category_id: '1', epg_channel_id: '' },
    ]);
    expect(l[0]).toMatchObject({ kind: 'live', num: 5, epgId: 'la1.es', image: 'i.png' });
    expect(l[1]).toMatchObject({ num: 1, epgId: null, image: null });
  });
});

describe('año de estreno del catálogo (spec 007)', () => {
  const serie = (extra: Record<string, unknown>) => mapSeries([{ series_id: 1, name: 'Serie', category_id: 1, ...extra }])[0];
  const peli = (extra: Record<string, unknown>) => mapMovies([{ stream_id: 1, name: 'Peli', ...extra }])[0];

  it('serie con releaseDate "2023-05-14" → 2023', () => {
    expect(serie({ releaseDate: '2023-05-14' }).year).toBe(2023);
  });

  it('serie con releaseDate vacío, null o sin el campo → sin year (ni siquiera undefined)', () => {
    [{ releaseDate: '' }, { releaseDate: null }, {}].forEach((extra) => expect(serie(extra)).not.toHaveProperty('year'));
  });

  it('serie con releaseDate "0000-00-00" → sin year', () => {
    expect(serie({ releaseDate: '0000-00-00' })).not.toHaveProperty('year');
  });

  it('serie: si releaseDate no sirve, prueba releasedate y year', () => {
    expect(serie({ releaseDate: '', releasedate: '2001-01-01' }).year).toBe(2001);
    expect(serie({ year: 1999 }).year).toBe(1999);
  });

  it('película con solo name y added (proveedor actual) → sin year', () => {
    expect(peli({ added: '1700000000' })).not.toHaveProperty('year');
  });

  it('película con year "1999" o 1999 (número) → 1999', () => {
    expect(peli({ year: '1999' }).year).toBe(1999);
    expect(peli({ year: 1999 }).year).toBe(1999);
  });

  it('película: si year no sirve, prueba releasedate y releaseDate', () => {
    expect(peli({ year: '0', releasedate: '2010-02-03' }).year).toBe(2010);
    expect(peli({ releaseDate: '2012' }).year).toBe(2012);
  });

  it('un año anterior a 1900 no vale; uno futuro sí', () => {
    expect(peli({ year: '1850' })).not.toHaveProperty('year');
    expect(peli({ year: '2099' }).year).toBe(2099);
  });

  it('los canales nunca llevan year', () => {
    expect(mapLive([{ stream_id: 1, name: 'Canal', year: 2000 }])[0]).not.toHaveProperty('year');
  });
});

describe('identificador de la serie (tmdbId)', () => {
  const serie = (tmdb_id: unknown) => mapSeries([{ series_id: 1, name: 'Serie', category_id: 1, tmdb_id }])[0];

  it('número o texto numérico → texto', () => {
    expect(serie(1396).tmdbId).toBe('1396');
    expect(serie('1396').tmdbId).toBe('1396');
  });

  it('ausente si falta, es 0 o no es un número', () => {
    [undefined, null, '', 0, '0', 'abc', -3].forEach((v) => expect(serie(v)).not.toHaveProperty('tmdbId'));
  });

  it('nunca en películas ni canales', () => {
    expect(mapMovies([{ stream_id: 1, name: 'Peli', tmdb_id: 5 }])[0]).not.toHaveProperty('tmdbId');
    expect(mapLive([{ stream_id: 1, name: 'Canal', tmdb_id: 5 }])[0]).not.toHaveProperty('tmdbId');
  });
});
