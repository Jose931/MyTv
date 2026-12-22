import { useRef, useState } from 'preact/hooks';
import { AccountError, login, signup } from '../../core/account-api';
import { t } from '../../core/i18n';
import { Buttons } from '../components/Buttons';
import { showError } from '../components/ErrorDialog';
import { TextInput } from '../components/TextInput';
import { Logo } from '../components/Logo';
import { mainDraft } from '../nav/drafts';
import { mainWarning, validEmail, validPassword } from '../nav/main-form';
import type { MainWarning } from '../nav/main-form';
import { spatial } from '../nav/spatial';
import { enterMain } from '../nav/start';

/** Alta de la cuenta MAIN (FR-002). */
export function MainSignup() {
  const [email, setEmail] = useState(mainDraft.email);
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [warn, setWarn] = useState<MainWarning | null>(null);
  const [busy, setBusy] = useState(false);
  // Correo de la cuenta ya creada: si después falló la conexión, Reintentar entra en ella en vez de crearla otra vez.
  const created = useRef<string | null>(null);

  const fail = (w: MainWarning) => {
    setWarn(w);
    spatial.focusZone('main-' + w.field);
  };

  const submit = async () => {
    if (busy) return;
    if (!validEmail(email)) return fail({ field: 'email', key: 'main.badEmail' });
    if (!validPassword(password)) return fail({ field: 'password', key: 'main.shortPassword' });
    if (password !== repeat) return fail({ field: 'repeat', key: 'main.mismatch' });
    setWarn(null);
    setBusy(true);
    try {
      const { token } = await (created.current === email ? login : signup)(email, password);
      created.current = email;
      if (await enterMain(email, token)) return;
      throw new AccountError('OFFLINE');
    } catch (e) {
      setBusy(false);
      const w = mainWarning(e);
      if (w) fail(w);
      else showError({ type: 'account_service', onRetry: () => void submit() });
    }
  };

  const text = (field: string) => (warn && warn.field === field ? t(warn.key, warn.params) : null);

  return (
    <div class="screen screen-login">
      <Logo />
      <div class="login-form">
        <TextInput
          id="main-email"
          label={t('main.email')}
          value={email}
          onInput={(v) => {
            mainDraft.email = v;
            setEmail(v);
          }}
          warning={text('email')}
          autofocus
        />
        <TextInput id="main-password" label={t('main.password')} type="password" value={password} onInput={setPassword} warning={text('password')} />
        <TextInput id="main-repeat" label={t('main.passwordRepeat')} type="password" value={repeat} onInput={setRepeat} warning={text('repeat')} onEnter={() => void submit()} />
        <Buttons id="main-actions" layout="column" buttons={[{ label: t('main.createAccount'), onPress: () => void submit(), disabled: busy }]} />
      </div>
    </div>
  );
}
