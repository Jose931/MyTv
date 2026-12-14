import { describe, expect, it } from 'vitest';
import { KNOWN_PLATFORMS, abbreviate, continueFor, detectPlatform, favoritesFor, sideEntries } from '../../src/core/side-menu';
import type { Section } from '../../src/core/catalog';
import type { MyListItem } from '../../src/core/mylist';
import type { WatchProgress } from '../../src/core/progress';

// Las tablas de specs/003-mytv-side-menu/contracts/menu-lateral-logica.md son los casos de prueba.

describe('abbreviate (contrato §1)', () => {
  const cases: Array<[string, string]> = [
    ['ES | Acción', 'ACC'],
    ['Documentales', 'DOC'],
    ['Ciencia Ficción', 'CF'],
    ['Cine Español', 'CE'],
    ['4K UHD', '4K'],
    ['Cine 3D', '3D'],
    ['Top 10 Netflix', '10'],
    ['Películas 2024', '2024'],
    ['2024', '2024'],
    ['1080p HD', '1H'],
    ['Comedia', 'COM'],
    ['Primera temporada', 'PT'],
    ['Acciones', 'ACC'],
    ['Series de acción', 'SDA'],
    ['Una categoría con un nombre muy largo', 'UCC'],
    ['[ES] Drama', 'DRA'],
    ['ES - Infantil', 'INF'],
    ['ES: Deportes', 'DEP'],
    ['SCI-FI', 'SF'],
    ['TV', 'TV'],
    ['ES |', 'ES'],
    ['★★★', '★'],
  ];
  it.each(cases)('%s → %s', (name, expected) => {
    expect(abbreviate(name)).toBe(expected);
  });
});

describe('detectPlatform (contrato §2)', () => {
  const cases: Array<[string, string | null]> = [
    ['Series Netflix', 'netflix'],
    ['ES | Netflix', 'netflix'],
    ['Series HBO Max', 'hbomax'],
    ['HBO', 'hbomax'],
    ['Max Originals', 'hbomax'],
    ['DISNEY+', 'disney'],
    ['Disney Plus', 'disney'],
    ['Amazon Prime', 'prime'],
    ['Prime Video', 'prime'],
    ['Apple TV+', 'appletv'],
    ['Movistar+', 'movistar'],
    ['Movistar', 'movistar'],
    ['SkyShowtime', 'skyshowtime'],
    ['Paramount+', 'paramount'],
    ['Filmin', 'filmin'],
    ['Atresplayer Premium', 'atresplayer'],
    ['Netflix y HBO', 'netflix'],
    ['Primera temporada', null],
    ['Maximum', null],
    ['Comedia', null],
    ['Apple', null],
  ];
  it.each(cases)('%s → %s', (name, expected) => {
    expect(detectPlatform(name)).toBe(expected);
  });
});

function section(id: string, name: string): Section {
  return { id, name, items: [] };
}

const tr = (key: string) => (key === 'side.favorites' ? 'Favoritos' : key === 'side.continue' ? 'Seguir viendo' : key);

describe('sideEntries (contrato §3)', () => {
  it('Películas con [Acción, Comedia] → 4 entradas, cat:10 con abbr ACC', () => {
    const entries = sideEntries('movie', [section('10', 'Acción'), section('11', 'Comedia')], tr);
    expect(entries).toHaveLength(4);
    expect(entries[0]).toEqual({ id: 'fav', type: 'favorites', label: 'Favoritos', badge: { type: 'icon', icon: '♥' } });
    expect(entries[1]).toEqual({ id: 'continue', type: 'continue', label: 'Seguir viendo', badge: { type: 'icon', icon: '▶' } });
    expect(entries[2]).toEqual({ id: 'cat:10', type: 'category', label: 'Acción', badge: { type: 'abbr', text: 'ACC' } });
    expect(entries[3].id).toBe('cat:11');
  });

  it('Series con [ES | Netflix, Comedia] → logo netflix y abbr COM', () => {
    const entries = sideEntries('series', [section('1', 'ES | Netflix'), section('2', 'Comedia')], tr);
    expect(entries.map((e) => e.id)).toEqual(['fav', 'continue', 'cat:1', 'cat:2']);
    expect(entries[2].badge).toEqual({ type: 'logo', platform: 'netflix' });
    expect(entries[3].badge).toEqual({ type: 'abbr', text: 'COM' });
  });

  it('Películas con una categoría "Netflix" → abbr NET (los logos solo en Series)', () => {
    const entries = sideEntries('movie', [section('5', 'Netflix')], tr);
    expect(entries[2].badge).toEqual({ type: 'abbr', text: 'NET' });
  });

  it('Canales en directo sin categorías → solo [fav]', () => {
    expect(sideEntries('live', [], tr).map((e) => e.id)).toEqual(['fav']);
  });

  it('Canales en directo con categorías → [fav, cat…] sin Seguir viendo', () => {
    expect(sideEntries('live', [section('1', 'Noticias')], tr).map((e) => e.id)).toEqual(['fav', 'cat:1']);
  });

  it('Series sin categorías → [fav, continue]', () => {
    expect(sideEntries('series', [], tr).map((e) => e.id)).toEqual(['fav', 'continue']);
  });

  it('Todo → [fav, continue] aunque se pasen categorías', () => {
    expect(sideEntries('all', [section('10', 'Acción')], tr).map((e) => e.id)).toEqual(['fav', 'continue']);
  });

  it('Ajustes → []', () => {
    expect(sideEntries('settings', [section('10', 'Acción')], tr)).toEqual([]);
  });
});

describe('favoritesFor (contrato §4)', () => {
  const s1: MyListItem = { kind: 'series', itemId: 's1', addedAt: 3 };
  const m1: MyListItem = { kind: 'movie', itemId: 'm1', addedAt: 2 };
  const c1: MyListItem = { kind: 'live', itemId: 'c1', addedAt: 1 };
  const list = [s1, m1, c1];

  it('all → los tres, en el mismo orden', () => {
    expect(favoritesFor('all', list)).toEqual([s1, m1, c1]);
  });
  it('movie → [m1]', () => {
    expect(favoritesFor('movie', list)).toEqual([m1]);
  });
  it('series → [s1]', () => {
    expect(favoritesFor('series', list)).toEqual([s1]);
  });
  it('live → [c1]', () => {
    expect(favoritesFor('live', list)).toEqual([c1]);
  });
});

describe('continueFor (contrato §5)', () => {
  const base = { seriesId: null, season: null, episode: null, title: 't', image: null, ext: 'mp4', positionSec: 60, durationSec: 600, updatedAt: 1 };
  const e1: WatchProgress = { ...base, key: 'episode:e1', kind: 'episode', itemId: 'e1', seriesId: 's1', season: 1, episode: 2 };
  const m1: WatchProgress = { ...base, key: 'movie:m1', kind: 'movie', itemId: 'm1' };
  const list = [e1, m1];

  it('series → [e1]', () => {
    expect(continueFor('series', list)).toEqual([e1]);
  });
  it('movie → [m1]', () => {
    expect(continueFor('movie', list)).toEqual([m1]);
  });
  it('all → todo, en el mismo orden', () => {
    expect(continueFor('all', list)).toEqual([e1, m1]);
  });
  it('live y settings → []', () => {
    expect(continueFor('live', list)).toEqual([]);
    expect(continueFor('settings', list)).toEqual([]);
  });
});

describe('KNOWN_PLATFORMS (contrato §6)', () => {
  it('exactamente los 10 ids, sin repetir', () => {
    const ids = KNOWN_PLATFORMS.map((p) => p.id);
    expect(ids.slice().sort()).toEqual(
      ['netflix', 'hbomax', 'disney', 'prime', 'appletv', 'movistar', 'skyshowtime', 'paramount', 'filmin', 'atresplayer'].sort(),
    );
    expect(new Set(ids).size).toBe(ids.length);
  });
});
