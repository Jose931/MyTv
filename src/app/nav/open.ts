import { t } from '../../core/i18n';
import { MIN_POSITION_SEC } from '../../core/progress';
import { clock } from '../../core/text';
import type { CatalogItem } from '../../core/types';
import { showDialog } from '../components/Dialog';
import { router } from './router';

/** OK en una tarjeta: película → ficha; serie → ficha; canal → reproductor en directo. */
export function openItem(item: Pick<CatalogItem, 'kind' | 'id'>): void {
  if (item.kind === 'movie') router.push('MovieDetail', { id: item.id });
  else if (item.kind === 'series') router.push('SeriesDetail', { id: item.id });
  else router.push('Player', { kind: 'live', id: item.id });
}

/**
 * Al reproducir un título a medias desde su ficha: retomarlo o verlo desde el principio. `play` se llama
 * con el cuadro ya cerrado, para que al volver del vídeo el foco caiga en el elemento de la ficha.
 * Devuelve el identificador del cuadro (la ficha lo cierra al desmontarse) o null si no hace falta.
 */
export function askResume(positionSec: number, play: (startSec: number) => void): number | null {
  if (positionSec < MIN_POSITION_SEC) {
    play(0);
    return null;
  }
  const after = (startSec: number) => () => {
    window.setTimeout(() => play(startSec), 0);
  };
  return showDialog({
    message: t('detail.resumeAsk', { time: clock(positionSec) }),
    buttons: [
      { label: t('detail.resume'), onPress: after(positionSec) },
      { label: t('detail.fromStart'), onPress: after(0) },
    ],
  });
}
