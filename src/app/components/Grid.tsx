// Rejilla de tarjetas virtualizada por filas (solo se pintan las filas visibles ± 1 pantalla).
import { useRef } from 'preact/hooks';
import { useZone } from '../nav/useZone';
import { Card } from './Card';
import type { CardData } from './Card';
import { CARD_PITCH } from './Row';

export const GRID_COLUMNS = 7;
export const GRID_ROW_H = 364;
const VIEW_H = 800;
const SIDE_PAD = 24;

export interface GridProps {
  id: string;
  count: number;
  card: (index: number) => CardData;
  onSelect: (index: number) => void;
  /** Se avisa con el índice del elemento enfocado (panel del canal). */
  onFocusItem?: (index: number) => void;
  autofocus?: boolean;
}

export function Grid(p: GridProps) {
  const el = useRef<HTMLDivElement>(null);
  const offY = useRef(0);
  const total = p.count;
  const lastFocus = useRef(-1);
  const rowCount = Math.ceil(total / GRID_COLUMNS);

  const zone = useZone({
    id: p.id,
    el,
    rows: rowCount,
    autofocus: p.autofocus,
    cols: (r) => Math.max(0, Math.min(GRID_COLUMNS, total - r * GRID_COLUMNS)),
    onSelect: (r, c) => p.onSelect(r * GRID_COLUMNS + c),
    keep: {
      keyAt: (r, c) => (r * GRID_COLUMNS + c < total ? p.card(r * GRID_COLUMNS + c).key : null),
      find: (key) => {
        for (let i = 0; i < total; i++) if (p.card(i).key === key) return { row: Math.floor(i / GRID_COLUMNS), col: i % GRID_COLUMNS };
        return null;
      },
    },
  });

  const f = zone.focus;
  if (f) {
    const top = f.row * GRID_ROW_H;
    if (top < offY.current) offY.current = top;
    else if (top + GRID_ROW_H > offY.current + VIEW_H) offY.current = top + GRID_ROW_H - VIEW_H;
    const idx = f.row * GRID_COLUMNS + f.col;
    if (p.onFocusItem && idx !== lastFocus.current) {
      lastFocus.current = idx;
      window.setTimeout(() => p.onFocusItem && p.onFocusItem(idx), 0);
    }
  }
  const first = Math.max(0, Math.floor(offY.current / GRID_ROW_H) - 1);
  const last = Math.min(rowCount - 1, Math.ceil((offY.current + VIEW_H) / GRID_ROW_H) + 1);
  const rendered = [];
  for (let r = first; r <= last; r++) {
    for (let c = 0; c < GRID_COLUMNS; c++) {
      const i = r * GRID_COLUMNS + c;
      if (i >= total) break;
      rendered.push(
        <Card
          key={p.card(i).key}
          data={p.card(i)}
          focused={!!f && f.row === r && f.col === c}
          style={{ left: c * CARD_PITCH + SIDE_PAD + 'px', top: r * GRID_ROW_H - offY.current + 20 + 'px' }}
          onHover={() => zone.hover(r, c)}
          onClick={() => zone.select(r, c)}
        />,
      );
    }
  }
  return (
    <div class="grid" ref={el} style={{ height: VIEW_H + 'px' }}>
      {rendered}
    </div>
  );
}
