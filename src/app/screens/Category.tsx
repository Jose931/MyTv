import { useMemo, useState } from 'preact/hooks';
import { getSections } from '../../core/catalog';
import { t } from '../../core/i18n';
import { sortItems } from '../../core/sort';
import type { CatalogItem, Kind } from '../../core/types';
import { Buttons } from '../components/Buttons';
import { itemToCard } from '../components/Card';
import { ChannelPanel } from '../components/ChannelPanel';
import { Grid } from '../components/Grid';
import { sortButtonSpec, useSortOrder } from '../components/SortButton';
import { openItem } from '../nav/open';
import { router } from '../nav/router';

/** Todos los títulos de una categoría, en rejilla y en el orden de FR-012. */
export function Category({ kind, categoryId }: { kind: Kind; categoryId: string }) {
  const section = getSections(kind).filter((s) => s.id === categoryId)[0];
  const [focused, setFocused] = useState<CatalogItem | null>(null);
  const sortable = kind !== 'live';
  const [order, chooseOrder] = useSortOrder();
  // Se ordena solo al cambiar la categoría o el orden, no al mover el foco (spec 007, research D-04).
  const items = useMemo(() => {
    const all = section ? section.items : [];
    return sortable ? sortItems(all, order) : all;
  }, [section ? section.items : null, order, sortable]);

  const buttons = [{ label: t('search.inCategory'), onPress: () => router.push('Search', { kinds: [kind], categoryId, title: section ? section.name : '' }) }];
  if (sortable) buttons.push(sortButtonSpec(order, chooseOrder));

  return (
    <div class="screen screen-category">
      <h1 class="screen-title">{section ? section.name : ''}</h1>
      <Buttons id="category-search" layout="row" autofocus={false} buttons={buttons} />
      {kind === 'live' ? <ChannelPanel item={focused} /> : null}
      <Grid
        key={sortable ? order : ''}
        id="category-grid"
        autofocus
        count={items.length}
        card={(i) => itemToCard(items[i])}
        onSelect={(i) => openItem(items[i])}
        onFocusItem={kind === 'live' ? (i) => setFocused(items[i] || null) : undefined}
      />
    </div>
  );
}
