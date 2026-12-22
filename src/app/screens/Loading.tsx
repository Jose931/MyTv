import { useEffect, useState } from 'preact/hooks';
import { getMain, setCurrentProfile } from '../../core/account-store';
import { AppError } from '../../core/errors';
import { downloadCatalog } from '../../core/catalog';
import { t } from '../../core/i18n';
import { getSession, saveSession, verifyIptv } from '../../core/session';
import type { Session } from '../../core/session';
import { getPlatform } from '../../platform';
import { ProgressBar } from '../components/ProgressBar';
import { showError } from '../components/ErrorDialog';
import { Logo } from '../components/Logo';
import { handleAccountInvalid, handleIfAccountError } from '../nav/account';
import { prefillIptv } from '../nav/drafts';
import { router } from '../nav/router';

/**
 * Descarga del catálogo con barra de progreso. Si la IPTV está en la cuenta pero no en este dispositivo,
 * entra antes con esos datos. params.origin: 'Settings' si se abre desde allí.
 */
export function Loading({ origin }: { origin?: string }) {
  const [done, setDone] = useState(0);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const main = getMain();
    const iptv = main && main.iptv;
    const local = getSession();
    if (!local && !iptv) {
      router.resetTo(main ? 'IptvLogin' : 'MainLogin');
      return;
    }
    setDone(0);
    const ready: Promise<Session | null> = local || !iptv
      ? Promise.resolve(local)
      : verifyIptv(getPlatform(), iptv.server, iptv.username, iptv.password).then((s) => {
          if (cancelled || !getMain()) return null; // se cerró sesión mientras tanto
          saveSession(s);
          return s;
        });
    ready
      .then((session) => {
        if (!session || cancelled) return undefined;
        return downloadCatalog(getPlatform(), session, (d) => {
          if (!cancelled) setDone(d);
        });
      })
      .then(() => {
        if (cancelled) return;
        router.resetTo('Home', origin === 'Settings' ? { tab: 'settings' } : {});
      })
      .catch((e) => {
        if (cancelled) return;
        if (handleIfAccountError(e)) return;
        if (e instanceof AppError && e.type === 'bad_credentials') {
          handleAccountInvalid('rejected'); // eran los datos guardados, no algo recién escrito
          return;
        }
        const type = e instanceof AppError ? e.type : 'server_unreachable';
        const retryable = type === 'no_connection' || type === 'server_timeout' || type === 'server_unreachable';
        const back = () => {
          if (origin === 'Settings') router.resetTo('Home', { tab: 'settings' });
          else {
            setCurrentProfile(null);
            router.resetTo('Profiles');
            // Sin internet, escribir otra IPTV no serviría de nada. Si no responde su servidor, se puede cambiar.
            if (type !== 'no_connection') {
              prefillIptv(iptv);
              router.push('IptvLogin');
            }
          }
        };
        showError({ type, params: e instanceof AppError ? e.params : undefined, onRetry: retryable ? () => setAttempt((n) => n + 1) : undefined, onAccept: back });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  return (
    <div class="screen screen-loading">
      <Logo />
      <p class="loading-text">{t('loading.catalog')}</p>
      <div class="loading-bar">
        <ProgressBar value={done / 6} label={t('loading.catalog')} />
      </div>
    </div>
  );
}
