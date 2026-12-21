// Navegación espacial propia (research R-12). Cada pantalla declara ZONAS enfocables que trabajan
// sobre ÍNDICES (fila, columna), no sobre el DOM completo: así funcionan con listas virtualizadas.
//
// - Izquierda/Derecha mueven la columna; Arriba/Abajo la fila (con "columna pegajosa").
// - En el borde de una zona, la flecha en la dirección de apilado salta a la zona vecina
//   (orden del DOM). `stack: 'vertical'` salta con Arriba/Abajo; `'horizontal'`, con Izq./Der.
// - Los diálogos abren una CAPA: solo se navega por las zonas de la capa superior.
// - La zona dueña del foco pinta `is-focused` (la clase la ponen los componentes).

export type Dir = 'up' | 'down' | 'left' | 'right';

export interface Zone {
  id: string;
  /** Capa a la que pertenece (por defecto 'base'). Los diálogos usan la suya. */
  layer?: string;
  stack?: 'vertical' | 'horizontal';
  /** false = no recibe el foco automático al abrir la pantalla (p. ej. el botón ← Atrás). */
  autofocus?: boolean;
  /**
   * false = no se llega saltando desde el borde de otra zona ni recibe el foco automático; solo se
   * entra con focusZone o con el ratón (hover). La usa el menú lateral (spec 003, research D-03.1).
   */
  hop?: boolean;
  el: () => HTMLElement | null;
  rows: () => number;
  cols: (row: number) => number;
  /** `byMouse` es true solo si el foco llega con un clic del ratón en Windows (spec 008, research D-11). */
  onFocus: (row: number, col: number, byMouse?: boolean) => void;
  onBlur: () => void;
  onSelect: (row: number, col: number) => void;
}

interface Pos {
  row: number;
  col: number;
}

interface Registered {
  zone: Zone;
  last: Pos;
  /** Columna que se intenta mantener al subir/bajar. */
  sticky: number;
}

export interface FocusSnapshot {
  zoneId: string;
  row: number;
  col: number;
}

const zones: Registered[] = [];
const layers: string[] = ['base'];
const layerFocus: Record<string, string | null> = {};
let current: Registered | null = null;
let pending: FocusSnapshot | null = null;
/** Posición de la zona que perdió el foco la última vez que el foco cambió de zona (research D-03.3). */
let previousSnap: FocusSnapshot | null = null;
let scheduled: number | null = null;

function topLayer(): string {
  return layers[layers.length - 1];
}

function inLayer(r: Registered): boolean {
  return (r.zone.layer || 'base') === topLayer();
}

function sortedZones(): Registered[] {
  const list = zones.filter(inLayer);
  list.sort((a, b) => {
    const ea = a.zone.el();
    const eb = b.zone.el();
    if (!ea || !eb) return 0;
    const pos = ea.compareDocumentPosition(eb);
    if (pos & 4 /* DOCUMENT_POSITION_FOLLOWING */) return -1;
    if (pos & 2 /* DOCUMENT_POSITION_PRECEDING */) return 1;
    return 0;
  });
  return list;
}

/** La zona se ve: su contenedor no está dentro de un bloque con display: none (research D-03.2). */
function visible(r: Registered): boolean {
  const el = r.zone.el();
  return !el || el.offsetParent !== null;
}

/** Se puede llegar a ella saltando desde otra zona o con el foco automático. */
function reachable(r: Registered): boolean {
  return r.zone.hop !== false && visible(r);
}

function clamp(r: Registered, p: Pos): Pos | null {
  const rows = r.zone.rows();
  if (rows <= 0) return null;
  const row = Math.max(0, Math.min(p.row, rows - 1));
  const cols = r.zone.cols(row);
  if (cols <= 0) return null;
  return { row, col: Math.max(0, Math.min(p.col, cols - 1)) };
}

function setFocus(r: Registered, p: Pos, keepSticky?: boolean, byMouse?: boolean) {
  const pos = clamp(r, p);
  if (!pos) return false;
  if (current && current !== r) {
    previousSnap = { zoneId: current.zone.id, row: current.last.row, col: current.last.col };
    current.zone.onBlur();
  }
  current = r;
  r.last = pos;
  if (!keepSticky) r.sticky = pos.col;
  layerFocus[topLayer()] = r.zone.id;
  r.zone.onFocus(pos.row, pos.col, !!byMouse);
  return true;
}

function runSchedule() {
  scheduled = null;
  // ¿El foco actual sigue siendo válido?
  if (current && zones.indexOf(current) >= 0 && inLayer(current)) {
    const pos = clamp(current, current.last);
    if (pos) {
      if (pos.row !== current.last.row || pos.col !== current.last.col) setFocus(current, pos, true);
      return;
    }
  }
  // Se ha quedado sin elementos (p. ej. botones desactivados): deja de pintarse.
  if (current) current.zone.onBlur();
  current = null;
  const list = sortedZones();
  if (pending) {
    const target = list.filter((r) => r.zone.id === pending!.zoneId)[0];
    if (target && setFocus(target, pending)) {
      pending = null;
      return;
    }
    if (target || list.length === 0) return; // se espera a que haya contenido
  }
  for (const r of list) {
    if (r.zone.autofocus === false || !reachable(r)) continue;
    if (setFocus(r, r.last)) return;
  }
}

function schedule() {
  if (scheduled !== null) return;
  scheduled = window.setTimeout(runSchedule, 0);
}

export const spatial = {
  register(zone: Zone): () => void {
    const entry: Registered = { zone, last: { row: 0, col: 0 }, sticky: 0 };
    zones.push(entry);
    schedule();
    return () => {
      const i = zones.indexOf(entry);
      if (i >= 0) zones.splice(i, 1);
      if (current === entry) current = null;
      schedule();
    };
  },

  /** Los componentes lo llaman cuando cambia su contenido (carga asíncrona, resultados…). */
  refresh() {
    schedule();
  },

  /** `byMouse`: el foco llega con un clic (Windows); la zona no se desplaza hasta él (spec 008, research D-13). */
  focusZone(id: string, row = 0, col = 0, byMouse = false): boolean {
    const r = zones.filter((z) => z.zone.id === id && inLayer(z))[0];
    return r ? setFocus(r, { row, col }, false, byMouse) : false;
  },

  /**
   * Vuelve a avisar a la zona con el foco sin moverlo, para que se desplace hasta él (la primera flecha
   * después del ratón, spec 008, research D-12). Sin foco, hace lo mismo que el foco automático. Devuelve si hay foco.
   */
  reveal(): boolean {
    if (current && zones.indexOf(current) >= 0 && inLayer(current)) {
      current.zone.onFocus(current.last.row, current.last.col, false);
      return true;
    }
    runSchedule();
    return !!current;
  },

  /** Solicita el foco en una zona que quizá aún no exista (volver con Atrás). */
  requestFocus(snap: FocusSnapshot | null) {
    pending = snap;
    // La zona que tenía el foco deja de pintarlo (p. ej. el menú lateral se cierra al devolver el foco).
    if (current) current.zone.onBlur();
    current = null;
    previousSnap = null; // la posición anterior podría ser de otra pantalla
    schedule();
  },

  clearPending() {
    pending = null;
  },

  snapshot(): FocusSnapshot | null {
    if (!current || zones.indexOf(current) < 0) return null;
    return { zoneId: current.zone.id, row: current.last.row, col: current.last.col };
  },

  /** Dónde estaba el foco antes de la zona actual (zona, fila y columna), o null. */
  previous(): FocusSnapshot | null {
    return previousSnap;
  },

  currentZoneId(): string | null {
    return current ? current.zone.id : null;
  },

  /** Abre una capa (diálogo): solo se navega por sus zonas. Devuelve la función para cerrarla. */
  pushLayer(name: string): () => void {
    if (current) {
      layerFocus[topLayer()] = current.zone.id;
      current.zone.onBlur();
      current = null;
    }
    layers.push(name);
    schedule();
    return () => {
      const i = layers.lastIndexOf(name);
      if (i >= 0) layers.splice(i, 1);
      current = null;
      const back = layerFocus[topLayer()];
      const target = zones.filter((z) => z.zone.id === back && inLayer(z))[0];
      if (target) setFocus(target, target.last, true);
      else schedule();
    };
  },

  /** Mueve el foco. Devuelve false si no hay a dónde ir (borde sin zona vecina). */
  move(dir: Dir): boolean {
    if (!current || zones.indexOf(current) < 0) {
      runSchedule();
      return !!current;
    }
    const r = current;
    const rows = r.zone.rows();
    let { row, col } = r.last;

    if (dir === 'left' || dir === 'right') {
      const cols = r.zone.cols(row);
      const next = col + (dir === 'right' ? 1 : -1);
      if (next >= 0 && next < cols) return setFocus(r, { row, col: next });
    } else {
      const next = row + (dir === 'down' ? 1 : -1);
      if (next >= 0 && next < rows) {
        const cols = r.zone.cols(next);
        return setFocus(r, { row: next, col: Math.min(r.sticky, Math.max(cols - 1, 0)) }, true);
      }
    }

    // Borde: salto a la zona vecina si la dirección coincide con el apilado.
    const stack = r.zone.stack || 'vertical';
    const hop = stack === 'vertical' ? (dir === 'up' || dir === 'down') : (dir === 'left' || dir === 'right');
    if (!hop) return false;
    const forward = dir === 'down' || dir === 'right';
    const list = sortedZones().filter((z) => z === r || z.zone.rows() > 0);
    const idx = list.indexOf(r);
    for (let i = idx + (forward ? 1 : -1); i >= 0 && i < list.length; i += forward ? 1 : -1) {
      const target = list[i];
      if (!reachable(target)) continue;
      // Al entrar desde arriba/abajo se llega a la primera/última fila.
      const rowsT = target.zone.rows();
      const entryRow = target.last.row <= rowsT - 1 ? target.last.row : 0;
      if (setFocus(target, { row: entryRow, col: target.last.col })) return true;
    }
    return false;
  },

  select(): boolean {
    if (!current) return false;
    const { row, col } = current.last;
    current.zone.onSelect(row, col);
    return true;
  },

  /** Ratón: pasar por encima enfoca; clic selecciona. */
  hover(id: string, row: number, col: number) {
    const r = zones.filter((z) => z.zone.id === id && inLayer(z))[0];
    if (r && !(current === r && r.last.row === row && r.last.col === col)) setFocus(r, { row, col });
  },
};
