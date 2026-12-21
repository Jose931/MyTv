import { useRef } from 'preact/hooks';
import { useZone } from '../nav/useZone';
import { Avatar } from './Avatar';

export interface ButtonSpec {
  label: string;
  onPress: () => void;
  /** Texto pequeño a la derecha (p. ej. el valor actual). */
  hint?: string;
  active?: boolean;
  /** Icono dibujado con CSS delante del texto (p. ej. la lupa del menú superior). */
  icon?: 'search';
  disabled?: boolean;
  /** Recuadro del perfil: pinta el avatar en lugar del texto (spec 008). `label` no se ve, pero lo usa keepFocus. */
  avatar?: { name: string; image: string | null };
}

export interface ButtonsProps {
  id: string;
  buttons: ButtonSpec[];
  layout: 'row' | 'column';
  autofocus?: boolean;
  /** Dirección de salto entre zonas vecinas (por defecto vertical). */
  stack?: 'vertical' | 'horizontal';
  className?: string;
  /** El foco sigue al botón si aparecen otros delante. */
  keepFocus?: boolean;
  /** Índice enfocado al abrir (se pide con spatial.requestFocus desde fuera si hace falta). */
}

/** Fila o columna de botones enfocables. */
export function Buttons(p: ButtonsProps) {
  const ref = useRef<HTMLDivElement>(null);
  const row = p.layout === 'row';
  // Si todos los botones están desactivados, la zona no recibe el foco.
  const usable = p.buttons.some((x) => !x.disabled);
  const zone = useZone({
    id: p.id,
    el: ref,
    stack: p.stack,
    autofocus: p.autofocus,
    rows: !usable ? 0 : row ? 1 : p.buttons.length,
    cols: () => (row ? p.buttons.length : 1),
    onSelect: (r, c) => {
      const b = p.buttons[row ? c : r];
      if (b && !b.disabled) b.onPress();
    },
    keep: !p.keepFocus ? undefined : {
      keyAt: (r, c) => {
        const b = p.buttons[row ? c : r];
        return b ? b.label : null;
      },
      find: (key) => {
        const i = p.buttons.map((b) => b.label).indexOf(key);
        return i < 0 ? null : row ? { row: 0, col: i } : { row: i, col: 0 };
      },
    },
  });
  return (
    <div class={'buttons buttons-' + p.layout + (p.className ? ' ' + p.className : '')} ref={ref}>
      {p.buttons.map((b, i) => {
        const focused = !!zone.focus && (row ? zone.focus.col === i : zone.focus.row === i);
        return (
          <button
            key={i}
            class={'btn' + (b.avatar ? ' btn-avatar' : '') + (focused ? ' is-focused' : '') + (b.active ? ' is-active' : '') + (b.disabled ? ' is-disabled' : '')}
            onMouseEnter={() => (row ? zone.hover(0, i) : zone.hover(i, 0))}
            onClick={() => zone.select(row ? 0 : i, row ? i : 0)}
          >
            {b.avatar ? <Avatar name={b.avatar.name} image={b.avatar.image} small /> : null}
            {!b.avatar && b.icon ? <span class={'btn-icon icon-' + b.icon} aria-hidden="true" /> : null}
            {!b.avatar ? <span class="btn-label">{b.label}</span> : null}
            {!b.avatar && b.hint ? <span class="btn-hint">{b.hint}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
