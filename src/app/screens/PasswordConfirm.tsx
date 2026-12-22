import { useState } from 'preact/hooks';
import { verifyPassword } from '../../core/account-api';
import { t } from '../../core/i18n';
import { withSession } from '../../core/sync';
import { Buttons } from '../components/Buttons';
import { TextInput } from '../components/TextInput';
import { Logo } from '../components/Logo';
import { prefillIptv } from '../nav/drafts';
import { useMainForm, validPassword } from '../nav/main-form';
import { router } from '../nav/router';

/** Contraseña de MAIN antes de cambiar de IPTV (FR-014), con los mismos avisos y bloqueo que al entrar. */
export function PasswordConfirm() {
  const [password, setPassword] = useState('');
  const { busy, fail, send, text } = useMainForm();

  const submit = () => {
    if (busy) return;
    if (!validPassword(password)) return fail({ field: 'password', key: 'main.shortPassword' });
    void send(
      () => withSession((token) => verifyPassword(token, password)),
      () => {
        prefillIptv(null);
        router.replace('IptvLogin', { fromSettings: true }); // Atrás vuelve a Ajustes, no aquí
      },
    );
  };

  return (
    <div class="screen screen-login">
      <Logo />
      <div class="login-form">
        <h2 class="login-title">{t('settings.confirmMain')}</h2>
        <TextInput id="main-password" label={t('main.password')} type="password" value={password} onInput={setPassword} warning={text('password')} onEnter={submit} autofocus />
        <Buttons id="main-actions" layout="column" buttons={[{ label: t('common.continue'), onPress: submit, disabled: busy }]} />
      </div>
    </div>
  );
}
