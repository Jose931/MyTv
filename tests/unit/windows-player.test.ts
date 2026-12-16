import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createWindowsPlayer } from '../../src/platform/windows/player';

type MpvEvent = { event: string; name?: string; data?: unknown; reason?: string; error?: string };

// Un mpv de mentira: la prueba decide qué avisos llegan.
let send: (e: MpvEvent) => void;
let commands: unknown[][];
let sets: Array<[string, unknown]>;
function installNative() {
  const done = () => Promise.resolve();
  commands = [];
  sets = [];
  (globalThis as any).window = {
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
    clearTimeout: (id: any) => clearTimeout(id),
    mytvNative: {
      setVideoMode: () => {},
      mpv: {
        start: done,
        stop: done,
        set: (name: string, value: unknown) => {
          sets.push([name, value]);
          return Promise.resolve();
        },
        command: (cmd: unknown[]) => {
          commands.push(cmd);
          return Promise.resolve();
        },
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
const event = (name: string) => send({ event: name });
/** Los avisos con los que mpv empieza un vídeo. */
function startVideo() {
  event('start-file');
  event('file-loaded');
  event('playback-restart');
}

const URL = 'http://ejemplo.invalid/video';

async function open(startSec?: number) {
  const player = createWindowsPlayer(null as any);
  const events: string[] = [];
  (['playing', 'paused', 'stalled'] as const).forEach((e) => player.on(e, () => events.push(e)));
  const times: number[] = [];
  player.on('time', () => times.push(player.currentSec));
  await vi.advanceTimersByTimeAsync(0); // mpv en marcha
  player.load(URL, { startSec, live: false });
  return { player, events, times };
}
/** Un vídeo ya empezado, sin los avisos del arranque. */
async function playing() {
  const o = await open();
  startVideo();
  o.events.length = 0;
  return o;
}

beforeEach(() => {
  vi.useFakeTimers();
  installNative();
});
afterEach(() => {
  vi.useRealTimers();
  delete (globalThis as any).window;
});

describe('reproductor de Windows: cargar', () => {
  it('empieza en marcha y con las pistas por defecto, sin una orden de pausa aparte', async () => {
    await open();
    expect(commands).toEqual([['loadfile', URL, 'replace', -1, 'pause=no,aid=auto,sid=auto']]);
    expect(sets).toEqual([]);
  });

  it('con segundo de inicio', async () => {
    await open(754.6);
    expect(commands[0][4]).toBe('pause=no,aid=auto,sid=auto,start=754');
  });

  it('no avisa de "playing" hasta que el vídeo empieza de verdad', async () => {
    const { events } = await open();
    property('pause', false); // llega al observar la propiedad, sin vídeo todavía
    event('playback-restart'); // del vídeo anterior
    event('start-file');
    event('file-loaded');
    expect(events).toEqual([]);
    event('playback-restart');
    expect(events).toEqual(['playing']);
  });

  it('ignora la posición que aún llega del vídeo anterior', async () => {
    const { player, times } = await playing();
    property('time-pos', 900);
    player.load(URL, { live: false });
    property('time-pos', 901);
    expect(player.currentSec).toBe(0);
    startVideo();
    property('time-pos', 2);
    expect(times).toEqual([900, 2]);
  });
});

describe('reproductor de Windows: pausa y saltos', () => {
  it('un salto en pausa no avisa de que se está reproduciendo', async () => {
    const { events } = await playing();
    property('pause', true);
    event('playback-restart');
    expect(events).toEqual(['paused']);
  });
});

describe('reproductor de Windows: quedarse sin datos', () => {
  it('si tras "stalled" vuelven los datos, avisa de que se está reproduciendo', async () => {
    const { events } = await playing();
    property('paused-for-cache', true);
    vi.advanceTimersByTime(5000);
    expect(events).toEqual(['stalled']);
    property('paused-for-cache', false);
    expect(events).toEqual(['stalled', 'playing']);
  });

  it('un corte de menos de 5 segundos no avisa de nada', async () => {
    const { events } = await playing();
    property('paused-for-cache', true);
    vi.advanceTimersByTime(4000);
    property('paused-for-cache', false);
    vi.advanceTimersByTime(5000);
    expect(events).toEqual([]);
  });

  it('en pausa no se avisa, y pausar cancela la espera', async () => {
    const { events } = await playing();
    property('paused-for-cache', true);
    vi.advanceTimersByTime(3000);
    property('pause', true);
    vi.advanceTimersByTime(10000);
    expect(events).toEqual(['paused']);
  });

  it('al reanudar, si siguen faltando datos, vuelve a esperar', async () => {
    const { events } = await playing();
    property('pause', true);
    property('paused-for-cache', true);
    vi.advanceTimersByTime(10000);
    property('pause', false);
    vi.advanceTimersByTime(5000);
    expect(events).toEqual(['paused', 'playing', 'stalled']);
  });

  it('si los datos vuelven con el vídeo en pausa, sigue en pausa', async () => {
    const { events } = await playing();
    property('paused-for-cache', true);
    vi.advanceTimersByTime(5000);
    property('pause', true);
    events.length = 0;
    property('paused-for-cache', false);
    expect(events).toEqual(['playing', 'paused']);
  });

  it('sin datos antes de empezar: "playing" llega solo cuando empieza', async () => {
    const { events } = await open();
    event('start-file');
    property('paused-for-cache', true);
    vi.advanceTimersByTime(5000);
    property('paused-for-cache', false);
    expect(events).toEqual(['stalled']);
    event('file-loaded');
    event('playback-restart');
    expect(events).toEqual(['stalled', 'playing']);
  });

  it('el fin de la carga (propiedad sin valor) no cuenta como recuperación', async () => {
    const { events } = await playing();
    property('paused-for-cache', true);
    vi.advanceTimersByTime(5000);
    property('paused-for-cache', undefined);
    expect(events).toEqual(['stalled']);
  });

  it('tras volver a cargar, los datos de la carga anterior no cuentan', async () => {
    const { player, events } = await playing();
    property('paused-for-cache', true);
    vi.advanceTimersByTime(5000);
    player.load(URL, { live: false });
    property('paused-for-cache', false);
    expect(events).toEqual(['stalled']);
  });
});

// Cambiar de pista obliga a mpv a pedir los datos otra vez, unos 7 s: no es un corte (research D-17).
describe('reproductor de Windows: cambio de pista', () => {
  it.each(['selectAudio', 'selectText'] as const)('tras %s espera 15 segundos antes de avisar', async (select) => {
    const { player, events } = await playing();
    player[select]('2');
    property('paused-for-cache', true);
    vi.advanceTimersByTime(14000);
    expect(events).toEqual([]);
    vi.advanceTimersByTime(1000);
    expect(events).toEqual(['stalled']);
  });

  it('si ya faltaban datos, la espera se alarga', async () => {
    const { player, events } = await playing();
    property('paused-for-cache', true);
    player.selectAudio('2');
    vi.advanceTimersByTime(14000);
    expect(events).toEqual([]);
  });

  it('un corte posterior vuelve a avisar a los 5 segundos', async () => {
    const { player, events } = await playing();
    player.selectAudio('2');
    vi.advanceTimersByTime(20000);
    property('paused-for-cache', true);
    vi.advanceTimersByTime(5000);
    expect(events).toEqual(['stalled']);
  });
});

// Al cargar otro vídeo, la lista que queda es la del anterior: no se puede elegir sobre ella.
describe('reproductor de Windows: lista de pistas', () => {
  const list = [{ id: 1, type: 'audio', lang: 'eng', selected: true }, { id: 2, type: 'audio', lang: 'spa' }];

  it('no da las pistas del vídeo anterior, y avisa cuando las del nuevo están disponibles', async () => {
    const { player } = await playing();
    property('track-list', list);
    let notices = 0;
    player.on('tracks', () => notices++);
    player.load(URL, { live: false });
    expect(player.audioTracks()).toEqual([]);
    event('start-file');
    expect(player.audioTracks()).toEqual([]);
    // Si la lista nueva es igual que la anterior, mpv puede no repetirla: se avisa al cargar el archivo.
    event('file-loaded');
    expect(notices).toBe(1);
    expect(player.audioTracks().map((x) => x.id)).toEqual(['1', '2']);
  });
});
