// Línea de "qué estoy viendo" del reproductor (spec 007, contracts/orden.md §4, research D-11).
import { t } from './i18n';
import type { Episode } from './types';

const CODE = /(?:^|[^a-z0-9])s(\d+)\s?e(\d+)/i;
const ONLY_NUMBER = /^(?:episodio|episode)\s*\d+$/i;

/**
 * Título del episodio sacado del texto del proveedor ("Veep 1080p - S01E02 - Yogur helado [1080p]"), o null si no lo hay.
 * Sin código S01E01 se devuelve el texto tal cual.
 */
export function episodeTitle(raw: string): string | null {
  const text = (raw || '').trim();
  if (text === '') return null;

  const m = CODE.exec(text);
  if (!m) return text;

  let rest = text.slice(m.index + m[0].length);
  rest = rest.replace(/^[\s\-–:·.]+/, '');
  let prev: string;
  do {
    prev = rest;
    rest = rest.replace(/\s*\[[^\]]*\]\s*$/, '');
  } while (rest !== prev);
  rest = rest.trim();

  if (rest === '' || ONLY_NUMBER.test(rest)) return null;
  return rest;
}

/** Línea del reproductor. '' si no se conoce el nombre: entonces no se pinta. */
export function nowPlayingTitle(
  p: { kind: 'movie'; title?: string } | { kind: 'episode'; seriesTitle?: string; episode?: Episode },
): string {
  if (p.kind === 'movie') return p.title || '';
  if (!p.seriesTitle || !p.episode) return '';
  const base = p.seriesTitle + ' · ' + t('player.episodeCode', { t: p.episode.season, e: p.episode.number });
  const title = episodeTitle(p.episode.title);
  return title === null ? base : base + ' · ' + title;
}
