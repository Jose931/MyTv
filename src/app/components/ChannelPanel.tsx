// Panel superior de los listados de canales: último canal enfocado + botones "Añadir a Favoritos" y "Programación".
import { useEffect, useState } from 'preact/hooks';
import { getCurrentProfile } from '../../core/account-store';
import { getCategoryName } from '../../core/catalog';
import { currentAndNext, getShortEpg } from '../../core/epg';
import { t } from '../../core/i18n';
import { has as inMyList, toggle } from '../../core/mylist';
import { getSession } from '../../core/session';
import type { CatalogItem, EpgProgram } from '../../core/types';
import { getPlatform } from '../../platform';
import { LiveInfo } from '../player/LiveInfo';
import { router } from '../nav/router';
import { Buttons } from './Buttons';

export interface ChannelPanelProps {
  item: CatalogItem | null;
  /** Se avisa al añadir o quitar el canal de Favoritos desde el panel, con cómo queda (spec 007, FR-019). */
  onFavoriteChange?: (id: string, isFavorite: boolean) => void;
}

export function ChannelPanel({ item, onFavoriteChange }: ChannelPanelProps) {
  const [programs, setPrograms] = useState<EpgProgram[]>([]);
  const [, repaint] = useState(0);
  const profile = getCurrentProfile();
  // Se mira en cada repintado, como en la Guía del canal: puede cambiar desde otro dispositivo.
  const listed = !!item && profile !== null && inMyList(profile, 'live', item.id);

  /** Añade o quita el canal de Favoritos sin reproducirlo (FR-020). Es la misma lista que usa la Guía (FR-021). */
  const toggleFavorite = () => {
    if (!item || profile === null) return;
    const now = toggle(profile, 'live', item.id);
    repaint((n) => n + 1);
    if (onFavoriteChange) onFavoriteChange(item.id, now);
  };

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
        buttons={[
          { label: listed ? t('detail.removeFromList') : t('detail.addToList'), onPress: toggleFavorite, disabled: !item || profile === null },
          { label: t('epg.guide'), onPress: () => item && router.push('ChannelGuide', { id: item.id }), disabled: !item },
        ]}
      />
    </div>
  );
}
