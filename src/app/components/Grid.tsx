// Rejilla de tarjetas virtualizada por filas (solo se pintan las filas visibles ± 1 pantalla).
// En Windows también se desplaza con la rueda, sin mover el foco (spec 008, research D-13 y D-14).
import { useRef } from 'preact/hooks';
import { desktopMouse, mouseMode } from '../nav/pointer';
import { clampScroll } from '../nav/scroll';
import { useZone } from '../nav/useZone';
import type { ZoneFocus } from '../nav/useZone';
import { Card } from './Card';
import type { CardData } from './Card';
import { CARD_PITCH, useFramePaint } from './Row';

export const GRID_COLUMNS = 7;
export const GRID_ROW_H = 364;
const VIEW_H = 800;
const SIDE_PAD = 24;
/** Sitio bajo la fila enfocada para que la carátula que crece no se corte (spec 009, D-09). */
const FOCUS_ROOM = 28;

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
  /** Último aviso de foco atendido: la vista solo lo sigue cuando cambia y no viene de un clic (research D-13). */
  const followed = useRef<ZoneFocus | null>(null);
  const paint = useFramePaint();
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
  // Solo con un aviso de foco nuevo: un repintado por otro motivo (la rueda) no deshace lo desplazado.
  if (f && f !== followed.current) {
    if (!f.byMouse) {
      const top = f.row * GRID_ROW_H;
      if (top < offY.current) offY.current = top;
      else if (top + GRID_ROW_H + FOCUS_ROOM > offY.current + VIEW_H) offY.current = top + GRID_ROW_H + FOCUS_ROOM - VIEW_H;
    }
    const idx = f.row * GRID_COLUMNS + f.col;
    if (p.onFocusItem && idx !== lastFocus.current) {
      lastFocus.current = idx;
      window.setTimeout(() => p.onFocusItem && p.onFocusItem(idx), 0);
    }
  }
  followed.current = f;

  /** Rueda en Windows: mueve la vista sin mover el foco (FR-028). En la TV la rueda mueve el foco (keys.ts). */
  const onWheel = (e: WheelEvent) => {
    if (!desktopMouse()) return;
    offY.current = clampScroll(offY.current + e.deltaY, rowCount * GRID_ROW_H + FOCUS_ROOM, VIEW_H);
    paint();
  };

  /** Con el ratón, el panel del canal enseña el que está debajo (FR-032); con las teclas, vuelve a seguir al foco. */
  const hoverCard = (r: number, c: number) => {
    zone.hover(r, c);
    if (mouseMode() && p.onFocusItem) {
      lastFocus.current = r * GRID_COLUMNS + c;
      p.onFocusItem(r * GRID_COLUMNS + c);
    }
  };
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
          onHover={() => hoverCard(r, c)}
          onClick={() => zone.select(r, c)}
        />,
      );
    }
  }
  return (
    <div class="grid" ref={el} style={{ height: VIEW_H + 'px' }} onWheel={onWheel}>
      {rendered}
    </div>
  );
}
