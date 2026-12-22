import { useState } from 'preact/hooks';
import { changePassword } from '../../core/account-api';
import { t } from '../../core/i18n';
import { withSession } from '../../core/sync';
import { Buttons } from '../components/Buttons';
import { showDialog } from '../components/Dialog';
import { TextInput } from '../components/TextInput';
import { Logo } from '../components/Logo';
import { useMainForm, validPassword } from '../nav/main-form';
import { router } from '../nav/router';

/** Cambiar la contraseña de MAIN (FR-008). Los demás dispositivos tendrán que volver a entrar; este sigue dentro. */
export function PasswordChange() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const { busy, fail, send, text } = useMainForm();

  const submit = () => {
    if (busy) return;
    if (!validPassword(current)) return fail({ field: 'current', key: 'main.shortPassword' });
    if (!validPassword(next)) return fail({ field: 'password', key: 'main.shortPassword' });
    if (next !== repeat) return fail({ field: 'repeat', key: 'main.mismatch' });
    const back = () => void router.back();
    void send(
      () => withSession((token) => changePassword(token, current, next)),
      () => showDialog({ message: t('settings.passwordChanged'), buttons: [{ label: t('common.accept'), onPress: back }], onDismiss: back }),
      'current',
    );
  };

  return (
    <div class="screen screen-login">
      <Logo />
      <div class="login-form">
        <h2 class="login-title">{t('settings.changePassword')}</h2>
        <TextInput id="main-current" label={t('settings.currentPassword')} type="password" value={current} onInput={setCurrent} warning={text('current')} autofocus />
        <TextInput id="main-password" label={t('settings.newPassword')} type="password" value={next} onInput={setNext} warning={text('password')} />
        <TextInput id="main-repeat" label={t('main.passwordRepeat')} type="password" value={repeat} onInput={setRepeat} warning={text('repeat')} onEnter={submit} />
        <Buttons id="main-actions" layout="column" buttons={[{ label: t('common.save'), onPress: submit, disabled: busy }]} />
      </div>
    </div>
  );
}
