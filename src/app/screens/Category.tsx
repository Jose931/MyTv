import { useState } from 'preact/hooks';
import { getSections } from '../../core/catalog';
import { t } from '../../core/i18n';
import type { CatalogItem, Kind } from '../../core/types';
import { Buttons } from '../components/Buttons';
import { itemToCard } from '../components/Card';
import { ChannelPanel } from '../components/ChannelPanel';
import { Grid } from '../components/Grid';
import { openItem } from '../nav/open';
import { router } from '../nav/router';

/** Todos los títulos de una categoría, en rejilla y en el orden de FR-012. */
export function Category({ kind, categoryId }: { kind: Kind; categoryId: string }) {
  const section = getSections(kind).filter((s) => s.id === categoryId)[0];
  const [focused, setFocused] = useState<CatalogItem | null>(null);
  const items = section ? section.items : [];

  return (
    <div class="screen screen-category">
      <h1 class="screen-title">{section ? section.name : ''}</h1>
      <Buttons
        id="category-search"
        layout="row"
        autofocus={false}
        buttons={[{ label: t('search.inCategory'), onPress: () => router.push('Search', { kinds: [kind], categoryId, title: section ? section.name : '' }) }]}
      />
      {kind === 'live' ? <ChannelPanel item={focused} /> : null}
      <Grid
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
