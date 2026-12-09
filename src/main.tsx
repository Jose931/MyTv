import './polyfills';
import { render } from 'preact';
import { App } from './app/App';
import { handleAccountInvalid } from './app/nav/account';
import { showError } from './app/components/ErrorDialog';
import { installKeys } from './app/nav/keys';
import { router } from './app/nav/router';
import { AppError } from './core/errors';
import { downloadCatalog, loadSnapshot, needsRefresh, setCatalog } from './core/catalog';
import { getLanguage } from './core/i18n';
import { checkAccount, getSession } from './core/session';
import { getPlatform } from './platform';

const platform = getPlatform();
getLanguage(); // aplica el idioma guardado (y lang del documento)

// Escala la interfaz de 1920×1080 a la ventana (en la TV ya es 1920×1080).
function fit() {
  const app = document.getElementById('app');
  if (!app) return;
  const scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  app.style.transform = 'scale(' + scale + ')';
  app.style.left = (window.innerWidth - 1920 * scale) / 2 + 'px';
  app.style.top = (window.innerHeight - 1080 * scale) / 2 + 'px';
}
window.addEventListener('resize', fit);
fit();

installKeys(platform);
// Atrás en la pantalla de inicio: sale de la app en webOS; en Windows no hace nada.
router.setExitHandler(() => {
  if (platform.id === 'webos') platform.exit();
});

render(<App />, document.getElementById('app') as HTMLElement);

/** Comprobación de la cuenta tras mostrar Inicio (US5). */
function runAccountCheck() {
  checkAccount(platform)
    .then((info) => {
      if (info.status === 'expired') handleAccountInvalid('expired', info.expiresAt);
      else if (info.status === 'rejected' || info.status === 'bad_credentials') handleAccountInvalid('rejected');
    })
    .catch((e) => {
      if (!(e instanceof AppError)) return;
      if (e.type === 'no_connection' || e.type === 'server_timeout') {
        showError({ type: e.type, onRetry: runAccountCheck });
      }
    });
}

/** Actualización automática (> 24 h) en segundo plano y en silencio (FR-033). */
function silentRefresh() {
  const session = getSession();
  if (!session) return;
  downloadCatalog(platform, session).catch((e) => {
    if (e instanceof AppError && e.type === 'account_rejected') handleAccountInvalid('rejected');
  });
}

async function boot() {
  const session = getSession();
  if (!session) {
    router.resetTo('Login');
    return;
  }
  const snapshot = await loadSnapshot(session.accountId);
  if (!snapshot) {
    router.resetTo('Loading', { origin: 'Boot' });
    return;
  }
  setCatalog(snapshot);
  router.resetTo('Home');
  runAccountCheck();
  if (needsRefresh(snapshot.fetchedAt, Date.now())) silentRefresh();
}

void boot();
