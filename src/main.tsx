import './polyfills';
import { render } from 'preact';
import { App } from './app/App';
import { checkProfile, handleAccountInvalid, handleRevoked } from './app/nav/account';
import { installBackground } from './app/nav/background';
import { confirm, showDialog } from './app/components/Dialog';
import { showError } from './app/components/ErrorDialog';
import { installKeys } from './app/nav/keys';
import { installPointer } from './app/nav/pointer';
import { router } from './app/nav/router';
import { goNext, setOnHome } from './app/nav/start';
import { cleanOldVersions, getMain, setCurrentProfile } from './core/account-store';
import { AppError } from './core/errors';
import { downloadCatalog, getCatalog, loadSnapshot, needsRefresh, setCatalog } from './core/catalog';
import { getLanguage, t } from './core/i18n';
import { checkAccount, getSession } from './core/session';
import { onSynced, setOnRevoked, syncWithin } from './core/sync';
import type { SyncResult } from './core/sync';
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
installPointer(platform); // solo en Windows: manejo con el ratón como en un programa de ordenador (spec 008)
// Atrás en la primera pantalla: en la TV pregunta antes de salir, con "Cancelar" a la izquierda y con el foco
// (spec 008, FR-011 a FR-013). En Windows, Esc (o el botón "atrás" del ratón) quita la pantalla completa; en
// ventana normal no hace nada y no sale ningún aviso (FR-015, FR-019). Esc en un campo de texto no llega aquí.
router.setExitHandler(() => {
  if (platform.id === 'webos') confirm(t('exit.confirm'), t('exit.quit'), () => platform.exit());
  else if (platform.leaveFullScreen) platform.leaveFullScreen();
});

setOnRevoked(handleRevoked);
onSynced(checkProfile);

// Al entrar en Inicio por primera vez en cada apertura se comprueba la IPTV y se actualiza el contenido antiguo.
let checked = false;
setOnHome(() => {
  const catalog = getCatalog();
  if (checked || !catalog) return;
  checked = true;
  runAccountCheck();
  if (needsRefresh(catalog.fetchedAt, Date.now())) silentRefresh();
});

// Tras 30 minutos fuera sin reproducir es como abrir la app de nuevo (FR-016).
installBackground(platform, () => {
  checked = false;
  setCurrentProfile(null);
  router.resetTo('Profiles');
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
      if (e.type === 'bad_credentials') handleAccountInvalid('rejected'); // responde 401 o 403
      else if (e.type === 'no_connection' || e.type === 'server_timeout') {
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

/** Pantalla que toca según la cuenta, la IPTV y el catálogo guardados (spec 004, data-model §4). */
function continueBoot(synced: SyncResult, snapshot: CatalogSnapshot | null) {
  const session = getSession();
  if (session && snapshot && snapshot.accountId === session.accountId) setCatalog(snapshot);
  const step = goNext(synced === 'ok');
  if (synced === 'offline' && step !== 'MainLogin') {
    // Una vez por apertura: se sigue con la última copia (FR-029).
    showDialog({ message: t('sync.offline'), buttons: [{ label: t('common.accept') }] });
  }
}

/** Aviso del cargador de la TV (spec 006). Sale después de los demás, así que queda encima y se ve primero. */
function showLoaderNotice() {
  const loader = platform.loader;
  if (!loader) return;
  if (loader.notice === 'failed') {
    showDialog({ message: t('update.failed'), buttons: [{ label: t('common.accept') }], initialFocus: 0 });
  } else if (loader.notice === 'manual' && loader.manual) {
    // Se da por visto al cerrarlo, no al mostrarlo (D-14).
    const seen = () => loader.manualSeen();
    showDialog({
      message: t('update.manual', { version: loader.manual }),
      buttons: [{ label: t('common.accept'), onPress: seen }],
      initialFocus: 0,
      onDismiss: seen,
    });
  }
}

async function boot() {
  void cleanOldVersions();
  const session = getSession();
  // La comprobación de actualización va EN PARALELO con la carga del catálogo (spec 002, U-03) y con la
  // sincronización, que espera 5 s como mucho (spec 004, D-13): con
  // conexión normal no suma tiempo, y sin red el proceso principal responde 'none' enseguida o a los 10 s.
  // Solo se comprueba aquí, al abrir la app (FR-015).
  const [check, snapshot, synced] = await Promise.all([
    checkForUpdate(platform.updates),
    session ? loadSnapshot(session.accountId) : Promise.resolve(null),
    getMain() ? syncWithin(5000) : Promise.resolve<SyncResult>('revoked'),
  ]);
  if (check.status !== 'available') {
    continueBoot(synced, snapshot);
    showLoaderNotice();
    return;
  }
  router.resetTo('Updating', {
    version: check.version,
    onFinished: (result: UpdateResult) => {
      const outcome = outcomeFor(result);
      if (outcome.kind === 'installing') return; // la app se va a cerrar y a reabrir sola
      continueBoot(synced, snapshot);
      // Solo un fallo de descarga o de instalación avisa; "Omitir" no (FR-017, FR-024).
      if (outcome.kind === 'continue-with-notice') {
        showDialog({ message: t('update.failed'), buttons: [{ label: t('common.accept') }], initialFocus: 0 });
      }
    },
  });
}

void boot();
