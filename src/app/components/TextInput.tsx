import { useRef } from 'preact/hooks';
import { getPlatform } from '../../platform';
import { useZone } from '../nav/useZone';

export interface TextInputProps {
  /** Identificador de la zona (único en la pantalla). */
  id: string;
  label: string;
  value: string;
  onInput: (v: string) => void;
  type?: 'text' | 'password';
  placeholder?: string;
  warning?: string | null;
  /** Foco inicial al abrir la pantalla. */
  autofocus?: boolean;
  onEnter?: () => void;
}

/**
 * Campo enfocable. En webOS, OK sobre el campo lo activa y abre el teclado del sistema.
 * En Windows (teclado físico) se activa al enfocarlo, para poder escribir directamente.
 */
export function TextInput(p: TextInputProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const desktop = getPlatform().id === 'windows';

  const activate = () => {
    if (input.current) input.current.focus();
  };
  const zone = useZone({
    id: p.id,
    el: wrap,
    rows: 1,
    cols: () => 1,
    autofocus: p.autofocus,
    onSelect: activate,
  });
  const focused = zone.focus !== null;

  // En escritorio el campo toma el foco del teclado en cuanto lo recibe la zona.
  if (focused && desktop && input.current && document.activeElement !== input.current) {
    window.setTimeout(activate, 0);
  }

  return (
    <div class="field" ref={wrap}>
      <label class="field-label">{p.label}</label>
      <div class={'field-box' + (focused ? ' is-focused' : '')} onMouseEnter={() => zone.hover(0, 0)} onClick={activate}>
        <input
          ref={input}
          type={p.type || 'text'}
          value={p.value}
          placeholder={p.placeholder}
          autocomplete="off"
          autocapitalize="off"
          spellcheck={false}
          onInput={(e) => p.onInput((e.target as HTMLInputElement).value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && p.onEnter) p.onEnter();
          }}
        />
      </div>
      {p.warning ? <div class="field-warning">{p.warning}</div> : null}
    </div>
  );
}
