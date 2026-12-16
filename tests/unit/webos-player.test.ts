import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createWebosPlayer } from '../../src/platform/webos/player';

// Un <video> de mentira: la prueba decide qué eventos lanza.
function fakeVideo() {
  const handlers: Record<string, Array<() => void>> = {};
  return {
    style: {},
    paused: false,
    currentTime: 0,
    addEventListener: (name: string, fn: () => void) => (handlers[name] = handlers[name] || []).push(fn),
    fire: (name: string) => (handlers[name] || []).forEach((fn) => fn()),
    pause() {},
    load() {},
    removeAttribute() {},
  };
}

function create() {
  const video = fakeVideo();
  (globalThis as any).document = { createElement: () => video };
  const player = createWebosPlayer({ appendChild: () => {} } as any);
  const events: string[] = [];
  player.on('stalled', () => events.push('stalled'));
  return { video, events };
}

describe('reproductor de la TV: quedarse sin datos', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    (globalThis as any).window = {
      setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
      clearTimeout: (id: any) => clearTimeout(id),
      setInterval: (fn: () => void, ms: number) => setInterval(fn, ms),
      clearInterval: (id: any) => clearInterval(id),
    };
  });
  afterEach(() => {
    vi.useRealTimers();
    delete (globalThis as any).window;
    delete (globalThis as any).document;
  });

  it('en marcha, a los 5 segundos sin datos avisa', () => {
    const { video, events } = create();
    video.fire('waiting');
    vi.advanceTimersByTime(5000);
    expect(events).toEqual(['stalled']);
  });

  it('en pausa no avisa', () => {
    const { video, events } = create();
    video.paused = true;
    video.fire('waiting');
    video.fire('stalled');
    vi.advanceTimersByTime(10000);
    expect(events).toEqual([]);
  });

  it('pausar cancela la espera', () => {
    const { video, events } = create();
    video.fire('waiting');
    vi.advanceTimersByTime(3000);
    video.paused = true;
    video.fire('pause');
    vi.advanceTimersByTime(10000);
    expect(events).toEqual([]);
  });
});
