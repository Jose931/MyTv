import { useState } from 'preact/hooks';
import { getItem, liveSummary, recentMovies, recentSeries } from '../../core/catalog';
import { t } from '../../core/i18n';
import { list as myList } from '../../core/mylist';
import { listProgress } from '../../core/progress';
import type { WatchProgress } from '../../core/progress';
import { dismissExpiryWarning, getSession, isExpiryWarningDismissed, shouldWarnExpiry } from '../../core/session';
import type { CatalogItem } from '../../core/types';
import { Banner } from '../components/Banner';
import { Buttons } from '../components/Buttons';
import { itemToCard } from '../components/Card';
import type { CardData } from '../components/Card';
import { RowList } from '../components/Row';
import type { RowData } from '../components/Row';
import { openItem } from '../nav/open';
import { router } from '../nav/router';
import { Search } from './Search';
import { Section } from './Section';
import { Settings } from './Settings';

type Tab = 'all' | 'movie' | 'series' | 'live' | 'search' | 'settings';

const TABS: Array<{ id: Tab; key: string }> = [
  { id: 'all', key: 'tabs.all' },
  { id: 'movie', key: 'tabs.movies' },
  { id: 'series', key: 'tabs.series' },
  { id: 'live', key: 'tabs.live' },
  { id: 'search', key: 'tabs.search' },
  { id: 'settings', key: 'tabs.settings' },
];

/** Abre una entrada de Seguir viendo: reproduce desde el punto guardado. */
export function resumeProgress(p: WatchProgress): void {
  if (p.kind === 'movie') {
    router.push('Player', { kind: 'movie', id: p.itemId, title: p.title, image: p.image, ext: p.ext, startSec: p.positionSec });
  } else {
    router.push('Player', {
      kind: 'episode',
      episode: { id: p.itemId, seriesId: p.seriesId, season: p.season, number: p.episode, title: p.title, durationSec: p.durationSec, ext: p.ext },
      seriesTitle: p.title,
      image: p.image,
      startSec: p.positionSec,
    });
  }
}

function progressCard(p: WatchProgress): CardData {
  return {
    key: 'progress:' + p.key,
    kind: p.kind === 'movie' ? 'movie' : 'series',
    title: p.title,
    image: p.image,
    category: '',
    subtitle: p.kind === 'episode' && p.season !== null ? 'T' + p.season + ' E' + p.episode : undefined,
    progress: p.durationSec > 0 ? p.positionSec / p.durationSec : 0,
  };
}

interface AllRow extends RowData {
  open: (col: number) => void;
  goTab?: Tab;
}

function buildAllRows(accountId: string): AllRow[] {
  const rows: AllRow[] = [];

  const progress = listProgress(accountId);
  if (progress.length > 0) {
    rows.push({ id: 'continue', title: t('home.continueWatching'), count: progress.length, card: (i) => progressCard(progress[i]), open: (c) => resumeProgress(progress[c]) });
  }

  const mine = myList(accountId)
    .map((m) => getItem(m.kind, m.itemId))
    .filter((x): x is CatalogItem => !!x);
  if (mine.length > 0) {
    rows.push({ id: 'mylist', title: t('home.myList'), count: mine.length, card: (i) => itemToCard(mine[i]), open: (c) => openItem(mine[c]) });
  }

  const add = (id: string, title: string, items: CatalogItem[], goTab: Tab) => {
    if (items.length > 0) rows.push({ id, title, count: items.length, card: (i) => itemToCard(items[i]), more: true, goTab, open: (c) => openItem(items[c]) });
  };
  add('recent-movies', t('home.recentMovies'), recentMovies(30), 'movie');
  add('recent-series', t('home.recentSeries'), recentSeries(30), 'series');
  add('live', t('home.liveChannels'), liveSummary(30), 'live');
  return rows;
}

function AllTab({ accountId, goTab }: { accountId: string; goTab: (t: Tab) => void }) {
  const rows = buildAllRows(accountId);
  if (rows.length === 0) return <p class="empty-text">{t('home.empty')}</p>;
  return (
    <RowList
      id="all-rows"
      autofocus
      rows={rows}
      onSelect={(r, c) => rows[r].open(c)}
      onMore={(r) => {
        const tab = rows[r].goTab;
        if (tab) goTab(tab);
      }}
    />
  );
}

export function Home({ tab }: { tab?: Tab }) {
  const session = getSession();
  const [current, setCurrent] = useState<Tab>(tab || 'all');
  const [bannerOpen, setBannerOpen] = useState(!isExpiryWarningDismissed());

  const go = (next: Tab) => {
    router.updateParams({ tab: next });
    setCurrent(next);
  };

  const showBanner = !!session && bannerOpen && shouldWarnExpiry(session.expiresAt, Date.now());

  return (
    <div class="screen screen-home">
      {showBanner && session ? (
        <Banner
          expiresAt={session.expiresAt as number}
          onClose={() => {
            dismissExpiryWarning();
            setBannerOpen(false);
          }}
        />
      ) : null}
      <Buttons
        id="home-tabs"
        layout="row"
        autofocus={false}
        className="tabs"
        buttons={TABS.map((x) => ({ label: t(x.key), active: current === x.id, onPress: () => go(x.id) }))}
      />
      <div class="home-content" key={current}>
        {current === 'all' && session ? <AllTab accountId={session.accountId} goTab={go} /> : null}
        {current === 'movie' ? <Section kind="movie" /> : null}
        {current === 'series' ? <Section kind="series" /> : null}
        {current === 'live' ? <Section kind="live" /> : null}
        {current === 'search' ? <Search embedded /> : null}
        {current === 'settings' ? <Settings /> : null}
      </div>
    </div>
  );
}
