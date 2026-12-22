// Diálogos modales que atrapan el foco (capa propia en spatial). Variante Confirm con "Cancelar" como foco inicial.
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../core/i18n';
import { defaultAction, pushKeyHandler } from '../nav/keys';
import { spatial } from '../nav/spatial';
import { useZone } from '../nav/useZone';

export interface DialogButton {
  label: string;
  onPress?: () => void;
}

export interface DialogSpec {
  message: string;
  buttons: DialogButton[];
  /** Índice del botón con el foco inicial (por defecto 0). */
  initialFocus?: number;
  /** Qué hace Atrás/Esc (por defecto, cerrar sin más). */
  onDismiss?: () => void;
  /** 'row' (por defecto): botones en fila. 'column': uno debajo de otro, con ↑ / ↓ y sin dar la vuelta (spec 007). */
  layout?: 'row' | 'column';
}

interface Active extends DialogSpec {
  id: number;
}

let counter = 0;
let active: Active[] = [];
/** Avisos que se acaban de cerrar y se desvanecen un instante (spec 009, FR-024). Son copias inertes: no responden a nada. */
let closing: Active[] = [];
const listeners: Array<() => void> = [];

function emit() {
  listeners.slice().forEach((l) => l());
}

/** Devuelve el identificador del cuadro, para poder cerrarlo desde fuera con closeDialog. */
export function showDialog(spec: DialogSpec): number {
  const id = ++counter;
  active = active.concat([{ ...spec, id }]);
  emit();
  return id;
}

export function closeDialog(id: number): void {
  const top = active[active.length - 1];
  // Solo deja copia el aviso que se veía; uno que estaba debajo se quita sin más.
  const seen = top && top.id === id ? top : null;
  active = active.filter((d) => d.id !== id);
  if (seen) closing = closing.concat([seen]);
  emit();
  if (seen) {
    // Esta espera solo borra una copia que ya no responde: las teclas vuelven a la pantalla en el acto (FR-025).
    window.setTimeout(() => {
      closing = closing.filter((d) => d !== seen);
      emit();
    }, 120);
  }
}

export function hasOpenDialog(): boolean {
  return active.length > 0;
}

/** Confirmación: "Cancelar" tiene el foco inicial; el segundo botón ejecuta la acción. */
export function confirm(message: string, actionLabel: string, onConfirm: () => void): number {
  return showDialog({
    message,
    initialFocus: 0,
    buttons: [{ label: t('common.cancel') }, { label: actionLabel, onPress: onConfirm }],
  });
}

function DialogView({ dialog }: { dialog: Active }) {
  const layer = 'dialog-' + dialog.id;
  const ref = useRef<HTMLDivElement>(null);

  const close = () => closeDialog(dialog.id);

  // La capa se abre ANTES de registrar la zona de botones (los efectos van en orden de declaración).
  useLayoutEffect(() => {
    // Un aviso puede salir mientras se escribe: sin esto, las teclas seguirían yendo al campo de texto.
    const field = document.activeElement as HTMLElement | null;
    if (field) field.blur();
    const popLayer = spatial.pushLayer(layer);
    const offKeys = pushKeyHandler((key) => {
      if (key === 'back') {
        close();
        if (dialog.onDismiss) dialog.onDismiss();
        return true;
      }
      // Modal: las flechas y OK actúan solo dentro del diálogo; el resto de teclas no pasa a la pantalla.
      if (key === 'up' || key === 'down' || key === 'left' || key === 'right' || key === 'ok') defaultAction(key);
      return true;
    });
    return () => {
      offKeys();
      popLayer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [first] = useState(dialog.initialFocus || 0);
  const column = dialog.layout === 'column';
  const zone = useZone({
    id: layer + ':buttons',
    layer,
    stack: 'vertical',
    el: ref,
    rows: column ? dialog.buttons.length : 1,
    cols: () => (column ? 1 : dialog.buttons.length),
    onSelect: (r, c) => {
      const b = dialog.buttons[column ? r : c];
      close();
      if (b && b.onPress) b.onPress();
    },
  });

  useLayoutEffect(() => {
    spatial.requestFocus({ zoneId: layer + ':buttons', row: column ? first : 0, col: column ? 0 : first });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div class="dialog-backdrop">
      <div class="dialog" ref={ref} role="alertdialog">
        <p class="dialog-message">{dialog.message}</p>
        <div class={'dialog-buttons' + (column ? ' dialog-buttons-column' : '')}>
          {dialog.buttons.map((b, i) => (
            <button
              class={'btn' + (zone.focus && (column ? zone.focus.row : zone.focus.col) === i ? ' is-focused' : '')}
              onMouseEnter={() => (column ? zone.hover(i, 0) : zone.hover(0, i))}
              onClick={() => (column ? zone.select(i, 0) : zone.select(0, i))}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Copia inerte de un aviso recién cerrado, que se desvanece (spec 009). Mismo marcado que DialogView, sin zona, capa ni teclas. */
function DialogGhost({ dialog }: { dialog: Active }) {
  const column = dialog.layout === 'column';
  return (
    <div class="dialog-backdrop is-closing" aria-hidden="true">
      <div class="dialog">
        <p class="dialog-message">{dialog.message}</p>
        <div class={'dialog-buttons' + (column ? ' dialog-buttons-column' : '')}>
          {dialog.buttons.map((b) => (
            <button class="btn">{b.label}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Pinta el diálogo superior (si lo hay), y debajo las copias que se desvanecen. Va una sola vez en la raíz de la app. */
export function DialogHost() {
  const [, force] = useState(0);
  useLayoutEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.push(l);
    return () => {
      const i = listeners.indexOf(l);
      if (i >= 0) listeners.splice(i, 1);
    };
  }, []);
  const top = active[active.length - 1];
  return (
    <>
      {closing.map((d) => (
        <DialogGhost key={'closing-' + d.id} dialog={d} />
      ))}
      {top ? <DialogView key={top.id} dialog={top} /> : null}
    </>
  );
}
