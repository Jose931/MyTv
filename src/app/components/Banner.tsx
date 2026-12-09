import { formatDate, t } from '../../core/i18n';
import { Buttons } from './Buttons';

/** Aviso de caducidad con la fecha y botón "Cerrar" (FR-006). */
export function Banner({ expiresAt, onClose }: { expiresAt: number; onClose: () => void }) {
  return (
    <div class="banner" role="alert">
      <span class="banner-text">{t('banner.expires', { fecha: formatDate(expiresAt) })}</span>
      <Buttons id="banner-actions" layout="row" autofocus={false} buttons={[{ label: t('common.close'), onPress: onClose }]} />
    </div>
  );
}
