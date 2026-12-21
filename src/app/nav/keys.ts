// Un único keydown global: platform.mapKey → diálogo abierto / pantalla actual / navegación por defecto.
import type { AppKey, Platform } from '../../platform/types';
import { useKeys } from './pointer';
import { router } from './router';
import { spatial } from './spatial';

export type KeyHandler = (key: AppKey) => boolean;

const handlers: KeyHandler[] = [];

/** Registra un manejador de teclas (el último registrado se prueba primero). Devuelve la baja. */
export function pushKeyHandler(h: KeyHandler): () => void {
  handlers.push(h);
  return () => {
    const i = handlers.indexOf(h);
    if (i >= 0) handlers.splice(i, 1);
  };
}

function isTextField(el: Element | null): el is HTMLInputElement {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA';
}

/** Navegación por defecto (flechas, OK, Atrás). La usan también los diálogos y menús modales. */
export function defaultAction(key: AppKey): boolean {
  switch (key) {
    case 'up':
    case 'down':
    case 'left':
    case 'right':
      spatial.move(key);
      return true;
    case 'ok':
      return spatial.select();
    case 'back':
      router.back();
      return true;
    default:
      return false;
  }
}

/** Lo mismo que la tecla Atrás (botón ← de Windows): primero, la pantalla actual. */
export function pressBack(): void {
  for (let i = handlers.length - 1; i >= 0; i--) {
    if (handlers[i]('back')) return;
  }
  defaultAction('back');
}

export function installKeys(platform: Platform): void {
  document.addEventListener('keydown', (e: KeyboardEvent) => {
    const key = platform.mapKey(e);
    const active = document.activeElement;

    // Primera flecha después de usar el ratón en Windows: vuelve el modo teclado y solo enseña dónde está el foco,
    // sin moverlo (spec 008, research D-12). En un campo de texto se atiende como siempre.
    if ((key === 'up' || key === 'down' || key === 'left' || key === 'right') && useKeys() && !isTextField(active)) {
      e.preventDefault();
      spatial.reveal();
      return;
    }

    // Campo de texto con el foco: solo Arriba/Abajo, OK y Atrás/Esc salen del campo.
    if (isTextField(active)) {
      if (key === 'up' || key === 'down') {
        active.blur();
        e.preventDefault();
        spatial.move(key);
      } else if (key === 'ok') {
        active.blur();
        e.preventDefault();
        spatial.move('down');
      } else if (key === 'back') {
        active.blur();
        e.preventDefault();
        // Se ofrece a los manejadores (p. ej. cerrar la búsqueda de la lupa, spec 003 FR-007), pero
        // nunca a la acción por defecto: Atrás en un campo no cambia de pantalla.
        for (let i = handlers.length - 1; i >= 0; i--) {
          if (handlers[i](key)) break;
        }
      }
      return; // letras, Retroceso, Izquierda/Derecha: edición normal
    }

    if (!key) return;
    for (let i = handlers.length - 1; i >= 0; i--) {
      if (handlers[i](key)) {
        e.preventDefault();
        return;
      }
    }
    if (defaultAction(key)) e.preventDefault();
  });

  // Mando de la TV: la rueda mueve el foco una fila. En Windows la rueda desplaza cada zona (spec 008, FR-028).
  if (platform.id === 'windows') return;
  let lastWheel = 0;
  document.addEventListener('wheel', (e: WheelEvent) => {
    const now = Date.now();
    if (now - lastWheel < 120 || Math.abs(e.deltaY) < 1) return;
    lastWheel = now;
    spatial.move(e.deltaY > 0 ? 'down' : 'up');
  });
}
