import { useEffect, useState } from 'preact/hooks';
import { onCatalogChange } from '../core/catalog';
import { onLanguageChange } from '../core/i18n';
import { getPlatform } from '../platform';
import { BackButton } from './components/BackButton';
import { DialogHost } from './components/Dialog';
import { router } from './nav/router';
import type { ScreenEntry } from './nav/router';
import { Category } from './screens/Category';
import { ChannelGuide } from './screens/ChannelGuide';
import { ErrorLog } from './screens/ErrorLog';
import { Home } from './screens/Home';
import { Loading } from './screens/Loading';
import { Login } from './screens/Login';
import { MovieDetail } from './screens/MovieDetail';
import { Player } from './screens/Player';
import { Search } from './screens/Search';
import { SeriesDetail } from './screens/SeriesDetail';
import { Updating } from './screens/Updating';

function Screen({ entry }: { entry: ScreenEntry }) {
  const p = entry.params as any;
  switch (entry.name) {
    case 'Login': return <Login />;
    case 'Loading': return <Loading origin={p.origin} />;
    case 'Home': return <Home tab={p.tab} />;
    case 'Category': return <Category kind={p.kind} categoryId={p.categoryId} />;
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
const NO_BACK_BUTTON = ['Home', 'Login', 'Loading', 'Player', 'Updating'];

export function App() {
  const [, force] = useState(0);
  useEffect(() => {
    const bump = () => force((n) => n + 1);
    const offs = [router.subscribe(bump), onLanguageChange(bump), onCatalogChange(bump)];
    bump(); // por si el arranque ya cambió de pantalla antes de suscribirnos
    return () => offs.forEach((off) => off());
  }, []);

  const entry = router.current();
  const showBack = getPlatform().id === 'windows' && entry !== null && NO_BACK_BUTTON.indexOf(entry.name) < 0;
  return (
    <div class={'app-root' + (showBack ? ' has-back' : '')}>
      {showBack ? <BackButton /> : null}
      {entry ? <Screen key={entry.key} entry={entry} /> : null}
      <DialogHost />
    </div>
  );
}
