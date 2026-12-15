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
  const lang = getLanguage();

  return (
    <div class="settings">
      <h2 class="settings-heading">{t('settings.mainAccount')}</h2>
      {profile ? (
        <div class="settings-info settings-profile">
          <span class="settings-label">{t('settings.profile')}</span>
          <Avatar name={profile.name} image={profile.avatar} small />
          <span>{profile.name}</span>
        </div>
      ) : null}
      <Buttons id="settings-profile" layout="row" buttons={[{ label: t('settings.switchProfile'), onPress: () => router.push('Profiles') }]} />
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
        id="settings-refresh"
        layout="row"
        autofocus
        buttons={[{ label: t('settings.refresh'), onPress: () => router.push('Loading', { origin: 'Settings' }) }]}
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
        buttons={[
          { label: t('settings.errorLog'), onPress: () => router.push('ErrorLog') },
          { label: t('settings.logout'), onPress: signOut },
        ]}
      />
      {/* Versión instalada: solo en Windows (la TV queda fuera de la spec 002). Informativa, sin foco. */}
      {getPlatform().id === 'windows' ? (
        <div class="settings-info">
          <span class="settings-label">{t('settings.version', { version: __APP_VERSION__ })}</span>
        </div>
      ) : null}
    </div>
  );
}
