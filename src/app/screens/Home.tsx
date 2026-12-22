import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { getCurrentProfile, getMain } from '../../core/account-store';
import { getItem, getSections, liveSummary, recentMovies, recentSeries } from '../../core/catalog';
import { t } from '../../core/i18n';
import { list as myList } from '../../core/mylist';
import { listProgress } from '../../core/progress';
import type { WatchProgress } from '../../core/progress';
import { dismissExpiryWarning, getSession, isExpiryWarningDismissed, shouldWarnExpiry } from '../../core/session';
import { continueFor, favoritesFor, kindOf } from '../../core/side-menu';
import { sortItems } from '../../core/sort';
import { onSynced } from '../../core/sync';
import type { Tab } from '../../core/side-menu';
import type { CatalogItem } from '../../core/types';
import { Banner } from '../components/Banner';
import { Buttons } from '../components/Buttons';
import type { ButtonSpec } from '../components/Buttons';
import { cardRating, itemToCard } from '../components/Card';
import type { CardData } from '../components/Card';
import { ChannelPanel } from '../components/ChannelPanel';
import { Grid } from '../components/Grid';
import { RowList } from '../components/Row';
import type { RowData } from '../components/Row';
import { SIDE_ZONE, SideMenu } from '../components/SideMenu';
import { SortButton, useSortOrder } from '../components/SortButton';
import { TextInput } from '../components/TextInput';
import { Logo } from '../components/Logo';
import { pushKeyHandler } from '../nav/keys';
import { openItem } from '../nav/open';
import { router } from '../nav/router';
import { spatial } from '../nav/spatial';
import type { FocusSnapshot } from '../nav/spatial';
import { DEBOUNCE_MS, SearchResults, useDebounced } from './Search';
import { Section } from './Section';
import { Settings } from './Settings';

/** Estado de la pantalla de inicio, guardado en sus parámetros (data-model §4). */
export interface HomeParams {
  tab: Tab;
  /** Entrada elegida del menú lateral; null = vista general. */
  side: string | null;
  /** Texto de la lupa; '' = sin resultados en pantalla. */
  query: string;
  /** Marca de un solo uso: la entrada se acaba de elegir (SideView pide el foco y la borra). */
  sideFocus?: boolean;
  /** Dónde vuelve el foco al cerrar la búsqueda. */
  searchRestore?: FocusSnapshot | null;
}

/** Pestañas del menú superior, después del recuadro del perfil y del botón 🔍 (FR-002; spec 008, FR-001). */
const TABS: Array<{ id: Tab; key: string }> = [
  { id: 'all', key: 'tabs.all' },
  { id: 'movie', key: 'tabs.movies' },
  { id: 'series', key: 'tabs.series' },
  { id: 'live', key: 'tabs.live' },
  { id: 'settings', key: 'tabs.settings' },
];

const SEARCH_ZONE = 'global-search';
const TABS_ZONE = 'home-tabs';
/** Zonas a las que no se devuelve el foco al cerrar la búsqueda: se usa el botón 🔍. */
const NOT_RESTORABLE = [SIDE_ZONE, TABS_ZONE, SEARCH_ZONE, 'back-button'];

/** Elegir un título de Seguir viendo abre su ficha; allí se decide si se retoma. */
function openProgress(p: WatchProgress): void {
  openItem(p.kind === 'movie' ? { kind: 'movie', id: p.itemId } : { kind: 'series', id: p.seriesId || '' });
}

/** La película, o la serie del episodio. Undefined si ya no está en el catálogo. */
function progressItem(p: WatchProgress): CatalogItem | undefined {
  return (p.kind === 'movie' ? getItem('movie', p.itemId) : getItem('series', p.seriesId || '')) || undefined;
}

/** Seguir viendo del perfil. Lo que no está en el catálogo se oculta, pero no se borra (research D-16). */
function visibleProgress(profile: string): WatchProgress[] {
  return listProgress(profile).filter(progressItem);
}

function progressCard(p: WatchProgress): CardData {
  const item = progressItem(p);
  return {
    key: 'progress:' + p.key,
    kind: p.kind === 'movie' ? 'movie' : 'series',
    title: p.title,
    image: item ? item.image : null,
    category: '',
    subtitle: p.kind === 'episode' && p.season !== null ? 'T' + p.season + ' E' + p.episode : undefined,
    progress: p.durationSec > 0 ? p.positionSec / p.durationSec : 0,
    ...cardRating(item),
  };
}

interface AllRow extends RowData {
  open: (col: number) => void;
  goTab?: Tab;
}

function buildAllRows(profile: string): AllRow[] {
  const rows: AllRow[] = [];

  const progress = visibleProgress(profile);
  if (progress.length > 0) {
    rows.push({ id: 'continue', title: t('home.continueWatching'), count: progress.length, card: (i) => progressCard(progress[i]), open: (c) => openProgress(progress[c]) });
  }

  const mine = myList(profile)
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

function AllTab({ profile, goTab }: { profile: string; goTab: (t: Tab) => void }) {
  const rows = buildAllRows(profile);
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

/**
 * Rejilla de la entrada elegida en el menú lateral (research D-12): Favoritos, Seguir viendo o una
 * categoría de la pestaña. Pide el foco al montarse solo si la entrada se acaba de elegir.
 */
function SideView({ tab, side, profile, onEmpty }: { tab: Tab; side: string; profile: string; onEmpty: () => void }) {
  const [focused, setFocused] = useState<CatalogItem | null>(null);
  const [, repaint] = useState(0);
  // El desplegable de orden solo sale en una categoría de Películas o Series (spec 007, FR-002).
  const sortable = side.indexOf('cat:') === 0 && (tab === 'movie' || tab === 'series');
  const [order, chooseOrder] = useSortOrder();
  let title = '';
  let emptyKey = 'home.empty';
  let items: CatalogItem[] = [];
  let count = 0;
  let card: (i: number) => CardData = (i) => itemToCard(items[i]);
  let open: (i: number) => void = (i) => openItem(items[i]);

  if (side === 'continue') {
    const list = continueFor(tab, visibleProgress(profile));
    title = t('side.continue');
    emptyKey = 'side.emptyContinue';
    count = list.length;
    card = (i) => progressCard(list[i]);
    open = (i) => openProgress(list[i]);
  } else {
    if (side === 'fav') {
      title = t('side.favorites');
      emptyKey = 'side.emptyFavorites';
      items = favoritesFor(tab, myList(profile))
        .map((m) => getItem(m.kind, m.itemId))
        .filter((x): x is CatalogItem => !!x);
    } else {
      const kind = kindOf(tab);
      const id = side.slice('cat:'.length);
      const section = kind ? getSections(kind).filter((s) => s.id === id)[0] : undefined;
      title = section ? section.name : '';
      items = section ? section.items : [];
    }
    count = items.length;
  }

  // Se ordena solo al cambiar la categoría o el orden, no al mover el foco (research D-04).
  const ordered = useMemo(() => (sortable ? sortItems(items, order) : items), [sortable ? items : null, order, sortable]);
  items = ordered;

  useEffect(() => {
    const root = router.root();
    if (!root || !root.params.sideFocus) return;
    router.updateParams({ sideFocus: false });
    if (count > 0) spatial.requestFocus({ zoneId: 'side-grid', row: 0, col: 0 });
    else onEmpty(); // sin elementos: a la pestaña activa del menú superior (research D-15)
  }, []);

  // En Canales en directo, el panel del canal arriba, como en "Ver todo" (si hay canales). En Todo, no.
  const live = tab === 'live' && count > 0;

  /**
   * Quitar un canal desde el panel estando en Favoritos (spec 007, FR-022a): desaparece de la lista y se selecciona el
   * que ocupa su posición, o el anterior si era el último. Sin canales, el aviso de siempre y el foco al menú superior.
   */
  const onFavoriteChange = (id: string, isFavorite: boolean) => {
    if (isFavorite) return;
    const was = items.map((i) => i.id).indexOf(id);
    const remaining = favoritesFor(tab, myList(profile))
      .map((m) => getItem(m.kind, m.itemId))
      .filter((x): x is CatalogItem => !!x);
    if (remaining.length === 0) {
      setFocused(null);
      repaint((n) => n + 1);
      onEmpty();
      return;
    }
    const pos = Math.max(0, Math.min(was < 0 ? 0 : was, remaining.length - 1));
    setFocused(remaining[pos]);
    repaint((n) => n + 1);
  };
  return (
    <div class="side-view">
      <h2 class="side-view-title">{title}</h2>
      {sortable ? <SortButton id="side-sort" order={order} onChange={chooseOrder} /> : null}
      {live ? <ChannelPanel item={focused} onFavoriteChange={side === 'fav' ? onFavoriteChange : undefined} /> : null}
      {count === 0 ? (
        <p class="empty-text">{t(emptyKey)}</p>
      ) : (
        <Grid
          key={sortable ? order : ''}
          id="side-grid"
          autofocus
          count={count}
          card={card}
          onSelect={open}
          onFocusItem={live ? (i) => setFocused(items[i] || null) : undefined}
        />
      )}
    </div>
  );
}

export function Home(props: { tab?: Tab; side?: string | null; query?: string }) {
  const session = getSession();
  const profile = getCurrentProfile();
  const root = router.root();
  const [current, setCurrent] = useState<Tab>(props.tab || 'all');
  const [side, setSide] = useState<string | null>(props.side || null);
  /** Cambia en cada elección del menú lateral: SideView se vuelve a montar y pide el foco. */
  const [viewKey, setViewKey] = useState(0);
  const [query, setQuery] = useState(props.query || '');
  // La lupa vuelve abierta si lo estaba al salir, también vacía (`searchRestore` solo existe con ella abierta; spec 008, US1-7).
  const [searchOpen, setSearchOpen] = useState(!!props.query || !!(root && root.params.searchRestore));
  const restoreFocus = useRef<FocusSnapshot | null>(root && root.params.searchRestore ? root.params.searchRestore : null);
  const [bannerOpen, setBannerOpen] = useState(!isExpiryWarningDismissed());
  const applied = useDebounced(query, DEBOUNCE_MS);
  // Tras cada sincronización se vuelve a pintar: el recuadro enseña la imagen o el nombre nuevos (spec 008, FR-008).
  const [, repaint] = useState(0);
  useEffect(() => onSynced(() => repaint((n) => n + 1)), []);

  // Recuadro del perfil en uso (spec 008, research D-01 a D-03). Si el perfil ya no está en la cuenta, no se pinta:
  // checkProfile, tras la sincronización, lleva a elegir perfil.
  const main = getMain();
  const me = main ? main.profiles.filter((p) => p.id === profile)[0] : undefined;
  /** Columnas que van delante de 🔍: 1 con el recuadro del perfil y 0 sin él. */
  const lead = me ? 1 : 0;
  /** El botón 🔍: va detrás del recuadro del perfil. */
  const searchButtonSnap: FocusSnapshot = { zoneId: TABS_ZONE, row: 0, col: lead };

  // Columna de una pestaña en el menú superior: detrás del recuadro y del botón 🔍 (este último no está con el campo abierto).
  const tabCol = (tab: Tab, open: boolean) => TABS.map((x) => x.id).indexOf(tab) + (open ? 0 : 1) + lead;

  const closeSearch = () => {
    const back = restoreFocus.current || searchButtonSnap;
    restoreFocus.current = null;
    router.updateParams({ query: '', searchRestore: null });
    setSearchOpen(false);
    setQuery('');
    spatial.requestFocus(back);
  };

  const openSearch = () => {
    const prev = spatial.previous();
    restoreFocus.current = !prev || NOT_RESTORABLE.indexOf(prev.zoneId) >= 0 ? searchButtonSnap : prev;
    router.updateParams({ searchRestore: restoreFocus.current });
    setSearchOpen(true);
    spatial.requestFocus({ zoneId: SEARCH_ZONE, row: 0, col: 0 });
  };

  const onSearchInput = (text: string) => {
    // Borrar todo el texto (si antes había alguno) cierra la búsqueda (FR-007).
    if (text === '' && query !== '') {
      closeSearch();
      return;
    }
    router.updateParams({ query: text });
    setQuery(text);
  };

  /** Pulsar una pestaña: cierra la búsqueda y muestra la vista general (FR-024, FR-027). */
  const go = (next: Tab) => {
    const wasOpen = searchOpen;
    router.updateParams({ tab: next, side: null, query: '', searchRestore: null });
    restoreFocus.current = null;
    setCurrent(next);
    setSide(null);
    setSearchOpen(false);
    setQuery('');
    // Con el campo abierto, el botón 🔍 vuelve y las pestañas se mueven una columna.
    if (wasOpen) spatial.requestFocus({ zoneId: TABS_ZONE, row: 0, col: tabCol(next, false) });
  };

  const selectSide = (id: string) => {
    router.updateParams({ side: id, sideFocus: true, query: '', searchRestore: null });
    restoreFocus.current = null;
    setSearchOpen(false);
    setQuery('');
    setSide(id);
    setViewKey((k) => k + 1);
  };

  const backToOverview = () => {
    router.updateParams({ side: null });
    setSide(null);
  };

  // Atrás: cierra la búsqueda o vuelve a la vista general. No actúa con el foco en el menú lateral
  // (allí Atrás solo lo cierra, US1-4). La búsqueda tiene preferencia.
  const latest = useRef({ searchOpen, side, closeSearch, backToOverview, activeCol: 0, lead: 0 });
  latest.current = { searchOpen, side, closeSearch, backToOverview, activeCol: tabCol(current, searchOpen), lead };
  useEffect(
    () =>
      pushKeyHandler((key) => {
        const zid = spatial.currentZoneId();
        // Con la lupa abierta, ← y → siguen el orden que se ve: [recuadro] [campo] [Todo] (spec 008, research D-04).
        // El campo es otra zona, así que dentro del menú superior el recuadro y Todo quedan juntos.
        if (latest.current.searchOpen && latest.current.lead === 1 && (key === 'left' || key === 'right')) {
          const snap = spatial.snapshot();
          if (zid === SEARCH_ZONE) {
            spatial.focusZone(TABS_ZONE, 0, key === 'left' ? 0 : 1);
            return true;
          }
          if (zid === TABS_ZONE && snap && ((snap.col === 0 && key === 'right') || (snap.col === 1 && key === 'left'))) {
            spatial.focusZone(SEARCH_ZONE, 0, 0);
            return true;
          }
        }
        // ↑ desde el contenido: al entrar en el menú superior, el foco va a la pestaña activa (no a 🔍).
        if (key === 'up' && zid !== TABS_ZONE && zid !== SIDE_ZONE) {
          if (spatial.move('up') && spatial.currentZoneId() === TABS_ZONE) spatial.focusZone(TABS_ZONE, 0, latest.current.activeCol);
          return true;
        }
        if (key !== 'back' || zid === SIDE_ZONE) return false;
        const s = latest.current;
        if (s.searchOpen) {
          s.closeSearch();
          return true;
        }
        if (s.side !== null) {
          s.backToOverview();
          return true;
        }
        return false;
      }),
    [],
  );

  const showBanner = !!session && bannerOpen && shouldWarnExpiry(session.expiresAt, Date.now());
  // Resultados de la lupa: mientras haya texto, 300 ms después de la última tecla (FR-006).
  const showResults = searchOpen && query.trim() !== '' && applied.trim() !== '';
  const hasSide = current !== 'settings' && !showResults;

  const tabButtons: ButtonSpec[] = TABS.map((x) => ({ label: t(x.key), active: current === x.id, onPress: () => go(x.id) }));
  const searchButton: ButtonSpec = { label: t('tabs.search'), icon: 'search', onPress: openSearch };
  // El recuadro abre "¿Quién está viendo?" encima de Inicio, igual que "Cambiar de perfil" de Ajustes (FR-004, D-02).
  const profileButton: ButtonSpec[] = me ? [{ label: me.name, avatar: { name: me.name, image: me.avatar }, onPress: () => router.push('Profiles') }] : [];
  const buttons = profileButton.concat(searchOpen ? [] : [searchButton], tabButtons);

  const overview = () => {
    if (current === 'all') return profile !== null ? <AllTab profile={profile} goTab={go} /> : null;
    if (current === 'settings') return <Settings />;
    return <Section kind={current} />;
  };

  return (
    <div class={'screen screen-home' + (hasSide ? ' has-side' : '') + (showBanner ? ' has-banner' : '')}>
      {showBanner && session ? (
        <Banner
          expiresAt={session.expiresAt as number}
          onClose={() => {
            dismissExpiryWarning();
            setBannerOpen(false);
          }}
        />
      ) : null}
      <div class={'topbar' + (me ? ' has-profile' : '')}>
        <Buttons id={TABS_ZONE} layout="row" autofocus={false} className="tabs" buttons={buttons} />
        {/* Después de las pestañas en la página (↓ va a los resultados), pero a la izquierda en pantalla. */}
        {searchOpen ? (
          <div class="topbar-search">
            <TextInput id={SEARCH_ZONE} label={t('search.field')} value={query} placeholder={t('search.placeholder')} onInput={onSearchInput} />
          </div>
        ) : null}
        {/* Sello de MyTv (spec 009): solo una marca, fuera de la navegación. */}
        <Logo seal />
      </div>
      {/* Durante la búsqueda la pestaña sigue montada pero oculta: vista, desplazamiento y foco se conservan. */}
      <div class="home-content" key={current} style={{ display: showResults ? 'none' : '' }}>
        {side !== null && current !== 'settings' && profile !== null ? (
          <SideView
            key={side + ':' + viewKey}
            tab={current}
            side={side}
            profile={profile}
            onEmpty={() => spatial.requestFocus({ zoneId: TABS_ZONE, row: 0, col: tabCol(current, false) })}
          />
        ) : (
          overview()
        )}
      </div>
      {showResults ? (
        <div class="home-content home-results">
          <SearchResults query={applied} kinds={['movie', 'series']} sortId="home-search-sort" />
        </div>
      ) : null}
      {hasSide ? (
        <SideMenu
          tab={current}
          selected={side}
          onSelect={selectSide}
          onTop={() => spatial.focusZone(TABS_ZONE, 0, tabCol(current, searchOpen))}
        />
      ) : null}
    </div>
  );
}
