// Entidades de data-model.md.
export type Kind = 'live' | 'movie' | 'series';

export interface Category {
  id: string;
  kind: Kind;
  name: string;
  /** Posición en la respuesta del proveedor (FR-012). */
  order: number;
}

export interface CatalogItem {
  id: string;
  kind: Kind;
  name: string;
  /** Nombre en minúsculas y sin acentos. */
  search: string;
  categoryId: string;
  image: string | null;
  /** Segundos Unix (películas y series). */
  addedAt: number | null;
  rating: number | null;
  /** container_extension (películas). */
  ext?: string;
  /** Orden del proveedor (canales). */
  num?: number | null;
  /** epg_channel_id (canales). */
  epgId?: string | null;
  /** Identificador de TheMovieDB (solo series): con él se piden los momentos (spec 005, research D-05). */
  tmdbId?: string;
  /** Año de estreno según un campo del catálogo del proveedor. Solo películas y series. Ausente si el proveedor no lo da o no es válido. */
  year?: number;
}

export interface CatalogSnapshot {
  accountId: string;
  fetchedAt: number;
  categories: Category[];
  live: CatalogItem[];
  movies: CatalogItem[];
  series: CatalogItem[];
}

export interface MovieDetail {
  plot?: string;
  year?: string;
  rating?: number;
  cover?: string;
  durationSec?: number;
  genre?: string;
}

export interface Episode {
  id: string;
  seriesId: string;
  season: number;
  number: number;
  title: string;
  durationSec: number | null;
  ext: string;
}

export interface Season {
  number: number;
  name: string;
  episodes: Episode[];
}

export interface SeriesDetail {
  plot?: string;
  year?: string;
  rating?: number;
  cover?: string;
  seasons: Season[];
}

export interface EpgProgram {
  channelId: string;
  title: string;
  start: number;
  end: number;
}

export interface AccountInfo {
  status: 'active' | 'expired' | 'rejected' | 'bad_credentials';
  /** Milisegundos, o null si no caduca. */
  expiresAt: number | null;
  maxConnections: number;
  activeCons: number;
  liveFormat: 'm3u8' | 'ts';
}

/** Pista recordada (spec 005, data-model §2). */
export interface TrackChoice {
  /** Código unificado de 2 letras si se conoce ("es"); null si la pista no lo indica. */
  lang: string | null;
  /** Desde 0: entre las de su idioma o, sin idioma, en la lista completa. */
  pos: number;
}

export interface TracksChoice {
  /** null: sin elección. */
  audio: TrackChoice | null;
  /** 'off': "Desactivados". null: sin elección. */
  text: TrackChoice | 'off' | null;
}
