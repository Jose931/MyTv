import { describe, expect, it } from 'vitest';
import { mapMovieDetail, mapSeriesDetail, nextEpisode, playUrl } from '../../src/core/xtream';

describe('mapMovieDetail', () => {
  it('mapea los campos', () => {
    const d = mapMovieDetail({
      info: { plot: 'Sinopsis', releasedate: '2021-05-04', rating: '7.2', movie_image: 'http://x/c.jpg', duration_secs: '7200', genre: 'Acción' },
    });
    expect(d).toEqual({ plot: 'Sinopsis', year: '2021', rating: 7.2, cover: 'http://x/c.jpg', durationSec: 7200, genre: 'Acción' });
  });
  it('year y cover_big como alternativas', () => {
    const d = mapMovieDetail({ info: { year: '1999', cover_big: 'http://x/b.jpg' } });
    expect(d.year).toBe('1999');
    expect(d.cover).toBe('http://x/b.jpg');
  });
  it('los campos ausentes quedan ausentes', () => {
    expect(mapMovieDetail({ info: {} })).toEqual({});
    expect(mapMovieDetail(null)).toEqual({});
  });
});

const seriesJson = {
  info: { plot: 'P', releaseDate: '2020-01-01', rating: '8', cover: 'c.jpg' },
  seasons: [{ season_number: 1, name: 'Temporada 1' }, { season_number: 2, name: 'Temporada 2' }],
  episodes: {
    '2': [{ id: '21', episode_num: 1, title: 'E2-1', container_extension: 'mkv', info: { duration_secs: 1800 } }],
    '1': [
      { id: '12', episode_num: '2', title: 'E1-2', container_extension: 'mp4', info: {} },
      { id: '11', episode_num: '1', title: 'E1-1', container_extension: 'mp4', info: { duration_secs: '2400' } },
    ],
  },
};

describe('mapSeriesDetail', () => {
  const d = mapSeriesDetail(seriesJson, '77');
  it('temporadas ordenadas y episodios por episode_num', () => {
    expect(d.seasons.map((s) => s.number)).toEqual([1, 2]);
    expect(d.seasons[0].episodes.map((e) => e.title)).toEqual(['E1-1', 'E1-2']);
    expect(d.seasons[0].name).toBe('Temporada 1');
  });
  it('episodio completo', () => {
    expect(d.seasons[0].episodes[0]).toEqual({ id: '11', seriesId: '77', season: 1, number: 1, title: 'E1-1', durationSec: 2400, ext: 'mp4' });
    expect(d.seasons[0].episodes[1].durationSec).toBeNull();
  });
  it('cabecera', () => {
    expect(d.plot).toBe('P');
    expect(d.year).toBe('2020');
    expect(d.rating).toBe(8);
  });
  it('sin datos → sin temporadas', () => {
    expect(mapSeriesDetail({}, '1').seasons).toEqual([]);
  });
});

describe('playUrl', () => {
  const session = { server: 'http://h:8080', username: 'u s', password: 'p&1', liveFormat: 'm3u8' as const };
  it('canal m3u8 y ts', () => {
    expect(playUrl(session, { kind: 'live', id: '5' })).toBe('http://h:8080/live/u%20s/p%261/5.m3u8');
    expect(playUrl({ ...session, liveFormat: 'ts' }, { kind: 'live', id: '5' })).toBe('http://h:8080/live/u%20s/p%261/5.ts');
  });
  it('película y episodio', () => {
    expect(playUrl(session, { kind: 'movie', id: '9', ext: 'mkv' })).toBe('http://h:8080/movie/u%20s/p%261/9.mkv');
    expect(playUrl(session, { kind: 'episode', id: '11', ext: 'mp4' })).toBe('http://h:8080/series/u%20s/p%261/11.mp4');
  });
});

describe('nextEpisode', () => {
  const d = mapSeriesDetail(seriesJson, '77');
  const e11 = d.seasons[0].episodes[0];
  const e12 = d.seasons[0].episodes[1];
  const e21 = d.seasons[1].episodes[0];
  it('siguiente de la misma temporada', () => {
    expect(nextEpisode(d, e11)?.id).toBe('12');
  });
  it('último de la temporada → primero de la siguiente', () => {
    expect(nextEpisode(d, e12)?.id).toBe('21');
  });
  it('último de todos → null', () => {
    expect(nextEpisode(d, e21)).toBeNull();
  });
});
