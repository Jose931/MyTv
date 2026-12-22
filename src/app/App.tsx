import { useEffect, useState } from 'preact/hooks';
import { onCatalogChange } from '../core/catalog';
import { onLanguageChange } from '../core/i18n';
import { onRemoteChange } from '../core/lists';
import { getPlatform } from '../platform';
import { BackButton } from './components/BackButton';
import { DialogHost } from './components/Dialog';
import { SideMenu } from './components/SideMenu';
import { router } from './nav/router';
import type { ScreenEntry } from './nav/router';
import { Category } from './screens/Category';
import { ChannelGuide } from './screens/ChannelGuide';
import { ErrorLog } from './screens/ErrorLog';
import { Home } from './screens/Home';
import { Loading } from './screens/Loading';
import { IptvLogin } from './screens/IptvLogin';
import { MainForgot } from './screens/MainForgot';
import { MainLogin } from './screens/MainLogin';
import { MainSignup } from './screens/MainSignup';
import { MovieDetail } from './screens/MovieDetail';
import { PasswordChange } from './screens/PasswordChange';
import { PasswordConfirm } from './screens/PasswordConfirm';
import { Player } from './screens/Player';
import { ProfileEdit } from './screens/ProfileEdit';
import { Profiles } from './screens/Profiles';
import { Search } from './screens/Search';
import { SeriesDetail } from './screens/SeriesDetail';
import { Updating } from './screens/Updating';

function Screen({ entry }: { entry: ScreenEntry }) {
  const p = entry.params as any;
  switch (entry.name) {
    case 'MainLogin': return <MainLogin />;
    case 'MainSignup': return <MainSignup />;
    case 'MainForgot': return <MainForgot />;
    case 'PasswordConfirm': return <PasswordConfirm />;
    case 'PasswordChange': return <PasswordChange />;
    case 'IptvLogin': return <IptvLogin fromSettings={p.fromSettings} />;
    case 'Profiles': return <Profiles editing={p.editing} />;
    case 'ProfileEdit': return <ProfileEdit id={p.id} />;
    case 'Loading': return <Loading origin={p.origin} />;
    case 'Home': return <Home tab={p.tab} side={p.side} query={p.query} />;
    case 'Category': return <Category kind={p.kind} categoryId={p.categoryId} all={p.all} />;
    case 'MovieDetail': return <MovieDetail id={p.id} />;
    case 'SeriesDetail': return <SeriesDetail id={p.id} />;
    case 'Search': return <Search kinds={p.kinds} categoryId={p.categoryId} title={p.title} />;
    case 'Player': return <Player {...p} />;
    case 'ChannelGuide': return <ChannelGuide id={p.id} />;
    case 'ErrorLog': return <ErrorLog />;
    case 'Updating': return <Updating version={p.version} onFinished={p.onFinished} />;
    default: return null;
  }
}

/** Pantallas en las que NO se pinta el botón ← Atrás (en el reproductor va en los controles). */
const NO_BACK_BUTTON = ['Home', 'Loading', 'Player', 'Updating'];

/**
 * Pantallas apiladas sobre una pestaña que muestran el menú lateral de esa pestaña (spec 003, FR-010).
 * La pantalla de inicio pinta el suyo.
 */
const SIDE_MENU_SCREENS = ['Category', 'Search', 'MovieDetail', 'SeriesDetail', 'ChannelGuide'];

export function App() {
  const [, force] = useState(0);
  useEffect(() => {
    const bump = () => force((n) => n + 1);
    const offs = [router.subscribe(bump), onLanguageChange(bump), onCatalogChange(bump), onRemoteChange(bump)];
    bump(); // por si el arranque ya cambió de pantalla antes de suscribirnos
    return () => offs.forEach((off) => off());
  }, []);

  const entry = router.current();
  // Primera pantalla pintada: el cargador de la TV da esta versión por buena (spec 006, FR-014).
  const painted = entry !== null;
  useEffect(() => {
    const { loader } = getPlatform();
    if (painted && loader) loader.ready();
  }, [painted]);
  const showBack = getPlatform().id === 'windows' && entry !== null && router.depth() > 1 && NO_BACK_BUTTON.indexOf(entry.name) < 0;
  // Menú lateral en las pantallas apiladas: el de la pestaña activa del inicio que hay debajo (FR-010).
  const root = router.root();
  const rootTab = root && root.name === 'Home' ? root.params.tab || 'all' : null;
  const showSide = entry !== null && entry !== root && rootTab !== null && rootTab !== 'settings' && SIDE_MENU_SCREENS.indexOf(entry.name) >= 0;
  return (
    <div class={'app-root' + (showBack ? ' has-back' : '') + (showSide ? ' has-side' : '') + (entry && entry.name === 'Player' ? ' on-player' : '')}>
      {showBack ? <BackButton /> : null}
      {entry ? <Screen key={entry.key} entry={entry} /> : null}
      {showSide && entry && root ? (
        <SideMenu
          key={entry.key}
          tab={rootTab}
          selected={root.params.side || null}
          // Elegir una entrada cierra las pantallas de encima y muestra la rejilla (FR-010a, research D-02).
          onSelect={(id) => router.popToRoot({ side: id, query: '', searchRestore: null, sideFocus: true })}
        />
      ) : null}
      <DialogHost />
    </div>
  );
}
