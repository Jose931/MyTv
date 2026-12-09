import { useRef } from 'preact/hooks';
import { t } from '../../core/i18n';
import { router } from '../nav/router';
import { useZone } from '../nav/useZone';

/** Botón "← Atrás" (solo Windows): equivale a la tecla Atrás. No recibe el foco automático. */
export function BackButton() {
  const ref = useRef<HTMLDivElement>(null);
  const zone = useZone({
    id: 'back-button',
    el: ref,
    rows: 1,
    cols: () => 1,
    autofocus: false,
    onSelect: () => void router.back(),
  });
  return (
    <div class="back-button-wrap" ref={ref}>
      <button class={'btn back-button' + (zone.focus ? ' is-focused' : '')} onMouseEnter={() => zone.hover(0, 0)} onClick={() => router.back()}>
        ← {t('common.back')}
      </button>
    </div>
  );
}
