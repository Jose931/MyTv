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

let createdPlayer: ReturnType<typeof createWebosPlayer> | null = null;

function create() {
  const video = fakeVideo();
  (globalThis as any).document = { createElement: () => video };
  const player = createWebosPlayer({ appendChild: () => {} } as any);
  createdPlayer = player;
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

// En la TV los subtítulos incrustados no salen en textTracks: los da el servicio multimedia (research D-18).
describe('reproductor de la TV: subtítulos incrustados', () => {
  let calls: Array<{ method: string; params: any }>;
  let subscriptions: Array<{ mediaId: string; send: (msg: object) => void; cancelled: boolean }>;

  beforeEach(() => {
    vi.useFakeTimers();
    calls = [];
    subscriptions = [];
    (globalThis as any).window = {
      setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
      clearTimeout: (id: any) => clearTimeout(id),
      setInterval: (fn: () => void, ms: number) => setInterval(fn, ms),
      clearInterval: (id: any) => clearInterval(id),
    };
    (globalThis as any).PalmServiceBridge = class {
      onservicecallback: (msg: string) => void = () => {};
      private sub: { cancelled: boolean } | null = null;
      call(uri: string, payload: string) {
        const method = uri.replace('luna://com.webos.media/', '');
        const params = JSON.parse(payload);
        if (method === 'subscribe') {
          const sub = { mediaId: params.mediaId, send: (msg: object) => this.onservicecallback(JSON.stringify(msg)), cancelled: false };
          this.sub = sub;
          subscriptions.push(sub);
        } else calls.push({ method, params });
      }
      cancel() {
        if (this.sub) this.sub.cancelled = true;
      }
    };
  });
  afterEach(() => {
    vi.useRealTimers();
    delete (globalThis as any).window;
    delete (globalThis as any).document;
    delete (globalThis as any).PalmServiceBridge;
  });

  const source = (...langs: string[]) => ({
    sourceInfo: { programInfo: [{ subtitleTrackInfo: langs.map((language, i) => ({ trackNum: i, language, type: 'text' })) }] },
  });

  /** Carga un vídeo y le llega la lista del servicio. */
  function loaded(...langs: string[]) {
    const { video } = create();
    const anyVideo = video as any;
    anyVideo.play = () => {};
    anyVideo.audioTracks = [{ language: 'es', enabled: true }, { language: 'en', enabled: false }];
    const player = createdPlayer!;
    let notices = 0;
    player.on('tracks', () => notices++);
    player.load('http://ejemplo.invalid/video', { live: false });
    anyVideo.mediaId = 'uno';
    vi.advanceTimersByTime(20);
    subscriptions[0].send(source(...langs));
    return { video: anyVideo, player, notices: () => notices };
  }
  const selected = (player: any) => player.textTracks().map((x: any) => (x.selected ? '*' : '') + x.language);

  it('los lista con su idioma, con el primero activo, que es el que pinta la TV', () => {
    const { player, notices } = loaded('es', 'en');
    expect(subscriptions[0].mediaId).toBe('uno');
    expect(subscriptions[0].cancelled).toBe(true);
    expect(notices()).toBe(1);
    expect(selected(player)).toEqual(['*es', 'en']);
    expect(player.textTracks().map((x) => x.label)).toEqual(['Español', 'Inglés']);
    expect(calls).toEqual([]);
  });

  it('elegir otro con el vídeo en marcha: activa y selecciona', () => {
    const { video, player } = loaded('es', 'en');
    video.fire('playing');
    player.selectText('1');
    vi.advanceTimersByTime(1000);
    expect(calls).toEqual([
      { method: 'setSubtitleEnable', params: { enable: true, mediaId: 'uno' } },
      { method: 'selectTrack', params: { type: 'text', index: 1, mediaId: 'uno' } },
    ]);
    expect(selected(player)).toEqual(['es', '*en']);
  });

  it('"Desactivados" elegido antes de empezar se aplica al empezar', () => {
    const { video, player } = loaded('es');
    player.selectText(null);
    vi.advanceTimersByTime(5000);
    expect(calls).toEqual([]);
    video.fire('playing');
    vi.advanceTimersByTime(2000);
    expect(calls).toEqual([{ method: 'setSubtitleEnable', params: { enable: false, mediaId: 'uno' } }]);
  });

  it('al cambiar de audio, que los quita, los vuelve a poner', () => {
    const { video, player } = loaded('es', 'en');
    video.fire('playing');
    player.selectAudio('1');
    vi.advanceTimersByTime(2000);
    expect(calls.map((c) => c.method)).toEqual(['setSubtitleEnable', 'selectTrack']);
    expect(calls[1].params.index).toBe(0);
  });

  it('no se apunta al identificador provisional que da la TV mientras crea el vídeo', () => {
    const { video, player } = loaded('es');
    player.load('http://ejemplo.invalid/otro', { live: false });
    video.mediaId = '<invalid mediaId>';
    vi.advanceTimersByTime(4000);
    expect(subscriptions.length).toBe(1);
    video.mediaId = 'dos';
    vi.advanceTimersByTime(20);
    expect(subscriptions[1].mediaId).toBe('dos');
  });

  it('si el identificador cambia antes de llegar la lista, se apunta al nuevo', () => {
    const { video, player } = loaded('es');
    player.load('http://ejemplo.invalid/otro', { live: false });
    video.mediaId = 'dos';
    vi.advanceTimersByTime(20);
    video.mediaId = 'tres';
    vi.advanceTimersByTime(20);
    expect(subscriptions.map((x) => x.mediaId)).toEqual(['uno', 'dos', 'tres']);
    expect(subscriptions[1].cancelled).toBe(true);
    subscriptions[2].send(source('en'));
    expect(selected(player)).toEqual(['*en']);
  });

  it('al cargar otro vídeo, olvida la lista anterior y pide la del nuevo', () => {
    const { video, player } = loaded('es');
    player.load('http://ejemplo.invalid/otro', { live: false });
    expect(player.textTracks()).toEqual([]);
    vi.advanceTimersByTime(100);
    expect(subscriptions.length).toBe(1); // el identificador aún es el del vídeo anterior
    video.mediaId = 'dos';
    vi.advanceTimersByTime(20);
    expect(subscriptions[1].mediaId).toBe('dos');
  });
});
