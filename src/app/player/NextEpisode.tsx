import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { t } from '../../core/i18n';
import { pushKeyHandler } from '../nav/keys';

const SECONDS = 10;

/** "Siguiente episodio en 10 s": cuenta atrás de 10 a 0 (a 0 → onNext) y Atrás cancela (→ onCancel). */
export function NextEpisode({ onNext, onCancel }: { onNext: () => void; onCancel: () => void }) {
  const [left, setLeft] = useState(SECONDS);

  useEffect(() => {
    const timer = window.setInterval(() => setLeft((n) => n - 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (left <= 0) onNext();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);

  useLayoutEffect(
    () =>
      pushKeyHandler((key) => {
        if (key === 'back' || key === 'stop') onCancel();
        return true; // durante la cuenta atrás el resto de teclas no hacen nada
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  return (
    <div class="overlay overlay-next" role="status" onClick={onCancel}>
      <div class="overlay-box">
        <div class="overlay-big">{t('player.nextEpisodeIn', { s: Math.max(0, left) })}</div>
        <div class="overlay-small">{t('player.cancelHint')}</div>
      </div>
    </div>
  );
}
