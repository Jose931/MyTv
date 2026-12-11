import './polyfills';
import { render } from 'preact';
import { App } from './app/App';
import { handleAccountInvalid } from './app/nav/account';
import { showDialog } from './app/components/Dialog';
import { showError } from './app/components/ErrorDialog';
import { installKeys } from './app/nav/keys';
import { router } from './app/nav/router';
import { AppError } from './core/errors';
import { downloadCatalog, loadSnapshot, needsRefresh, setCatalog } from './core/catalog';
import { getLanguage, t } from './core/i18n';
import { checkAccount, getSession } from './core/session';
import type { Session } from './core/session';
import type { CatalogSnapshot } from './core/types';
import { checkForUpdate, outcomeFor } from './core/update';
import { getPlatform } from './platform';
import type { UpdateResult } from './platform/types';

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

/** Arranque normal de siempre: Acceso, Carga del catálogo o Inicio, según haya sesión y catálogo guardado. */
function continueBoot(session: Session | null, snapshot: CatalogSnapshot | null) {
  if (!session) {
    router.resetTo('Login');
    return;
  }
  if (!snapshot) {
    router.resetTo('Loading', { origin: 'Boot' });
    return;
  }
  setCatalog(snapshot);
  router.resetTo('Home');
  runAccountCheck();
  if (needsRefresh(snapshot.fetchedAt, Date.now())) silentRefresh();
}

async function boot() {
  const session = getSession();
  // La comprobación de actualización va EN PARALELO con la carga del catálogo (spec 002, U-03): con
  // conexión normal no suma tiempo, y sin red el proceso principal responde 'none' enseguida o a los 10 s.
  // Solo se comprueba aquí, al abrir la app (FR-015).
  const [check, snapshot] = await Promise.all([
    checkForUpdate(platform.updates),
    session ? loadSnapshot(session.accountId) : Promise.resolve(null),
  ]);
  if (check.status !== 'available') {
    continueBoot(session, snapshot);
    return;
  }
  router.resetTo('Updating', {
    version: check.version,
    onFinished: (result: UpdateResult) => {
      const outcome = outcomeFor(result);
      if (outcome.kind === 'installing') return; // la app se va a cerrar y a reabrir sola
      continueBoot(session, snapshot);
      // Solo un fallo de descarga o de instalación avisa; "Omitir" no (FR-017, FR-024).
      if (outcome.kind === 'continue-with-notice') {
        showDialog({ message: t('update.failed'), buttons: [{ label: t('common.accept') }], initialFocus: 0 });
      }
    },
  });
}

void boot();
