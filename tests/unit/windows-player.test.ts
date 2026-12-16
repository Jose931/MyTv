import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createWindowsPlayer } from '../../src/platform/windows/player';

type MpvEvent = { event: string; name?: string; data?: unknown; reason?: string; error?: string };

// Un mpv de mentira: la prueba decide qué avisos llegan.
let send: (e: MpvEvent) => void;
function installNative() {
  const done = () => Promise.resolve();
  (globalThis as any).window = {
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
    clearTimeout: (id: any) => clearTimeout(id),
    mytvNative: {
      setVideoMode: () => {},
      mpv: {
        start: done,
        stop: done,
        set: done,
        command: done,
        observe: () => {},
        onEvent: (cb: (e: MpvEvent) => void) => {
          send = cb;
          return () => {};
        },
      },
    },
  };
}
const property = (name: string, data: unknown) => send({ event: 'property-change', name, data });

function play() {
  const player = createWindowsPlayer(null as any);
  const events: string[] = [];
  (['playing', 'paused', 'stalled'] as const).forEach((e) => player.on(e, () => events.push(e)));
  player.load('http://ejemplo.invalid/video', { live: false });
  return { player, events };
}

describe('reproductor de Windows: quedarse sin datos', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    installNative();
  });
  afterEach(() => {
    vi.useRealTimers();
    delete (globalThis as any).window;
  });

  it('si tras "stalled" vuelven los datos, avisa de que se está reproduciendo', () => {
    const { events } = play();
    property('paused-for-cache', true);
    vi.advanceTimersByTime(5000);
    expect(events).toEqual(['stalled']);
    property('paused-for-cache', false);
    expect(events).toEqual(['stalled', 'playing']);
  });

  it('un corte de menos de 5 segundos no avisa de nada', () => {
    const { events } = play();
    property('paused-for-cache', true);
    vi.advanceTimersByTime(4000);
    property('paused-for-cache', false);
    vi.advanceTimersByTime(5000);
    expect(events).toEqual([]);
  });

  it('si el vídeo estaba en pausa, sigue en pausa', () => {
    const { events } = play();
    property('pause', true);
    property('paused-for-cache', true);
    vi.advanceTimersByTime(5000);
    events.length = 0;
    property('paused-for-cache', false);
    expect(events).toEqual(['playing', 'paused']);
  });

  it('el fin de la carga (propiedad sin valor) no cuenta como recuperación', () => {
    const { events } = play();
    property('paused-for-cache', true);
    vi.advanceTimersByTime(5000);
    property('paused-for-cache', undefined);
    expect(events).toEqual(['stalled']);
  });

  it('tras volver a cargar, los datos de la carga anterior no cuentan', () => {
    const { player, events } = play();
    property('paused-for-cache', true);
    vi.advanceTimersByTime(5000);
    player.load('http://ejemplo.invalid/video', { live: false });
    property('paused-for-cache', false);
    expect(events).toEqual(['stalled']);
  });
});
