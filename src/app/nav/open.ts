import type { CatalogItem } from '../../core/types';
import { router } from './router';

/** OK en una tarjeta: película → ficha; serie → ficha; canal → reproductor en directo. */
export function openItem(item: Pick<CatalogItem, 'kind' | 'id'>): void {
  if (item.kind === 'movie') router.push('MovieDetail', { id: item.id });
  else if (item.kind === 'series') router.push('SeriesDetail', { id: item.id });
  else router.push('Player', { kind: 'live', id: item.id });
}
