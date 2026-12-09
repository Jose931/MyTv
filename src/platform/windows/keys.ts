import type { AppKey } from '../types';

/** Windows: flechas, Intro = OK, Esc = Atrás, Espacio = reproducir/pausa. Retroceso NO es Atrás. */
export function mapKey(e: KeyboardEvent): AppKey | null {
  switch (e.key) {
    case 'ArrowUp':
    case 'Up':
      return 'up';
    case 'ArrowDown':
    case 'Down':
      return 'down';
    case 'ArrowLeft':
    case 'Left':
      return 'left';
    case 'ArrowRight':
    case 'Right':
      return 'right';
    case 'Enter':
      return 'ok';
    case 'Escape':
    case 'Esc':
      return 'back';
    case ' ':
    case 'Spacebar':
      return 'playPause';
    default:
      return null;
  }
}

/** El botón "atrás" del ratón (button 3) se convierte en una pulsación de Esc. */
export function installMouseBack(): void {
  document.addEventListener('mouseup', (e: MouseEvent) => {
    if (e.button !== 3) return;
    e.preventDefault();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  });
}
