// Buscador: general (películas y series, agrupadas por tipo en filas) o dentro de un apartado/categoría (rejilla).
// `SearchResults` lo usan la pantalla "Buscar en…" y la lupa del menú superior (spec 003, research D-14).
import { useEffect, useMemo, useState } from 'preact/hooks';
import { search } from '../../core/catalog';
import { t } from '../../core/i18n';
import { sortItems } from '../../core/sort';
import type { CatalogItem, Kind } from '../../core/types';
import { itemToCard } from '../components/Card';
import { Grid } from '../components/Grid';
import { RowList } from '../components/Row';
import { SortButton, useSortOrder } from '../components/SortButton';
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
  /** Identificador de la zona del desplegable de orden (distinto si hay dos resultados montados a la vez). */
  sortId?: string;
}

/**
 * Resultados: filas por tipo en la búsqueda general; rejilla en la acotada; mensaje si no hay nada. En películas y
 * series, con texto aplicado, lleva encima el desplegable de orden (spec 007, FR-001): cada grupo de la búsqueda
 * general se ordena por separado, después de separarlos (FR-009). Los canales no se ordenan.
 */
export function SearchResults({ query, kinds, categoryId, sortId }: SearchResultsProps) {
  const general = kinds.length > 1 && categoryId === undefined;
  const text = query.trim();
  const sortable = kinds.some((k) => k !== 'live');
  const [order, chooseOrder] = useSortOrder();
  const kindsKey = kinds.join(',');

  // Se vuelve a calcular solo si cambia el texto, el ámbito o el orden, no al mover el foco.
  const results = useMemo(() => {
    const found = text ? search(query, { kinds, categoryId }) : [];
    if (!sortable) return found;
    if (!general) return sortItems(found, order);
    // Búsqueda general: primero se separan por tipo y después se ordena cada grupo.
    let out: CatalogItem[] = [];
    kinds.forEach((k) => {
      const group = found.filter((r) => r.kind === k);
      out = out.concat(k === 'live' ? group : sortItems(group, order));
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, kindsKey, categoryId, order]);

  if (text === '') return null;
  const button = sortable ? <SortButton id={sortId || 'search-sort'} order={order} onChange={chooseOrder} /> : null;
  if (results.length === 0) {
    return (
      <>
        {button}
        <p class="empty-text">{t('search.noResults')}</p>
      </>
    );
  }
  if (general) {
    const groups = kinds
      .map((k) => ({ kind: k, items: results.filter((r) => r.kind === k) }))
      .filter((g) => g.items.length > 0);
    return (
      <>
        {button}
        <RowList
          key={sortable ? order : ''}
          id="search-rows"
          rows={groups.map((g) => ({
            id: g.kind,
            title: t(g.kind === 'movie' ? 'tabs.movies' : g.kind === 'series' ? 'tabs.series' : 'tabs.live'),
            count: g.items.length,
            card: (i: number) => itemToCard(g.items[i]),
          }))}
          onSelect={(r, c) => openItem(groups[r].items[c])}
        />
      </>
    );
  }
  return (
    <>
      {button}
      <Grid key={sortable ? order : ''} id="search-grid" count={results.length} card={(i) => itemToCard(results[i])} onSelect={(i) => openItem(results[i])} />
    </>
  );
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
