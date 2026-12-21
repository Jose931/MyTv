import { useEffect, useRef, useState } from 'preact/hooks';
import { getCategoryName } from '../../core/catalog';
import { formatRating, t } from '../../core/i18n';
import type { CatalogItem } from '../../core/types';
import { ProgressBar } from './ProgressBar';

export interface CardData {
  key: string;
  kind: 'movie' | 'series' | 'live';
  title: string;
  image: string | null;
  /** Nombre de la categoría del proveedor (FR-010). */
  category: string;
  /** Avance 0–1 (Seguir viendo). */
  progress?: number;
  /** Texto extra bajo el nombre (p. ej. "T1 E2"). */
  subtitle?: string;
  /** Solo en películas y series, y solo si la valoración del catálogo es mayor que 0 (spec 007, FR-012a). */
  rating?: number;
}

/** Valoración que se enseña en la tarjeta: solo películas y series con valoración mayor que 0. */
export function cardRating(item: CatalogItem | undefined | null): { rating?: number } {
  return item && item.kind !== 'live' && typeof item.rating === 'number' && item.rating > 0 ? { rating: item.rating } : {};
}

export function itemToCard(item: CatalogItem): CardData {
  return {
    key: item.kind + ':' + item.id,
    kind: item.kind,
    title: item.name,
    image: item.image,
    category: getCategoryName(item.kind, item.categoryId),
    ...cardRating(item),
  };
}

/** Imagen con carga diferida (IntersectionObserver); si falta o falla → imagen genérica. */
function LazyImage({ src, kind }: { src: string | null; kind: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(typeof IntersectionObserver === 'undefined');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (visible || !ref.current || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setVisible(true);
        io.disconnect();
      }
    });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [visible]);

  const show = src && visible && !failed;
  return (
    <div class={'card-image card-image-' + kind} ref={ref}>
      {show ? <img src={src as string} alt="" onError={() => setFailed(true)} /> : <div class="card-placeholder" aria-hidden="true" />}
    </div>
  );
}

export interface CardProps {
  data: CardData;
  focused: boolean;
  style?: Record<string, string | number>;
  onHover?: () => void;
  onClick?: () => void;
}

export function Card({ data, focused, style, onHover, onClick }: CardProps) {
  return (
    <div class={'card' + (focused ? ' is-focused' : '')} style={style} onMouseEnter={onHover} onClick={onClick}>
      <LazyImage src={data.image} kind={data.kind} />
      {data.progress !== undefined ? <ProgressBar value={data.progress} /> : null}
      {data.rating !== undefined ? (
        <div class="card-title has-rating">
          <span class="card-name">{data.title}</span>
          <span class="card-rating">{formatRating(data.rating)}</span>
        </div>
      ) : (
        <div class="card-title">{data.title}</div>
      )}
      <div class="card-meta">
        {t('kind.' + data.kind)}
        {data.subtitle ? ' · ' + data.subtitle : data.category ? ' · ' + data.category : ''}
      </div>
    </div>
  );
}
