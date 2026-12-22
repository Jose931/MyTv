import { useState } from 'preact/hooks';
import { forgotPassword } from '../../core/account-api';
import { getLanguage, t } from '../../core/i18n';
import { Buttons } from '../components/Buttons';
import { showDialog } from '../components/Dialog';
import { TextInput } from '../components/TextInput';
import { Logo } from '../components/Logo';
import { mainDraft } from '../nav/drafts';
import { useMainForm, validEmail } from '../nav/main-form';
import { router } from '../nav/router';

/** Pide el correo para poner otra contraseña (FR-007). La contraseña se escribe en la página del enlace. */
export function MainForgot() {
  const [email, setEmail] = useState(mainDraft.email);
  const { busy, fail, send, text } = useMainForm();

  const submit = () => {
    if (busy) return;
    if (!validEmail(email)) return fail({ field: 'email', key: 'main.badEmail' });
    const back = () => void router.back();
    void send(
      () => forgotPassword(email, getLanguage()),
      () => showDialog({ message: t('main.mailSent'), buttons: [{ label: t('common.accept'), onPress: back }], onDismiss: back }),
    );
  };

  return (
    <div class="screen screen-login">
      <Logo />
      <div class="login-form">
        <h2 class="login-title">{t('main.forgot')}</h2>
        <TextInput
          id="main-email"
          label={t('main.email')}
          value={email}
          onInput={(v) => {
            mainDraft.email = v;
            setEmail(v);
          }}
          warning={text('email')}
          onEnter={submit}
          autofocus
        />
        <Buttons id="main-actions" layout="column" buttons={[{ label: t('main.sendMail'), onPress: submit, disabled: busy }]} />
      </div>
    </div>
  );
}
