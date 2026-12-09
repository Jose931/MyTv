import { t } from '../../core/i18n';

/** Superposición "Reconectando…" mientras dura el reintento. */
export function Reconnecting() {
  return (
    <div class="overlay overlay-reconnecting" role="status">
      <div class="overlay-box">{t('player.reconnecting')}</div>
    </div>
  );
}
