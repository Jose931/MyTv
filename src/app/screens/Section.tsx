// Pestañas Películas / Series / Canales en directo: una fila por categoría del proveedor.
import { useState } from 'preact/hooks';
import { getSections } from '../../core/catalog';
import { t } from '../../core/i18n';
import type { CatalogItem, Kind } from '../../core/types';
import { Buttons } from '../components/Buttons';
import { ChannelPanel } from '../components/ChannelPanel';
import { itemToCard } from '../components/Card';
import { RowList } from '../components/Row';
import { openItem } from '../nav/open';
import { router } from '../nav/router';

const TAB_KEY: Record<Kind, string> = { movie: 'tabs.movies', series: 'tabs.series', live: 'tabs.live' };

export function Section({ kind }: { kind: Kind }) {
  const sections = getSections(kind);
  const [focused, setFocused] = useState<CatalogItem | null>(null);
  const scopeName = t(TAB_KEY[kind]);

  if (sections.length === 0) {
    return (
      <div class="section">
        <p class="empty-text">{t('home.empty')}</p>
      </div>
    );
  }

  return (
    <div class="section">
      <Buttons
        id="section-search"
        layout="row"
        autofocus={false}
        buttons={(() => {
          const list = [{ label: t('search.inScope', { scope: scopeName }), onPress: () => router.push('Search', { kinds: [kind], title: scopeName }) }];
          // Películas y Series: todos los títulos juntos, con el desplegable de orden (spec 007).
          if (kind !== 'live') list.push({ label: t('section.viewAll', { scope: scopeName }), onPress: () => router.push('Category', { kind, all: true }) });
          return list;
        })()}
      />
      {kind === 'live' ? <ChannelPanel item={focused} /> : null}
      <RowList
        id={'section-rows-' + kind}
        autofocus
        rows={sections.map((s) => ({
          id: s.id,
          title: s.name,
          count: s.items.length,
          card: (i: number) => itemToCard(s.items[i]),
          more: true,
        }))}
        onMore={(r) => router.push('Category', { kind, categoryId: sections[r].id })}
        onSelect={(r, c) => openItem(sections[r].items[c])}
        onFocusItem={kind === 'live' ? (r, c) => setFocused(sections[r] && sections[r].items[c] ? sections[r].items[c] : null) : undefined}
      />
    </div>
  );
}
