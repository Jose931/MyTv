// Buscador: general (películas y series, agrupadas por tipo en filas) o dentro de un apartado/categoría (rejilla).
// `SearchResults` lo usan la pantalla "Buscar en…" y la lupa del menú superior (spec 003, research D-14).
import { useEffect, useState } from 'preact/hooks';
import { search } from '../../core/catalog';
import { t } from '../../core/i18n';
import type { Kind } from '../../core/types';
import { itemToCard } from '../components/Card';
import { Grid } from '../components/Grid';
import { RowList } from '../components/Row';
import { TextInput } from '../components/TextInput';
import { openItem } from '../nav/open';

export interface SearchProps {
  kinds?: Kind[];
  categoryId?: string;
  title?: string;
}

export const DEBOUNCE_MS = 300;

/** Devuelve `value` cuando lleva `ms` sin cambiar (empieza con el valor inicial, sin esperar). */
export function useDebounced<T>(value: T, ms: number): T {
  const [applied, setApplied] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setApplied(value), ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);
  return applied;
}

export interface SearchResultsProps {
  /** Texto ya aplicado (tras la espera de 300 ms). */
  query: string;
  kinds: Kind[];
  categoryId?: string;
}

/** Resultados: filas por tipo en la búsqueda general; rejilla en la acotada; mensaje si no hay nada. */
export function SearchResults({ query, kinds, categoryId }: SearchResultsProps) {
  const general = kinds.length > 1 && categoryId === undefined;
  const results = query.trim() ? search(query, { kinds, categoryId }) : [];
  if (query.trim() !== '' && results.length === 0) return <p class="empty-text">{t('search.noResults')}</p>;
  if (results.length === 0) return null;
  if (general) {
    const groups = kinds
      .map((k) => ({ kind: k, items: results.filter((r) => r.kind === k) }))
      .filter((g) => g.items.length > 0);
    return (
      <RowList
        id="search-rows"
        rows={groups.map((g) => ({
          id: g.kind,
          title: t(g.kind === 'movie' ? 'tabs.movies' : g.kind === 'series' ? 'tabs.series' : 'tabs.live'),
          count: g.items.length,
          card: (i: number) => itemToCard(g.items[i]),
        }))}
        onSelect={(r, c) => openItem(groups[r].items[c])}
      />
    );
  }
  return <Grid id="search-grid" count={results.length} card={(i) => itemToCard(results[i])} onSelect={(i) => openItem(results[i])} />;
}

/** Pantalla "Buscar en…" (Películas, Series, Canales en directo o una categoría). */
export function Search({ kinds, categoryId, title }: SearchProps) {
  const scopeKinds: Kind[] = kinds && kinds.length ? kinds : ['movie', 'series'];
  const [text, setText] = useState('');
  // Los resultados se actualizan 300 ms después de la última tecla (FR-019).
  const applied = useDebounced(text, DEBOUNCE_MS);

  return (
    <div class="screen screen-search">
      <h1 class="screen-title">{categoryId !== undefined ? t('search.inCategory') : t('search.inScope', { scope: title || '' })}</h1>
      <div class="search-input">
        <TextInput id="search-input" label={t('search.field')} value={text} placeholder={t('search.placeholder')} onInput={setText} autofocus />
      </div>
      <SearchResults query={applied} kinds={scopeKinds} categoryId={categoryId} />
    </div>
  );
}
