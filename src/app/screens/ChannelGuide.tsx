import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { getCurrentProfile } from '../../core/account-store';
import { getCategoryName, getItem } from '../../core/catalog';
import { getShortEpg } from '../../core/epg';
import { formatTime, t } from '../../core/i18n';
import { has as inMyList, toggle } from '../../core/mylist';
import { getSession } from '../../core/session';
import type { EpgProgram } from '../../core/types';
import { getPlatform } from '../../platform';
import { Buttons } from '../components/Buttons';
import { router } from '../nav/router';
import { ensureVisible } from '../nav/scroll';
import { useZone } from '../nav/useZone';

/** Guía del canal: datos, "Ver", Mi lista y programación de las próximas horas. */
export function ChannelGuide({ id }: { id: string }) {
  const item = getItem('live', id);
  const session = getSession();
  const [programs, setPrograms] = useState<EpgProgram[] | null>(null);
  const profile = getCurrentProfile();
  // Se mira en cada repintado: puede cambiar desde otro dispositivo.
  const listed = profile !== null && inMyList(profile, 'live', id);
  const [, repaint] = useState(0);
  const toggleListed = () => {
    if (profile !== null) toggle(profile, 'live', id);
    repaint((n) => n + 1);
  };
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    getShortEpg(getPlatform(), session, id).then((list) => {
      if (cancelled) return;
      const now = Date.now();
      setPrograms(list.filter((p) => p.end > now));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const list = programs || [];
  const zone = useZone({ id: 'guide-programs', el: listRef, rows: list.length, cols: () => 1, onSelect: () => {} });
  // Solo cuando el foco cambia y no por un clic: lo desplazado con la rueda no vuelve al foco al repintar (spec 008, D-13).
  useLayoutEffect(() => {
    if (zone.focus && !zone.focus.byMouse && listRef.current) ensureVisible(listRef.current, listRef.current.children[zone.focus.row] as HTMLElement);
  }, [zone.focus]);

  if (!item || !session) return <div class="screen" />;

  return (
    <div class="screen screen-guide">
      <div class="guide-header">
        <div class="channel-panel-logo">{item.image ? <img src={item.image} alt="" /> : null}</div>
        <div>
          <h1 class="detail-title">{item.name}</h1>
          <div class="detail-meta">{t('kind.live')} · {getCategoryName('live', item.categoryId)}</div>
        </div>
      </div>
      <Buttons
        id="guide-actions"
        layout="row"
        autofocus
        buttons={[
          { label: t('epg.watch'), onPress: () => router.push('Player', { kind: 'live', id }) },
          { label: listed ? t('detail.removeFromList') : t('detail.addToList'), onPress: toggleListed },
        ]}
      />
      <h2 class="settings-heading">{t('epg.programOf', { canal: item.name })}</h2>
      {programs !== null && list.length === 0 ? <p class="empty-text">{t('epg.none')}</p> : null}
      <div class="guide-list" ref={listRef}>
        {list.map((p, i) => (
          <div key={p.start} class={'guide-program' + (zone.focus && zone.focus.row === i ? ' is-focused' : '')} onMouseEnter={() => zone.hover(i, 0)}>
            <span class="guide-time">{formatTime(p.start)}</span>
            <span class="guide-title">{p.title}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
