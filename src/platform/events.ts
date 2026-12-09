import type { PlayerEvent } from './types';

/** Pequeño emisor de eventos para los reproductores. */
export class Emitter {
  private handlers: Partial<Record<PlayerEvent, Array<(info?: unknown) => void>>> = {};

  on(event: PlayerEvent, cb: (info?: unknown) => void): () => void {
    const list = this.handlers[event] || (this.handlers[event] = []);
    list.push(cb);
    return () => {
      const i = list.indexOf(cb);
      if (i >= 0) list.splice(i, 1);
    };
  }

  emit(event: PlayerEvent, info?: unknown): void {
    const list = this.handlers[event];
    if (!list) return;
    list.slice().forEach((cb) => cb(info));
  }

  clear(): void {
    this.handlers = {};
  }
}
