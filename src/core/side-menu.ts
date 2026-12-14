// Lógica del menú lateral (spec 003): entradas por pestaña, abreviaturas, plataformas y filtros de
// Favoritos y Seguir viendo. Sin interfaz ni almacenamiento (contracts/menu-lateral-logica.md).
import type { Section } from './catalog';
import type { MyListItem } from './mylist';
import type { WatchProgress } from './progress';
import { normalizeText } from './text';
import type { Kind } from './types';

export type Tab = 'all' | 'movie' | 'series' | 'live' | 'settings';

export type PlatformId =
  | 'netflix' | 'hbomax' | 'disney' | 'prime' | 'appletv'
  | 'movistar' | 'skyshowtime' | 'paramount' | 'filmin' | 'atresplayer';

export type SideBadge =
  | { type: 'icon'; icon: '♥' | '▶' }
  /** 1–4 caracteres (4 solo con un año), mayúsculas sin tildes. */
  | { type: 'abbr'; text: string }
  | { type: 'logo'; platform: PlatformId };

export interface SideEntry {
  id: 'fav' | 'continue' | `cat:${string}`;
  type: 'favorites' | 'continue' | 'category';
  /** Nombre visible: "Favoritos", "Seguir viendo" o el nombre de la categoría. */
  label: string;
  badge: SideBadge;
}

export interface KnownPlatform {
  id: PlatformId;
  /** Nombre comercial. */
  name: string;
  /** Cada alias es una secuencia de palabras normalizadas, p. ej. ['hbo', 'max']. */
  aliases: string[][];
}

/** Plataformas reconocidas en los nombres de las categorías de Series (research D-08). */
export const KNOWN_PLATFORMS: KnownPlatform[] = [
  { id: 'netflix', name: 'Netflix', aliases: [['netflix']] },
  { id: 'hbomax', name: 'HBO Max', aliases: [['hbo', 'max'], ['hbo'], ['max']] },
  { id: 'disney', name: 'Disney+', aliases: [['disney']] },
  { id: 'prime', name: 'Prime Video', aliases: [['prime', 'video'], ['amazon'], ['prime']] },
  { id: 'appletv', name: 'Apple TV+', aliases: [['apple', 'tv']] },
  { id: 'movistar', name: 'Movistar+', aliases: [['movistar']] },
  { id: 'skyshowtime', name: 'SkyShowtime', aliases: [['skyshowtime']] },
  { id: 'paramount', name: 'Paramount+', aliases: [['paramount']] },
  { id: 'filmin', name: 'Filmin', aliases: [['filmin']] },
  { id: 'atresplayer', name: 'Atresplayer', aliases: [['atresplayer']] },
];

/** Tipo de contenido de cada pestaña con categorías. */
export function kindOf(tab: Tab): Kind | null {
  return tab === 'movie' || tab === 'series' || tab === 'live' ? tab : null;
}

// ---------- palabras ----------

/** Letra (de cualquier alfabeto con mayúsculas) o cifra. Sin \p{L}: Chromium 53 no lo admite. */
function isWordChar(ch: string): boolean {
  return (ch >= '0' && ch <= '9') || ch.toLowerCase() !== ch.toUpperCase();
}

/** Minúsculas, sin tildes, partido por todo lo que no sea letra o número. */
function words(text: string): string[] {
  const out: string[] = [];
  let cur = '';
  for (const ch of normalizeText(text)) {
    if (isWordChar(ch)) cur += ch;
    else if (cur) {
      out.push(cur);
      cur = '';
    }
  }
  if (cur) out.push(cur);
  return out;
}

// ---------- abreviatura (research D-07) ----------

const PREFIXES = [
  /^\[[A-Z]{2,3}\]\s*/, // [ES] Drama
  /^[A-Z]{2,3}\s*[|:]\s*/, // ES | Acción, ES: Deportes
  /^[A-Z]{2,3}(?:\s+-|-\s)\s*/, // ES - Infantil (con espacio: "SCI-FI" no es prefijo)
];

function stripPrefix(name: string): string {
  const trimmed = name.trim();
  for (const re of PREFIXES) {
    const m = re.exec(trimmed);
    if (m) {
      const rest = trimmed.slice(m[0].length);
      return rest.trim() ? rest : trimmed;
    }
  }
  return trimmed;
}

const YEAR = /^(19|20)\d\d$/;
const DIGIT = /\d/;

/** Abreviatura de una categoría para el menú lateral cerrado (FR-020). */
export function abbreviate(name: string): string {
  const list = words(stripPrefix(name));
  if (list.length === 0) {
    const first = Array.from(name.trim())[0];
    return first ? first.toUpperCase() : '?';
  }
  const code = list.filter((w) => YEAR.test(w) || (w.length <= 3 && DIGIT.test(w)))[0];
  let abbr: string;
  if (code) abbr = code;
  else if (list.length === 1) abbr = Array.from(list[0]).slice(0, 3).join('');
  else abbr = list.slice(0, 3).map((w) => Array.from(w)[0]).join('');
  return abbr.toUpperCase();
}

// ---------- plataformas (research D-08) ----------

/** Plataforma conocida que menciona el nombre (palabras completas), o null. */
export function detectPlatform(name: string): PlatformId | null {
  const list = words(name);
  let best: { id: PlatformId; start: number; len: number } | null = null;
  for (const p of KNOWN_PLATFORMS) {
    for (const alias of p.aliases) {
      for (let i = 0; i + alias.length <= list.length; i++) {
        let match = true;
        for (let j = 0; j < alias.length; j++) {
          if (list[i + j] !== alias[j]) {
            match = false;
            break;
          }
        }
        if (!match) continue;
        if (!best || i < best.start || (i === best.start && alias.length > best.len)) best = { id: p.id, start: i, len: alias.length };
        break; // la primera aparición de este alias es la que cuenta
      }
    }
  }
  return best ? best.id : null;
}

// ---------- entradas por pestaña (research D-11) ----------

/**
 * Entradas del menú lateral de una pestaña. `sections` son las categorías de `getSections(kind)`,
 * en su orden. Favoritos y Seguir viendo están siempre, aunque estén vacíos (FR-014).
 */
export function sideEntries(tab: Tab, sections: Section[], t: (key: string) => string): SideEntry[] {
  if (tab === 'settings') return [];
  const fav: SideEntry = { id: 'fav', type: 'favorites', label: t('side.favorites'), badge: { type: 'icon', icon: '♥' } };
  const cont: SideEntry = { id: 'continue', type: 'continue', label: t('side.continue'), badge: { type: 'icon', icon: '▶' } };
  if (tab === 'all') return [fav, cont];
  const cats = sections.map((s): SideEntry => {
    const platform = tab === 'series' ? detectPlatform(s.name) : null;
    return {
      id: `cat:${s.id}`,
      type: 'category',
      label: s.name,
      badge: platform ? { type: 'logo', platform } : { type: 'abbr', text: abbreviate(s.name) },
    };
  });
  return tab === 'live' ? [fav].concat(cats) : [fav, cont].concat(cats);
}

/** Favoritos de la pestaña, en el orden recibido (del más reciente al más antiguo). */
export function favoritesFor(tab: Tab, list: MyListItem[]): MyListItem[] {
  const kind = kindOf(tab);
  if (tab === 'all') return list.slice();
  return kind ? list.filter((m) => m.kind === kind) : [];
}

/** Seguir viendo de la pestaña, en el orden recibido (última vez visto). */
export function continueFor(tab: Tab, list: WatchProgress[]): WatchProgress[] {
  if (tab === 'all') return list.slice();
  if (tab === 'movie') return list.filter((p) => p.kind === 'movie');
  if (tab === 'series') return list.filter((p) => p.kind === 'episode');
  return [];
}
