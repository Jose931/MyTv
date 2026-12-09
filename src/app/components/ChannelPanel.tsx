// Panel superior de los listados de canales: último canal enfocado + botón "Programación".
import { useEffect, useState } from 'preact/hooks';
import { getCategoryName } from '../../core/catalog';
import { currentAndNext, getShortEpg } from '../../core/epg';
import { t } from '../../core/i18n';
import { getSession } from '../../core/session';
import type { CatalogItem, EpgProgram } from '../../core/types';
import { getPlatform } from '../../platform';
import { LiveInfo } from '../player/LiveInfo';
import { router } from '../nav/router';
import { Buttons } from './Buttons';

export function ChannelPanel({ item }: { item: CatalogItem | null }) {
  const [programs, setPrograms] = useState<EpgProgram[]>([]);

  // La guía se carga 300 ms después de mover el foco, para no saturar al proveedor.
  useEffect(() => {
    setPrograms([]);
    const session = getSession();
    if (!item || !session) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      getShortEpg(getPlatform(), session, item.id).then((list) => {
        if (!cancelled) setPrograms(list);
      });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [item ? item.id : null]);

  const { current, next } = currentAndNext(programs, Date.now());
  return (
    <div class="channel-panel">
      <div class="channel-panel-logo">{item && item.image ? <img src={item.image} alt="" /> : null}</div>
      <div class="channel-panel-info">
        {item ? (
          <>
            <LiveInfo name={item.name} current={current} next={next} />
            <div class="channel-panel-category">{getCategoryName('live', item.categoryId)}</div>
          </>
        ) : null}
      </div>
      <Buttons
        id="channel-panel-guide"
        layout="row"
        autofocus={false}
        buttons={[{ label: t('epg.guide'), onPress: () => item && router.push('ChannelGuide', { id: item.id }), disabled: !item }]}
      />
    </div>
  );
}
