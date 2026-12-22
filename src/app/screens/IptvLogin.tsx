import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { AccountError, putIptv } from '../../core/account-api';
import { getMain, saveMain } from '../../core/account-store';
import { clearCatalog } from '../../core/catalog';
import { AppError } from '../../core/errors';
import { t } from '../../core/i18n';
import { normalizeServer, ValidationError } from '../../core/server-url';
import { pendingChanges } from '../../core/lists';
import { saveSession, verifyIptv } from '../../core/session';
import type { Session } from '../../core/session';
import { syncNow, withSession } from '../../core/sync';
import { getPlatform } from '../../platform';
import { Buttons } from '../components/Buttons';
import type { ButtonSpec } from '../components/Buttons';
import { showDialog } from '../components/Dialog';
import { showError } from '../components/ErrorDialog';
import { TextInput } from '../components/TextInput';
import { Logo } from '../components/Logo';
import { signOut } from '../nav/account';
import { clearDrafts, iptvDraft as draft } from '../nav/drafts';
import { pushKeyHandler } from '../nav/keys';
import { router } from '../nav/router';
import { spatial } from '../nav/spatial';
import { goNext } from '../nav/start';

/**
 * Acceso a la IPTV (contracts/pantallas.md §3). El servidor y el usuario pueden venir ya escritos
 * (prefillIptv). Los datos se comprueban con el proveedor y, si valen, se guardan en la cuenta MAIN.
 * Atrás, mientras se comprueban, lo cancela.
 */
export function IptvLogin({ fromSettings }: { fromSettings?: boolean }) {
  const [entry] = useState(() => router.current());
  const [server, setServer] = useState(draft.server);
  const [username, setUsername] = useState(draft.username);
  const [password, setPassword] = useState(draft.password);
  const [warn, setWarn] = useState<{ server?: string; username?: string; password?: string }>({});
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** Ya se ha salido de esta pantalla. */
  const gone = () => router.current() !== entry;

  // Mientras se guarda en la cuenta ya no se puede cancelar.
  const saving = useRef(false);
  useLayoutEffect(() => pushKeyHandler(() => saving.current), []);

  const setField = (field: 'server' | 'username' | 'password', v: string) => {
    draft[field] = v;
    if (field === 'server') setServer(v);
    else if (field === 'username') setUsername(v);
    else setPassword(v);
  };

  const submit = async () => {
    if (busy) return;
    // Validación previa: aviso junto al campo, foco en él, sin showError ni registro (FR-033).
    try {
      normalizeServer(server);
    } catch (e) {
      if (e instanceof ValidationError) {
        setWarn({ server: t('login.badServer') });
        spatial.focusZone('login-server');
        return;
      }
    }
    if (!username.trim() || !password.trim()) {
      const emptyUser = !username.trim();
      setWarn(emptyUser ? { username: t('login.emptyCredentials') } : { password: t('login.emptyCredentials') });
      spatial.focusZone(emptyUser ? 'login-user' : 'login-pass');
      return;
    }
    setWarn({});
    setBusy(true);
    try {
      const session = await verifyIptv(getPlatform(), server, username, password);
      // Lo que falte por enviar pertenece a la IPTV anterior: antes de cambiar tiene que estar a salvo.
      if (pendingChanges().length > 0 && (await syncNow()) === 'offline') throw new AccountError('OFFLINE');
      if (gone()) return;
      await link(session);
    } catch (e) {
      onFailure(e, () => void submit());
    }
  };

  /** Guarda la IPTV en la cuenta y sigue el recorrido. `sameProvider`: respuesta a "¿Es el mismo proveedor?". */
  const link = async (session: Session, sameProvider?: boolean) => {
    saving.current = true;
    const data = { server: session.server, username: session.username, password: session.password };
    try {
      // Primero en la cuenta: si falla, aquí no cambia nada.
      await withSession((token) => putIptv(token, sameProvider === undefined ? data : { ...data, sameProvider }));
    } catch (e) {
      if (!(e instanceof AccountError) || e.code !== 'ASK_PROVIDER') throw e;
      saving.current = false;
      const answer = (same: boolean) => () => {
        setBusy(true);
        link(session, same).catch((err) => onFailure(err, answer(same)));
      };
      showDialog({
        message: t('iptv.sameProvider'),
        buttons: [{ label: t('common.yes'), onPress: answer(true) }, { label: t('common.no'), onPress: answer(false) }],
        onDismiss: () => {
          setBusy(false);
          // Cuando el diálogo ya se ha cerrado: al cerrarse devuelve el foco al primer campo.
          window.setTimeout(() => spatial.requestFocus({ zoneId: 'login-actions', row: 0, col: 0 }), 0);
        },
      });
      return;
    }
    const main = getMain();
    if (!main) return; // mientras tanto se cerró la sesión de MAIN
    // Por si la sincronización de después no llega: la copia local ya refleja lo guardado.
    saveMain({ ...main, iptv: { ...data, library: main.iptv ? main.iptv.library : '' } });
    saveSession(session);
    clearDrafts();
    await clearCatalog();
    const result = await syncNow();
    if (result !== 'revoked') goNext(result === 'ok');
  };

  const onFailure = (e: unknown, retry: () => void) => {
    saving.current = false;
    if (gone()) return;
    setBusy(false);
    if (e instanceof AccountError) {
      showError({ type: 'account_service', onRetry: retry });
    } else if (e instanceof ValidationError) {
      setWarn(e.field === 'server' ? { server: t('login.badServer') } : { username: t('login.emptyCredentials') });
    } else if (e instanceof AppError) {
      const retryable = e.type === 'no_connection' || e.type === 'server_timeout' || e.type === 'server_unreachable';
      showError({ type: e.type, params: e.params, onRetry: retryable ? retry : undefined });
    } else {
      showError({ type: 'server_unreachable' });
    }
  };

  const leave = async () => {
    if (leaving) return;
    setLeaving(true);
    await signOut();
    setLeaving(false);
  };

  const buttons: ButtonSpec[] = [
    { label: t('login.submit'), onPress: () => void submit(), disabled: busy },
    { label: t('login.errorLog'), onPress: () => router.push('ErrorLog'), disabled: busy },
  ];
  if (!fromSettings) buttons.push({ label: t('settings.logout'), hint: leaving ? t('common.loading') : undefined, onPress: () => void leave(), disabled: busy });

  return (
    <div class="screen screen-login">
      <Logo />
      <div class="login-form">
        <h2 class="login-title">{t('iptv.title')}</h2>
        <TextInput id="login-server" label={t('login.server')} value={server} placeholder="proveedor.tv:8080" onInput={(v) => setField('server', v)} warning={warn.server} autofocus />
        <TextInput id="login-user" label={t('login.username')} value={username} onInput={(v) => setField('username', v)} warning={warn.username} />
        <TextInput id="login-pass" label={t('login.password')} type="password" value={password} onInput={(v) => setField('password', v)} warning={warn.password} onEnter={() => void submit()} />
        <Buttons id="login-actions" layout="column" buttons={buttons} />
      </div>
    </div>
  );
}
