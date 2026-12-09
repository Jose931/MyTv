import type { AppKey } from '../types';

// Códigos del mando LG (research R-13).
const MAP: Record<number, AppKey> = {
  37: 'left',
  38: 'up',
  39: 'right',
  40: 'down',
  13: 'ok',
  461: 'back',
  415: 'play',
  19: 'pause',
  413: 'stop',
  417: 'forward',
  412: 'rewind',
  33: 'channelUp',
  34: 'channelDown',
  457: 'info',
};

export function mapKey(e: KeyboardEvent): AppKey | null {
  const k = MAP[e.keyCode];
  return k === undefined ? null : k;
}

export function exit(): void {
  const w = window as any;
  try {
    if (w.webOS && w.webOS.platformBack) {
      w.webOS.platformBack();
      return;
    }
  } catch (e) {
    /* se cae al cierre normal */
  }
  window.close();
}
