// Filas de tarjetas virtualizadas en horizontal (solo se pintan las cercanas al foco) y, en RowList,
// también en vertical (solo las filas visibles). Una única zona de navegación gestiona (fila, columna).
// En Windows la vista también se mueve con la rueda y con las flechas ‹ ›, sin mover el foco (spec 008, D-13 a D-15).
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../core/i18n';
import { desktopMouse, mouseMode } from '../nav/pointer';
import { clampScroll, pageStep } from '../nav/scroll';
import { useZone } from '../nav/useZone';
import type { ZoneFocus } from '../nav/useZone';
import { Card } from './Card';
import type { CardData } from './Card';

export const CARD_W = 220;
export const CARD_PITCH = 244; // ancho + margen
export const CARD_H = 334;
export const ROW_H = 420;
export const ROW_TITLE_H = 56;
const VIEW_W = 1760;
const VIEW_H = 860;
const SIDE_PAD = 24;
/** Ancho útil de una fila, sin los márgenes de los lados. */
const TRACK_W = VIEW_W - 2 * SIDE_PAD;
/** Lo que avanza una fila con ‹ ›: las carátulas enteras que caben (7 × 244 = 1 708 px; FR-029, SC-009). */
const ARROW_STEP = pageStep(TRACK_W, CARD_PITCH);

/**
 * Vuelve a pintar como mucho una vez por fotograma (la rueda del panel táctil manda muchos avisos seguidos).
 * La usan RowList y Grid cuando su desplazamiento cambia sin que cambie el foco (spec 008).
 */
export function useFramePaint(): () => void {
  const [, repaint] = useState(0);
  const frame = useRef(0);
  useEffect(
    () => () => {
      if (frame.current) cancelAnimationFrame(frame.current);
    },
    [],
  );
  return () => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      repaint((n) => n + 1);
    });
  };
}

export interface RowData {
  id: string;
  title: string;
  /** Número de tarjetas y función que las crea bajo demanda (solo se crean las visibles). */
  count: number;
  card: (index: number) => CardData;
  /** Acción "Ver todo" al final de la fila (última columna). */
  more?: boolean;
}

export interface RowListProps {
  id: string;
  rows: RowData[];
  onSelect: (row: number, col: number) => void;
  /** Se llama con "Ver todo" o al pulsar el título de la fila. */
  onMore?: (row: number) => void;
  autofocus?: boolean;
  /** Se avisa al enfocar (para el panel del canal). */
  onFocusItem?: (row: number, col: number) => void;
}

function colsOf(r: RowData): number {
  return r.count + (r.more ? 1 : 0);
}

/** Ancho de todas las tarjetas de una fila, "Ver todo" incluido (data-model §4). */
function rowContent(r: RowData): number {
  return (colsOf(r) - 1) * CARD_PITCH + CARD_W;
}

export function RowList(p: RowListProps) {
  const el = useRef<HTMLDivElement>(null);
  const offY = useRef(0);
  const offX = useRef<Record<number, number>>({});
  const lastFocus = useRef<string>('');
  /** Último aviso de foco atendido: la vista solo lo sigue cuando cambia y no viene de un clic (research D-13). */
  const followed = useRef<ZoneFocus | null>(null);
  /** Fila bajo el ratón en Windows (-1 = ninguna): en ella salen ‹ › y la mueve el panel táctil. */
  const [hoverRow, setHoverRow] = useState(-1);
  const paint = useFramePaint();

  const zone: ReturnType<typeof useZone> = useZone({
    id: p.id,
    el,
    rows: p.rows.length,
    autofocus: p.autofocus,
    cols: (r) => (p.rows[r] ? colsOf(p.rows[r]) : 0),
    onSelect: (r, c) => {
      const row = p.rows[r];
      if (!row) return;
      if (c >= row.count) {
        if (p.onMore) p.onMore(r);
      } else p.onSelect(r, c);
    },
    keep: {
      // La misma tarjeta puede estar en dos filas: la identidad incluye la fila.
      keyAt: (r, c) => (p.rows[r] ? p.rows[r].id + '|' + (c < p.rows[r].count ? p.rows[r].card(c).key : 'more') : null),
      find: (key) => {
        for (let r = 0; r < p.rows.length; r++) {
          const row = p.rows[r];
          if (key.indexOf(row.id + '|') !== 0) continue;
          const card = key.slice(row.id.length + 1);
          for (let c = 0; c < row.count; c++) if (row.card(c).key === card) return { row: r, col: c };
          if (card === 'more' && row.more) return { row: r, col: row.count };
          return { row: r, col: Math.min(zone.focus ? zone.focus.col : 0, colsOf(row) - 1) }; // al menos, en la misma fila
        }
        return null;
      },
    },
  });

  const f = zone.focus;
  // Solo cuando llega un aviso de foco nuevo: un repintado por otro motivo (la rueda, el ratón) no deshace lo
  // desplazado. En la TV el foco solo cambia con las teclas, así que es lo mismo que seguirlo en cada pintado.
  if (f && f !== followed.current) {
    if (!f.byMouse) {
      // Desplazamiento vertical: la fila enfocada siempre completa dentro de la vista.
      const top = f.row * ROW_H;
      if (top < offY.current) offY.current = top;
      else if (top + ROW_H > offY.current + VIEW_H) offY.current = top + ROW_H - VIEW_H;
      // Desplazamiento horizontal de esa fila.
      const left = f.col * CARD_PITCH;
      let ox = offX.current[f.row] || 0;
      if (left < ox) ox = Math.max(0, left - CARD_PITCH);
      else if (left + CARD_W > ox + VIEW_W - 2 * SIDE_PAD) ox = left + CARD_W - (VIEW_W - 2 * SIDE_PAD) + CARD_PITCH;
      offX.current[f.row] = ox;
    }
    const sig = f.row + ':' + f.col;
    if (p.onFocusItem && sig !== lastFocus.current) {
      lastFocus.current = sig;
      window.setTimeout(() => p.onFocusItem && p.onFocusItem(f.row, f.col), 0);
    }
  }
  followed.current = f;

  /** Rueda en Windows: mueve la vista o, en horizontal (panel táctil), la fila bajo el ratón. No mueve el foco (FR-028). */
  const onWheel = (e: WheelEvent) => {
    if (!desktopMouse()) return; // en la TV, la rueda mueve el foco (keys.ts)
    const row = hoverRow >= 0 ? p.rows[hoverRow] : undefined;
    if (row && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      offX.current[hoverRow] = clampScroll((offX.current[hoverRow] || 0) + e.deltaX, rowContent(row), TRACK_W);
    } else {
      offY.current = clampScroll(offY.current + e.deltaY, p.rows.length * ROW_H, VIEW_H);
    }
    paint();
  };

  /** ‹ y ›: la fila avanza o vuelve las carátulas que caben, sin pasar de su principio ni de su final (FR-029). */
  const shiftRow = (e: MouseEvent, r: number, dir: number) => {
    e.stopPropagation();
    const row = p.rows[r];
    if (!row) return;
    offX.current[r] = clampScroll((offX.current[r] || 0) + dir * ARROW_STEP, rowContent(row), TRACK_W);
    paint();
  };

  /** Con el ratón, el panel del canal enseña el que está debajo (FR-032); con las teclas, vuelve a seguir al foco. */
  const hoverCard = (r: number, c: number) => {
    zone.hover(r, c);
    if (mouseMode() && p.onFocusItem) {
      lastFocus.current = r + ':' + c;
      p.onFocusItem(r, c);
    }
  };

  const firstRow = Math.max(0, Math.floor(offY.current / ROW_H) - 1);
  const lastRow = Math.min(p.rows.length - 1, Math.ceil((offY.current + VIEW_H) / ROW_H) + 1);
  const rendered = [];
  for (let r = firstRow; r <= lastRow; r++) {
    const row = p.rows[r];
    const ox = offX.current[r] || 0;
    const firstCol = Math.max(0, Math.floor(ox / CARD_PITCH) - 1);
    const lastCol = Math.min(colsOf(row) - 1, Math.ceil((ox + VIEW_W) / CARD_PITCH) + 1);
    const cards = [];
    for (let c = firstCol; c <= lastCol; c++) {
      const style = { left: c * CARD_PITCH + SIDE_PAD - ox + 'px' };
      const focused = !!f && f.row === r && f.col === c;
      if (c < row.count) {
        cards.push(
          <Card
            key={row.card(c).key}
            data={row.card(c)}
            focused={focused}
            style={style}
            onHover={() => hoverCard(r, c)}
            onClick={() => zone.select(r, c)}
          />,
        );
      } else {
        cards.push(
          <div
            key="more"
            class={'card card-more' + (focused ? ' is-focused' : '')}
            style={style}
            onMouseEnter={() => zone.hover(r, c)}
            onClick={() => zone.select(r, c)}
          >
            <div class="card-more-label">{t('home.viewAll')}</div>
          </div>,
        );
      }
    }
    // Flechas ‹ ›, solo en la fila bajo el ratón (el CSS las enseña solo en modo ratón). Caracteres, sin texto ni title.
    if (r === hoverRow && desktopMouse()) {
      if (ox > 0) {
        cards.push(
          <div key="arrow-prev" class="row-arrow row-arrow-prev" onClick={(e) => shiftRow(e, r, -1)}>
            ‹
          </div>,
        );
      }
      if (ox < rowContent(row) - TRACK_W) {
        cards.push(
          <div key="arrow-next" class="row-arrow row-arrow-next" onClick={(e) => shiftRow(e, r, 1)}>
            ›
          </div>,
        );
      }
    }
    rendered.push(
      <div
        class="row"
        key={row.id}
        style={{ top: r * ROW_H - offY.current + 'px' }}
        onMouseEnter={() => desktopMouse() && setHoverRow(r)}
        onMouseLeave={() => desktopMouse() && setHoverRow((h) => (h === r ? -1 : h))}
      >
        <div class="row-title" onClick={() => p.onMore && p.onMore(r)}>{row.title}</div>
        <div class="row-track">{cards}</div>
      </div>,
    );
  }

  return (
    <div class="rowlist" ref={el} style={{ height: VIEW_H + 'px' }} onWheel={onWheel}>
      {rendered}
    </div>
  );
}
