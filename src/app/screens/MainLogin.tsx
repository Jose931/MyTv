import { useState } from 'preact/hooks';
import { AccountError, login } from '../../core/account-api';
import { getLanguage, setLanguage, t } from '../../core/i18n';
import { Buttons } from '../components/Buttons';
import { showError } from '../components/ErrorDialog';
import { TextInput } from '../components/TextInput';
import { mainDraft } from '../nav/drafts';
import { mainWarning, validEmail, validPassword } from '../nav/main-form';
import type { MainWarning } from '../nav/main-form';
import { router } from '../nav/router';
import { spatial } from '../nav/spatial';
import { enterMain } from '../nav/start';

/** Acceso a la cuenta MAIN (contracts/pantallas.md §1 y §2). */
export function MainLogin() {
  const [email, setEmail] = useState(mainDraft.email);
  const [password, setPassword] = useState('');
  const [warn, setWarn] = useState<MainWarning | null>(null);
  const [busy, setBusy] = useState(false);
  const lang = getLanguage();

  const fail = (w: MainWarning) => {
    setWarn(w);
    spatial.focusZone('main-' + w.field);
  };

  const submit = async () => {
    if (busy) return;
    if (!validEmail(email)) return fail({ field: 'email', key: 'main.badEmail' });
    if (!validPassword(password)) return fail({ field: 'password', key: 'main.shortPassword' });
    setWarn(null);
    setBusy(true);
    try {
      const { token } = await login(email, password);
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
      <h1 class="logo">MyTv</h1>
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
        <TextInput id="main-password" label={t('main.password')} type="password" value={password} onInput={setPassword} warning={text('password')} onEnter={() => void submit()} />
        <Buttons
          id="main-actions"
          layout="column"
          buttons={[
            { label: t('main.signIn'), onPress: () => void submit(), disabled: busy },
            { label: t('main.createAccount'), onPress: () => router.push('MainSignup'), disabled: busy },
            // Se activa con la recuperación de la contraseña (T083).
            { label: t('main.forgot'), onPress: () => router.push('MainForgot'), disabled: true },
            { label: t('login.errorLog'), onPress: () => router.push('ErrorLog'), disabled: busy },
          ]}
        />
        <Buttons
          id="main-language"
          layout="row"
          className="login-language"
          buttons={[
            { label: t('settings.spanish'), active: lang === 'es', onPress: () => setLanguage('es') },
            { label: t('settings.english'), active: lang === 'en', onPress: () => setLanguage('en') },
          ]}
        />
      </div>
    </div>
  );
}
