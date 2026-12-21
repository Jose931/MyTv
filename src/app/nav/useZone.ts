import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { RefObject } from 'preact';
import { desktopMouse } from './pointer';
import { spatial } from './spatial';

export interface ZoneConfig {
  id: string;
  layer?: string;
  stack?: 'vertical' | 'horizontal';
  autofocus?: boolean;
  /** false = no se llega saltando desde otra zona ni con el foco automático (spatial.Zone.hop). */
  hop?: boolean;
  /** Contenedor de la zona (para ordenarla en el DOM). */
  el: RefObject<HTMLElement>;
  rows: number;
  /** Elementos de cada fila (por defecto, `rowLength` en todas). */
  cols: (row: number) => number;
  onSelect: (row: number, col: number) => void;
  /**
   * Para que el foco siga en el mismo elemento si el contenido cambia de sitio (p. ej. llega un favorito de
   * otro dispositivo): identidad del elemento de una posición y dónde está ahora (null: ya no está).
   */
  keep?: {
    keyAt: (row: number, col: number) => string | null;
    find: (key: string) => ZoneFocus | null;
  };
}

export interface ZoneFocus {
  row: number;
  col: number;
  /** El foco llegó con un clic del ratón en Windows: la pantalla no se desplaza hasta él (spec 008, research D-13). */
  byMouse?: boolean;
}

/**
 * Registra una zona de navegación espacial. Devuelve la posición enfocada (o null) para que el
 * componente pinte `is-focused` en ese elemento, y `hover(row, col)` para el ratón.
 */
export function useZone(cfg: ZoneConfig): { focus: ZoneFocus | null; hover: (row: number, col: number) => void; select: (row: number, col: number) => void } {
  const [focus, setFocus] = useState<ZoneFocus | null>(null);
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;

  useLayoutEffect(() => {
    return spatial.register({
      id: cfg.id,
      layer: cfg.layer,
      stack: cfg.stack,
      autofocus: cfg.autofocus,
      hop: cfg.hop,
      el: () => cfgRef.current.el.current,
      rows: () => cfgRef.current.rows,
      cols: (r) => cfgRef.current.cols(r),
      // Un objeto nuevo en cada aviso, también con reveal(): quien sigue al foco sabe que ha cambiado (D-13).
      onFocus: (row, col, byMouse) => setFocus({ row, col, byMouse: !!byMouse }),
      onBlur: () => setFocus(null),
      onSelect: (row, col) => cfgRef.current.onSelect(row, col),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg.id, cfg.layer]);

  const held = useRef<{ row: number; col: number; key: string | null } | null>(null);
  useLayoutEffect(() => {
    const keep = cfgRef.current.keep;
    if (!keep || !focus) {
      held.current = null;
      return;
    }
    const { row, col } = focus;
    const key = keep.keyAt(row, col);
    const before = held.current;
    held.current = { row, col, key };
    if (!before || before.key === null || before.key === key || before.row !== row || before.col !== col) return;
    const at = keep.find(before.key);
    if (!at || (at.row === row && at.col === col)) return;
    held.current = { row: at.row, col: at.col, key: before.key };
    spatial.focusZone(cfg.id, at.row, at.col);
  });

  // Si cambia el contenido (carga asíncrona, resultados), se revalida el foco.
  useEffect(() => {
    spatial.refresh();
  }, [cfg.rows]);

  return {
    focus,
    // En Windows, fuera del reproductor, pasar el ratón no mueve el foco: el resaltado es CSS (spec 008, FR-025).
    hover: (row, col) => {
      if (!desktopMouse()) spatial.hover(cfg.id, row, col);
    },
    // El clic: en Windows, primero deja ahí el foco, marcado como "por clic", y después hace lo de OK (FR-026).
    select: (row, col) => {
      if (desktopMouse()) spatial.focusZone(cfg.id, row, col, true);
      cfgRef.current.onSelect(row, col);
    },
  };
}
