import { useEffect, useState } from 'preact/hooks';
import { AppError } from '../../core/errors';
import { downloadCatalog } from '../../core/catalog';
import { t } from '../../core/i18n';
import { getSession } from '../../core/session';
import { getPlatform } from '../../platform';
import { ProgressBar } from '../components/ProgressBar';
import { showError } from '../components/ErrorDialog';
import { handleIfAccountError } from '../nav/account';
import { router } from '../nav/router';

/** Descarga del catálogo con barra de progreso. params.origin: 'Login' | 'Settings' | 'Boot'. */
export function Loading({ origin }: { origin?: string }) {
  const [done, setDone] = useState(0);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const session = getSession();
    if (!session) {
      router.resetTo('Login');
      return;
    }
    setDone(0);
    downloadCatalog(getPlatform(), session, (d) => {
      if (!cancelled) setDone(d);
    })
      .then(() => {
        if (cancelled) return;
        router.resetTo('Home', origin === 'Settings' ? { tab: 'settings' } : {});
      })
      .catch((e) => {
        if (cancelled) return;
        if (handleIfAccountError(e)) return;
        const type = e instanceof AppError ? e.type : 'server_unreachable';
        const retryable = type === 'no_connection' || type === 'server_timeout' || type === 'server_unreachable';
        const back = () => {
          if (origin === 'Settings') router.resetTo('Home', { tab: 'settings' });
          else router.resetTo('Login');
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
      <h1 class="logo">MyTv</h1>
      <p class="loading-text">{t('loading.catalog')}</p>
      <div class="loading-bar">
        <ProgressBar value={done / 6} label={t('loading.catalog')} />
      </div>
    </div>
  );
}
