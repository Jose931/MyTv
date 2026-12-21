// Cliente y mapeo de la API Xtream Codes (contracts/xtream-api.md).
// Las URLs llevan la contraseña: nunca se escriben en consola, registro ni almacenamiento.
import { AppError } from './errors';
import { normalizeText } from './text';
import type {
  AccountInfo, CatalogItem, Category, Episode, EpgProgram, Kind, MovieDetail, Season, SeriesDetail,
} from './types';
import { HttpError } from '../platform/types';
import type { Platform } from '../platform/types';

// ---------- utilidades ----------

/** Número (o texto numérico) → número; vacío o no numérico → null. */
export function toNum(v: unknown): number | null {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    return isFinite(n) ? n : null;
  }
  return null;
}

/** Texto (los números se convierten); null/undefined → ''. */
export function toStr(v: unknown): string {
  if (v === null || v === undefined) return '';
  return String(v).trim();
}

function asArray(v: unknown): any[] {
  return Array.isArray(v) ? v : [];
}

export function apiUrl(
  server: string,
  username: string,
  password: string,
  action?: string,
  params?: Record<string, string | number>,
): string {
  let url = server + '/player_api.php?username=' + encodeURIComponent(username) + '&password=' + encodeURIComponent(password);
  if (action) url += '&action=' + action;
  if (params) {
    Object.keys(params).forEach((k) => {
      url += '&' + k + '=' + encodeURIComponent(String(params[k]));
    });
  }
  return url;
}

export interface RequestOptions {
  /** Si la respuesta trae user_info.auth = 0 durante la sesión → account_rejected (por defecto sí). */
  checkAuth?: boolean;
}

/** Pide JSON y clasifica los fallos en AppError (sin reintentos automáticos). */
export async function requestJson(
  platform: Platform,
  url: string,
  onProgress?: (bytes: number) => void,
  opts?: RequestOptions,
): Promise<any> {
  let text: string;
  try {
    text = await platform.getText(url, onProgress);
  } catch (e) {
    if (e instanceof HttpError) {
      if (e.kind === 'offline') throw new AppError('no_connection');
      if (e.kind === 'timeout') throw new AppError('server_timeout');
      if (e.kind === 'http' && (e.status === 401 || e.status === 403)) throw new AppError('bad_credentials');
      throw new AppError('server_unreachable');
    }
    throw new AppError('server_unreachable');
  }
  let json: any;
  try {
    json = JSON.parse(text);
  } catch (e) {
    throw new AppError('server_unreachable');
  }
  const checkAuth = !opts || opts.checkAuth !== false;
  if (checkAuth && json && !Array.isArray(json) && json.user_info && toNum(json.user_info.auth) === 0) {
    throw new AppError('account_rejected');
  }
  return json;
}

// ---------- cuenta ----------

/** Clasifica la respuesta de player_api.php sin acción (tabla de contracts/xtream-api.md §1). */
export function parseAccountInfo(json: any, now: number): AccountInfo {
  const empty: AccountInfo = { status: 'bad_credentials', expiresAt: null, maxConnections: 1, activeCons: 0, liveFormat: 'ts' };
  if (!json || Array.isArray(json) || typeof json !== 'object' || !json.user_info) return empty;
  const u = json.user_info;
  const auth = toNum(u.auth);
  if (auth === 0 || auth === null) return empty;

  const expSec = toNum(u.exp_date);
  const expiresAt = expSec === null || expSec === 0 ? null : expSec * 1000;
  const formats = asArray(u.allowed_output_formats).map((f) => String(f).toLowerCase());
  const base = {
    expiresAt,
    maxConnections: toNum(u.max_connections) || 1,
    activeCons: toNum(u.active_cons) || 0,
    liveFormat: (formats.indexOf('m3u8') >= 0 ? 'm3u8' : 'ts') as 'm3u8' | 'ts',
  };

  const status = toStr(u.status).toLowerCase();
  if (status === 'expired' || (expiresAt !== null && expiresAt <= now)) return { ...base, status: 'expired' };
  if (status !== 'active') return { ...base, status: 'rejected' };
  return { ...base, status: 'active' };
}

export async function getAccountInfo(platform: Platform, server: string, user: string, pass: string): Promise<AccountInfo> {
  const json = await requestJson(platform, apiUrl(server, user, pass), undefined, { checkAuth: false });
  return parseAccountInfo(json, Date.now());
}

// ---------- catálogo ----------

const CATEGORY_ACTION: Record<Kind, string> = {
  live: 'get_live_categories',
  movie: 'get_vod_categories',
  series: 'get_series_categories',
};

export function mapCategories(json: unknown, kind: Kind): Category[] {
  const out: Category[] = [];
  asArray(json).forEach((c, i) => {
    const id = toStr(c && c.category_id);
    const name = toStr(c && c.category_name);
    if (!id || !name) return;
    out.push({ id, kind, name, order: i });
  });
  return out;
}

function image(v: unknown): string | null {
  const s = toStr(v);
  return s === '' ? null : s;
}

export function mapLive(json: unknown): CatalogItem[] {
  const out: CatalogItem[] = [];
  asArray(json).forEach((c, i) => {
    const id = toStr(c && c.stream_id);
    const name = toStr(c && c.name);
    if (!id || !name) return;
    const num = toNum(c.num);
    out.push({
      id, kind: 'live', name, search: normalizeText(name),
      categoryId: toStr(c.category_id), image: image(c.stream_icon),
      addedAt: null, rating: null,
      num: num === null ? i : num,
      epgId: toStr(c.epg_channel_id) || null,
    });
  });
  return out;
}

/**
 * Año de estreno del catálogo: el primero de `values` que sea válido. Puede llegar como texto ("2023-05-14") o como
 * número (1999): son las cuatro primeras cifras seguidas, y vale si es 1900 o posterior. Si no, el campo no aparece.
 */
function catalogYear(...values: unknown[]): { year?: number } {
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v === null || v === undefined) continue;
    const m = /\d{4}/.exec(String(v));
    if (m && Number(m[0]) >= 1900) return { year: Number(m[0]) };
  }
  return {};
}

export function mapMovies(json: unknown): CatalogItem[] {
  const out: CatalogItem[] = [];
  asArray(json).forEach((c) => {
    const id = toStr(c && c.stream_id);
    const name = toStr(c && c.name);
    if (!id || !name) return;
    out.push({
      id, kind: 'movie', name, search: normalizeText(name),
      categoryId: toStr(c.category_id), image: image(c.stream_icon),
      addedAt: toNum(c.added), rating: toNum(c.rating),
      ext: toStr(c.container_extension) || 'mp4',
      ...catalogYear(c.year, c.releasedate, c.releaseDate),
    });
  });
  return out;
}

/** `tmdb_id` de get_series. Ausente si falta, es 0 o no es un número. */
function tmdbIdOf(v: unknown): { tmdbId?: string } {
  const n = toNum(v);
  return n !== null && n > 0 ? { tmdbId: String(n) } : {};
}

export function mapSeries(json: unknown): CatalogItem[] {
  const out: CatalogItem[] = [];
  asArray(json).forEach((c) => {
    const id = toStr(c && c.series_id);
    const name = toStr(c && c.name);
    if (!id || !name) return;
    out.push({
      id, kind: 'series', name, search: normalizeText(name),
      categoryId: toStr(c.category_id), image: image(c.cover),
      addedAt: toNum(c.last_modified), rating: toNum(c.rating),
      ...tmdbIdOf(c.tmdb_id),
      ...catalogYear(c.releaseDate, c.releasedate, c.year),
    });
  });
  return out;
}

type Creds = { server: string; username: string; password: string };

async function listAction(
  platform: Platform, creds: Creds, action: string, onProgress?: (bytes: number) => void,
): Promise<unknown> {
  return requestJson(platform, apiUrl(creds.server, creds.username, creds.password, action), onProgress);
}

export async function getCategories(platform: Platform, creds: Creds, kind: Kind): Promise<Category[]> {
  return mapCategories(await listAction(platform, creds, CATEGORY_ACTION[kind]), kind);
}
export async function getLiveStreams(platform: Platform, creds: Creds): Promise<CatalogItem[]> {
  return mapLive(await listAction(platform, creds, 'get_live_streams'));
}
export async function getVodStreams(platform: Platform, creds: Creds): Promise<CatalogItem[]> {
  return mapMovies(await listAction(platform, creds, 'get_vod_streams'));
}
export async function getSeries(platform: Platform, creds: Creds): Promise<CatalogItem[]> {
  return mapSeries(await listAction(platform, creds, 'get_series'));
}

// ---------- fichas ----------

function yearOf(...values: unknown[]): string | undefined {
  for (const v of values) {
    const m = /(\d{4})/.exec(toStr(v));
    if (m) return m[1];
  }
  return undefined;
}

function opt<T>(v: T | null | undefined | ''): T | undefined {
  return v === null || v === undefined || v === '' ? undefined : v;
}

export function mapMovieDetail(json: any): MovieDetail {
  const info = (json && json.info) || {};
  const detail: MovieDetail = {};
  const plot = toStr(info.plot);
  if (plot) detail.plot = plot;
  const year = yearOf(info.releasedate, info.release_date, info.year);
  if (year) detail.year = year;
  const rating = toNum(info.rating);
  if (rating !== null && rating > 0) detail.rating = rating;
  const cover = toStr(info.movie_image) || toStr(info.cover_big) || toStr(info.cover);
  if (cover) detail.cover = cover;
  const dur = toNum(info.duration_secs);
  if (dur !== null && dur > 0) detail.durationSec = dur;
  const genre = opt(toStr(info.genre));
  if (genre) detail.genre = genre;
  return detail;
}

export function mapSeriesDetail(json: any, seriesId: string): SeriesDetail {
  const info = (json && json.info) || {};
  const detail: SeriesDetail = { seasons: [] };
  const plot = toStr(info.plot);
  if (plot) detail.plot = plot;
  const year = yearOf(info.releaseDate, info.releasedate, info.year);
  if (year) detail.year = year;
  const rating = toNum(info.rating);
  if (rating !== null && rating > 0) detail.rating = rating;
  const cover = toStr(info.cover);
  if (cover) detail.cover = cover;

  const names: Record<number, string> = {};
  asArray(json && json.seasons).forEach((s) => {
    const n = toNum(s && s.season_number);
    if (n !== null) names[n] = toStr(s.name);
  });

  const raw = json && json.episodes;
  const groups: Record<string, any[]> = {};
  if (Array.isArray(raw)) {
    raw.forEach((list) => asArray(list).forEach((e) => {
      const s = String(toNum(e && e.season) ?? 1);
      (groups[s] = groups[s] || []).push(e);
    }));
  } else if (raw && typeof raw === 'object') {
    Object.keys(raw).forEach((k) => {
      groups[k] = asArray(raw[k]);
    });
  }

  const seasons: Season[] = [];
  Object.keys(groups).forEach((key) => {
    const number = toNum(key);
    if (number === null) return;
    const episodes: Episode[] = [];
    groups[key].forEach((e) => {
      const id = toStr(e && e.id);
      if (!id) return;
      const num = toNum(e.episode_num);
      const dur = toNum(e.info && e.info.duration_secs);
      episodes.push({
        id, seriesId, season: number, number: num === null ? episodes.length + 1 : num,
        title: toStr(e.title) || 'S' + number + ' E' + (num === null ? episodes.length + 1 : num),
        durationSec: dur !== null && dur > 0 ? dur : null,
        ext: toStr(e.container_extension) || 'mp4',
      });
    });
    episodes.sort((a, b) => a.number - b.number);
    seasons.push({ number, name: names[number] || '', episodes });
  });
  seasons.sort((a, b) => a.number - b.number);
  detail.seasons = seasons;
  return detail;
}

export async function getMovieDetail(platform: Platform, creds: Creds, id: string): Promise<MovieDetail> {
  const json = await requestJson(platform, apiUrl(creds.server, creds.username, creds.password, 'get_vod_info', { vod_id: id }));
  return mapMovieDetail(json);
}

export async function getSeriesDetail(platform: Platform, creds: Creds, id: string): Promise<SeriesDetail> {
  const json = await requestJson(platform, apiUrl(creds.server, creds.username, creds.password, 'get_series_info', { series_id: id }));
  return mapSeriesDetail(json, id);
}

// ---------- guía de TV ----------

function decodeBase64Utf8(b64: string): string {
  try {
    const bin = atob(b64);
    let esc = '';
    for (let i = 0; i < bin.length; i++) esc += '%' + ('0' + bin.charCodeAt(i).toString(16)).slice(-2);
    return decodeURIComponent(esc);
  } catch (e) {
    return '';
  }
}

export function mapEpg(json: any, channelId: string): EpgProgram[] {
  const out: EpgProgram[] = [];
  asArray(json && json.epg_listings).forEach((p) => {
    const start = toNum(p && p.start_timestamp);
    const end = toNum(p && p.stop_timestamp);
    const title = decodeBase64Utf8(toStr(p && p.title));
    if (start === null || end === null || !title) return;
    out.push({ channelId, title, start: start * 1000, end: end * 1000 });
  });
  out.sort((a, b) => a.start - b.start);
  return out;
}

export { decodeBase64Utf8 };

// ---------- reproducción ----------

export interface PlaySource {
  kind: 'live' | 'movie' | 'episode';
  id: string;
  ext?: string;
}

/** URL de reproducción (contracts/xtream-api.md §5). Nunca se guarda en ningún sitio. */
export function playUrl(
  session: { server: string; username: string; password: string; liveFormat: 'm3u8' | 'ts' },
  src: PlaySource,
): string {
  const base = session.server + '/';
  const cred = encodeURIComponent(session.username) + '/' + encodeURIComponent(session.password) + '/';
  if (src.kind === 'live') return base + 'live/' + cred + src.id + '.' + session.liveFormat;
  if (src.kind === 'movie') return base + 'movie/' + cred + src.id + '.' + (src.ext || 'mp4');
  return base + 'series/' + cred + src.id + '.' + (src.ext || 'mp4');
}

/** Siguiente episodio: de la misma temporada, o el primero de la siguiente; si no hay, null. */
export function nextEpisode(detail: SeriesDetail, episode: Episode): Episode | null {
  const idx = detail.seasons.findIndex((s) => s.number === episode.season);
  if (idx < 0) return null;
  const eps = detail.seasons[idx].episodes;
  const pos = eps.findIndex((e) => e.id === episode.id);
  if (pos >= 0 && pos + 1 < eps.length) return eps[pos + 1];
  for (let i = idx + 1; i < detail.seasons.length; i++) {
    if (detail.seasons[i].episodes.length > 0) return detail.seasons[i].episodes[0];
  }
  return null;
}
