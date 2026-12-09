import { formatTime, t } from '../../core/i18n';
import type { EpgProgram } from '../../core/types';

function range(p: EpgProgram): string {
  return formatTime(p.start) + '–' + formatTime(p.end);
}

/** Nombre del canal, programa actual (inicio–fin) y siguiente, o "Sin información de programación". */
export function LiveInfo(p: { name: string; current: EpgProgram | null; next: EpgProgram | null }) {
  return (
    <div class="live-info">
      <div class="live-info-name">{p.name}</div>
      {p.current || p.next ? (
        <div class="live-info-programs">
          {p.current ? (
            <div class="live-info-line">
              <span class="live-info-tag">{t('epg.now')}</span> {range(p.current)} · {p.current.title}
            </div>
          ) : null}
          {p.next ? (
            <div class="live-info-line">
              <span class="live-info-tag">{t('epg.next')}</span> {range(p.next)} · {p.next.title}
            </div>
          ) : null}
        </div>
      ) : (
        <div class="live-info-line live-info-none">{t('epg.none')}</div>
      )}
    </div>
  );
}
