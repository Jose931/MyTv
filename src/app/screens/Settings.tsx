import { useState } from 'preact/hooks';
import { getCurrentProfile, getMain } from '../../core/account-store';
import { formatDate, getLanguage, setLanguage, t } from '../../core/i18n';
import { getSession } from '../../core/session';
import { getPlatform } from '../../platform';
import { Avatar } from '../components/Avatar';
import { Buttons } from '../components/Buttons';
import { signOut } from '../nav/account';
import { router } from '../nav/router';

export function Settings() {
  const session = getSession();
  const main = getMain();
  const profile = main ? main.profiles.filter((p) => p.id === getCurrentProfile())[0] : undefined;
  const [, force] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const lang = getLanguage();
  const loader = getPlatform().loader;
  const manual = loader ? loader.manual : null;

  const leave = async () => {
    if (leaving) return;
    setLeaving(true);
    await signOut();
    setLeaving(false);
  };

  return (
    <div class="settings">
      <h2 class="settings-heading">{t('settings.mainAccount')}</h2>
      <div class="settings-info">
        <div><span class="settings-label">{t('main.email')}</span> {main ? main.email : ''}</div>
        {profile ? (
          <div class="settings-profile">
            <span class="settings-label">{t('settings.profile')}</span>
            <Avatar name={profile.name} image={profile.avatar} small />
            <span>{profile.name}</span>
          </div>
        ) : null}
      </div>
      <Buttons
        id="settings-account"
        layout="row"
        buttons={[
          { label: t('settings.switchProfile'), onPress: () => router.push('Profiles') },
          { label: t('settings.changePassword'), onPress: () => router.push('PasswordChange') },
          { label: t('settings.logout'), hint: leaving ? t('common.loading') : undefined, onPress: () => void leave() },
        ]}
      />
      <h2 class="settings-heading">{t('settings.iptv')}</h2>
      <div class="settings-info">
        <div><span class="settings-label">{t('settings.user')}</span> {session ? session.username : ''}</div>
        <div><span class="settings-label">{t('settings.server')}</span> {session ? session.server : ''}</div>
        <div>
          <span class="settings-label">{t('settings.expires')}</span>{' '}
          {session && session.expiresAt !== null ? formatDate(session.expiresAt) : t('settings.noExpiry')}
        </div>
      </div>
      <Buttons
        id="settings-iptv"
        layout="row"
        buttons={[
          { label: t('settings.changeIptv'), onPress: () => router.push('PasswordConfirm') },
          { label: t('settings.refresh'), onPress: () => router.push('Loading', { origin: 'Settings' }) },
        ]}
      />
      <h2 class="settings-heading">{t('settings.language')}</h2>
      <Buttons
        id="settings-language"
        layout="row"
        buttons={[
          { label: t('settings.spanish'), active: lang === 'es', onPress: () => { setLanguage('es'); force((n) => n + 1); } },
          { label: t('settings.english'), active: lang === 'en', onPress: () => { setLanguage('en'); force((n) => n + 1); } },
        ]}
      />
      <Buttons
        id="settings-actions"
        layout="row"
        buttons={[{ label: t('settings.errorLog'), onPress: () => router.push('ErrorLog') }]}
      />
      {/* Versión que se está ejecutando (spec 006, FR-021). Informativa, sin foco. */}
      <div class="settings-info">
        <div class="settings-label">{t('settings.version', { version: __APP_VERSION__ })}</div>
        {/* En la TV, la versión que hay que instalar desde el ordenador (spec 006, FR-019). */}
        {manual ? <div class="settings-label">{t('settings.manualPending', { version: manual })}</div> : null}
      </div>
    </div>
  );
}
