import { useState } from 'preact/hooks';
import { setCatalog } from '../../core/catalog';
import { formatDate, getLanguage, setLanguage, t } from '../../core/i18n';
import { clearSession, getSession } from '../../core/session';
import { getPlatform } from '../../platform';
import { Buttons } from '../components/Buttons';
import { confirm } from '../components/Dialog';
import { router } from '../nav/router';
import { clearLoginDraft } from './Login';

export function Settings() {
  const session = getSession();
  const [, force] = useState(0);
  const lang = getLanguage();

  const doLogout = () => {
    clearSession();
    clearLoginDraft();
    setCatalog(null);
    router.resetTo('Login');
  };

  return (
    <div class="settings">
      <h2 class="settings-heading">{t('settings.account')}</h2>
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
          { label: t('settings.logout'), onPress: () => confirm(t('settings.logoutConfirm'), t('settings.logout'), doLogout) },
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
