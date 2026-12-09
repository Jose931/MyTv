import { useState } from 'preact/hooks';
import { AppError } from '../../core/errors';
import { t } from '../../core/i18n';
import { normalizeServer, ValidationError } from '../../core/server-url';
import { login } from '../../core/session';
import { getPlatform } from '../../platform';
import { Buttons } from '../components/Buttons';
import { showError } from '../components/ErrorDialog';
import { TextInput } from '../components/TextInput';
import { router } from '../nav/router';
import { spatial } from '../nav/spatial';

// Lo escrito se conserva en memoria (no en disco) al ir al registro de errores y volver (US1-6).
const draft = { server: '', username: '', password: '' };

export function clearLoginDraft(): void {
  draft.server = '';
  draft.username = '';
  draft.password = '';
}

export function Login() {
  const [server, setServer] = useState(draft.server);
  const [username, setUsername] = useState(draft.username);
  const [password, setPassword] = useState(draft.password);
  const [warn, setWarn] = useState<{ server?: string; username?: string; password?: string }>({});
  const [busy, setBusy] = useState(false);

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
      await login(getPlatform(), server, username, password);
      clearLoginDraft();
      router.replace('Loading', { origin: 'Login' });
    } catch (e) {
      setBusy(false);
      if (e instanceof ValidationError) {
        setWarn(e.field === 'server' ? { server: t('login.badServer') } : { username: t('login.emptyCredentials') });
      } else if (e instanceof AppError) {
        const retryable = e.type === 'no_connection' || e.type === 'server_timeout' || e.type === 'server_unreachable';
        showError({ type: e.type, params: e.params, onRetry: retryable ? () => void submit() : undefined });
      } else {
        showError({ type: 'server_unreachable' });
      }
    }
  };

  return (
    <div class="screen screen-login">
      <h1 class="logo">MyTv</h1>
      <div class="login-form">
        <TextInput id="login-server" label={t('login.server')} value={server} placeholder="proveedor.tv:8080" onInput={(v) => setField('server', v)} warning={warn.server} autofocus />
        <TextInput id="login-user" label={t('login.username')} value={username} onInput={(v) => setField('username', v)} warning={warn.username} />
        <TextInput id="login-pass" label={t('login.password')} type="password" value={password} onInput={(v) => setField('password', v)} warning={warn.password} onEnter={() => void submit()} />
        <Buttons
          id="login-actions"
          layout="column"
          buttons={[
            { label: t('login.submit'), onPress: () => void submit(), disabled: busy },
            { label: t('login.errorLog'), onPress: () => router.push('ErrorLog') },
          ]}
        />
      </div>
    </div>
  );
}
