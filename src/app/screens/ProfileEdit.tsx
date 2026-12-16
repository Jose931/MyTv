import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { AccountError } from '../../core/account-api';
import { getCurrentProfile, getMain, setCurrentProfile } from '../../core/account-store';
import { profileName } from '../../core/account-types';
import type { ProfileChange } from '../../core/account-types';
import { t } from '../../core/i18n';
import { addProfile, editProfile, removeProfile } from '../../core/profiles';
import { syncNow } from '../../core/sync';
import { getPlatform } from '../../platform';
import { Avatar } from '../components/Avatar';
import { AVATAR_TYPES, readAvatar } from '../components/avatar-image';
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
  // Nombre al abrir: si no se toca, no se envía, por si ha cambiado en otro dispositivo.
  const [oldName] = useState(name);
  /** Imagen elegida, o null si se ha quitado. `undefined`: sin cambios. */
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const avatar = picked !== undefined ? picked : profile ? profile.avatar : null;
  const [warn, setWarn] = useState<string | null>(null);
  const [badAvatar, setBadAvatar] = useState(false);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  /** Preparando la imagen elegida: menos de un segundo. No desactiva los botones, para no mover el foco. */
  const reading = useRef(false);
  const desktop = getPlatform().id === 'windows';

  // Guardando, eliminando o preparando la imagen: no se sale a medias.
  const busyRef = useRef(busy);
  busyRef.current = busy;
  useLayoutEffect(() => pushKeyHandler(() => busyRef.current || reading.current), []);

  const pickAvatar = async (input: HTMLInputElement) => {
    const chosen = input.files && input.files[0];
    if (!chosen || reading.current) return;
    reading.current = true;
    try {
      setPicked(await readAvatar(chosen));
      setBadAvatar(false);
    } catch (e) {
      setBadAvatar(true);
    }
    input.value = ''; // para poder elegir otra vez el mismo archivo
    reading.current = false;
  };

  const removeAvatar = () => {
    if (reading.current) return;
    spatial.focusZone('profile-avatar'); // "Quitar avatar" desaparece: el foco pasa a "Elegir imagen"
    setPicked(null);
    setBadAvatar(false);
  };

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
    if (code === 'INVALID') {
      if ((e as AccountError).field !== 'avatar') return warnName('profiles.badName');
      return setBadAvatar(true);
    }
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
    if (busy || reading.current) return;
    const clean = profileName(name);
    if (clean === null) return warnName('profiles.badName');
    const change: ProfileChange = {};
    if (clean !== oldName) change.name = clean;
    if (picked !== undefined && (!profile || picked !== profile.avatar)) change.avatar = picked;
    if (id && Object.keys(change).length === 0) {
      router.back();
      return;
    }
    setWarn(null);
    setBadAvatar(false);
    setBusy(true);
    try {
      if (id) await editProfile(id, change);
      else {
        const created = await addProfile(clean, avatar);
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
    if (!id || busy || reading.current) return;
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

  const avatarButtons: ButtonSpec[] = [{ label: t('profiles.pickAvatar'), onPress: () => file.current && file.current.click(), disabled: busy }];
  if (avatar) avatarButtons.push({ label: t('profiles.removeAvatar'), onPress: removeAvatar, disabled: busy });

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
        <Avatar name={name} image={avatar} />
        {desktop ? (
          <div class="profile-avatar">
            <input ref={file} type="file" accept={AVATAR_TYPES.join(',')} hidden onChange={(e) => void pickAvatar(e.target as HTMLInputElement)} />
            <Buttons id="profile-avatar" layout="row" autofocus={false} buttons={avatarButtons} />
            {badAvatar ? <div class="field-warning">{t('profiles.badAvatar')}</div> : null}
          </div>
        ) : (
          <p class="profile-note">{t('profiles.avatarOnPc')}</p>
        )}
        <TextInput id="profile-name" label={t('profiles.name')} value={name} onInput={setName} warning={warn ? t(warn) : null} onEnter={() => void save()} autofocus />
        <Buttons id="profile-actions" layout="column" buttons={buttons} />
      </div>
    </div>
  );
}
