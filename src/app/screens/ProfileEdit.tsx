import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { AccountError } from '../../core/account-api';
import { getCurrentProfile, getMain, setCurrentProfile } from '../../core/account-store';
import { profileName } from '../../core/account-types';
import { t } from '../../core/i18n';
import { addProfile, removeProfile, renameProfile } from '../../core/profiles';
import { syncNow } from '../../core/sync';
import { getPlatform } from '../../platform';
import { Avatar } from '../components/Avatar';
import { Buttons } from '../components/Buttons';
import type { ButtonSpec } from '../components/Buttons';
import { confirm, showDialog } from '../components/Dialog';
import { showError } from '../components/ErrorDialog';
import { TextInput } from '../components/TextInput';
import { pushKeyHandler } from '../nav/keys';
import { router } from '../nav/router';
import { spatial } from '../nav/spatial';
import { goNext } from '../nav/start';

const NOTICES: Record<string, string> = { MAX_PROFILES: 'profiles.max', LAST_PROFILE: 'profiles.last', PROFILE_GONE: 'profiles.gone' };

/** Crear (sin `id`) o editar un perfil (contracts/pantallas.md §5). Como primera pantalla, crea el primero de la cuenta. */
export function ProfileEdit({ id }: { id?: string }) {
  const [entry] = useState(() => router.current());
  const [first] = useState(() => !id && router.depth() === 1);
  const main = getMain();
  const profiles = main ? main.profiles : [];
  const profile = profiles.filter((p) => p.id === id)[0];
  const [name, setName] = useState(profile ? profile.name : '');
  const [warn, setWarn] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Guardando o eliminando: no se sale a medias.
  const busyRef = useRef(busy);
  busyRef.current = busy;
  useLayoutEffect(() => pushKeyHandler(() => busyRef.current), []);

  const warnName = (key: string) => {
    setWarn(key);
    spatial.focusZone('profile-name');
  };

  const onFail = (e: unknown, retry: () => void) => {
    if (router.current() !== entry) return; // p. ej. se cerró la sesión: ya se ha avisado
    setBusy(false);
    const code = e instanceof AccountError ? e.code : 'OFFLINE';
    if (code === 'SESSION_REVOKED') return;
    if (code === 'NAME_TAKEN') return warnName('profiles.nameTaken');
    if (code === 'INVALID') return warnName('profiles.badName');
    if (!NOTICES[code]) return showError({ type: 'account_service', onRetry: retry });
    // Los perfiles han cambiado en otro dispositivo: se avisa y se vuelve a la lista al día.
    if (code === 'PROFILE_GONE' && id === getCurrentProfile()) {
      setCurrentProfile(null);
      router.resetTo('Profiles');
    } else if (!first) router.back();
    showDialog({ message: t(NOTICES[code]), buttons: [{ label: t('common.accept') }] });
    void syncNow().then((result) => {
      if (first && result === 'ok' && router.current() === entry) goNext(true);
    });
  };

  const save = async () => {
    if (busy) return;
    const clean = profileName(name);
    if (clean === null) return warnName('profiles.badName');
    if (profile && clean === profile.name) {
      router.back();
      return;
    }
    setWarn(null);
    setBusy(true);
    try {
      if (id) await renameProfile(id, clean);
      else {
        const created = await addProfile(clean);
        if (first && router.current() === entry) {
          setCurrentProfile(created);
          goNext(true);
          return;
        }
      }
      if (router.current() === entry) router.back();
    } catch (e) {
      onFail(e, () => void save());
    }
  };

  const remove = async () => {
    if (!id || busy) return;
    const wasCurrent = id === getCurrentProfile();
    setBusy(true);
    try {
      await removeProfile(id);
      if (router.current() !== entry) return;
      if (wasCurrent) router.resetTo('Profiles');
      else router.back();
    } catch (e) {
      onFail(e, () => void remove());
    }
  };

  const buttons: ButtonSpec[] = [{ label: t('common.save'), onPress: () => void save(), disabled: busy }];
  if (profile && profiles.length > 1) {
    buttons.push({
      label: t('profiles.delete'),
      onPress: () => confirm(t('profiles.deleteConfirm', { nombre: profile.name }), t('profiles.delete'), () => void remove()),
      disabled: busy,
    });
  }

  return (
    <div class="screen screen-login">
      {first ? <h1 class="profiles-title">{t('profiles.first')}</h1> : null}
      <div class="login-form profile-form">
        <Avatar name={name} image={profile ? profile.avatar : null} />
        {getPlatform().id === 'webos' ? <p class="profile-note">{t('profiles.avatarOnPc')}</p> : null}
        <TextInput id="profile-name" label={t('profiles.name')} value={name} onInput={setName} warning={warn ? t(warn) : null} onEnter={() => void save()} autofocus />
        <Buttons id="profile-actions" layout="column" buttons={buttons} />
      </div>
    </div>
  );
}
