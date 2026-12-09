// Buscador: general (películas y series, agrupadas por tipo en filas) o dentro de un apartado/categoría (rejilla).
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
  embedded?: boolean;
}

const DEBOUNCE_MS = 300;

export function Search({ kinds, categoryId, title, embedded }: SearchProps) {
  const scopeKinds: Kind[] = kinds && kinds.length ? kinds : ['movie', 'series'];
  const general = scopeKinds.length > 1 && categoryId === undefined;
  const [text, setText] = useState('');
  const [applied, setApplied] = useState('');

  // Los resultados se actualizan 300 ms después de la última tecla (FR-019).
  useEffect(() => {
    const timer = window.setTimeout(() => setApplied(text), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text]);

  const results = applied.trim() ? search(applied, { kinds: scopeKinds, categoryId }) : [];
  const noResults = applied.trim() !== '' && results.length === 0;

  const body = () => {
    if (noResults) return <p class="empty-text">{t('search.noResults')}</p>;
    if (results.length === 0) return null;
    if (general) {
      const groups = scopeKinds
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
  };

  return (
    <div class={embedded ? 'search' : 'screen screen-search'}>
      {!embedded ? <h1 class="screen-title">{categoryId !== undefined ? t('search.inCategory') : t('search.inScope', { scope: title || '' })}</h1> : null}
      <div class="search-input">
        <TextInput id="search-input" label={t('search.field')} value={text} placeholder={t('search.placeholder')} onInput={setText} autofocus />
      </div>
      {body()}
    </div>
  );
}
