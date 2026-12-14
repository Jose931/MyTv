import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { RefObject } from 'preact';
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
}

export interface ZoneFocus {
  row: number;
  col: number;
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
      onFocus: (row, col) => setFocus({ row, col }),
      onBlur: () => setFocus(null),
      onSelect: (row, col) => cfgRef.current.onSelect(row, col),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg.id, cfg.layer]);

  // Si cambia el contenido (carga asíncrona, resultados), se revalida el foco.
  useEffect(() => {
    spatial.refresh();
  }, [cfg.rows]);

  return {
    focus,
    hover: (row, col) => spatial.hover(cfg.id, row, col),
    select: (row, col) => cfgRef.current.onSelect(row, col),
  };
}
