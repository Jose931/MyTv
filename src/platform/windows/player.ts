import { trackLabel } from '../../core/i18n';
import { Emitter } from '../events';
import type { Player, PlayerEvent, Track } from '../types';
import type { MytvNative } from './http';

const STALL_MS = 5000;
// Al cambiar de pista mpv vuelve a pedir los datos (unos 7 s): no es un corte (spec 005, research D-17).
const TRACK_STALL_MS = 15000;
// Tiempo tras el cambio en el que puede empezar esa espera.
const TRACK_CHANGE_MS = 5000;

interface MpvTrack {
  id: number;
  type: string;
  lang?: string;
  title?: string;
  selected?: boolean;
}

/** Reproductor de Windows: mpv controlado por JSON IPC desde el proceso principal (R-05). */
export function createWindowsPlayer(_host: HTMLElement): Player {
  const native = window.mytvNative as MytvNative;
  const emitter = new Emitter();
  let currentSec = 0;
  let duration: number | null = null;
  let live = false;
  let trackList: MpvTrack[] = [];
  let tracksStale = false; // la lista es la del vídeo anterior: hasta que el nuevo cargue no se da
  let stallTimer: number | null = null;
  let trackChangedAt = -TRACK_CHANGE_MS;
  let stalled = false; // se ha avisado de que faltan datos y aún no han vuelto
  let paused = false;
  let waitingData = false; // mpv está parado porque faltan datos (paused-for-cache)
  // Por dónde va la carga actual: hasta 'started', lo que llega puede ser del vídeo anterior.
  let stage: 'requested' | 'opening' | 'loaded' | 'started' = 'requested';
  let destroyed = false;
  let ready = false;
  const queue: Array<() => void> = [];

  function clearStall() {
    if (stallTimer !== null) {
      window.clearTimeout(stallTimer);
      stallTimer = null;
    }
  }
  function armStall() {
    if (stallTimer !== null || destroyed || paused) return;
    stallTimer = window.setTimeout(() => {
      stallTimer = null;
      if (destroyed) return;
      stalled = true;
      emitter.emit('stalled');
    }, Date.now() - trackChangedAt < TRACK_CHANGE_MS ? TRACK_STALL_MS : STALL_MS);
  }
  function changeTrack(name: string, value: unknown) {
    trackChangedAt = Date.now();
    // Si ya se estaban esperando datos, la espera empieza otra vez, con el plazo largo.
    if (stallTimer !== null) {
      clearStall();
      armStall();
    }
    whenReady(() => void native.mpv.set(name, value).catch(() => {}));
  }
  function whenReady(fn: () => void) {
    if (ready) fn();
    else queue.push(fn);
  }

  native.setVideoMode(true);

  const offEvents = native.mpv.onEvent((e) => {
    if (destroyed) return;
    if (e.event === 'start-file') {
      if (stage === 'requested') stage = 'opening';
    } else if (e.event === 'file-loaded') {
      if (stage === 'opening') {
        stage = 'loaded';
        tracksStale = false;
        emitter.emit('tracks');
      }
    } else if (e.event === 'property-change') {
      switch (e.name) {
        case 'time-pos':
          if (typeof e.data === 'number' && (stage === 'loaded' || stage === 'started')) {
            currentSec = e.data;
            if (stage === 'started') emitter.emit('time', currentSec);
          }
          break;
        case 'duration':
          duration = typeof e.data === 'number' ? e.data : null;
          break;
        case 'eof-reached':
          if (e.data === true) emitter.emit('ended');
          break;
        case 'paused-for-cache':
          waitingData = e.data === true;
          if (waitingData) armStall();
          else {
            clearStall();
            // mpv sigue solo, sin playback-restart: hay que avisar, o la app volvería a cargar el vídeo.
            // Antes de empezar no: de eso avisa el primer playback-restart.
            if (e.data === false && stalled && stage === 'started') {
              stalled = false;
              emitter.emit('playing');
              if (paused) emitter.emit('paused');
            }
          }
          break;
        case 'pause':
          paused = e.data === true;
          // En pausa no se espera a los datos; mpv no repite el aviso, así que al seguir se vuelve a mirar.
          if (paused) clearStall();
          else if (waitingData) armStall();
          if (stage === 'started') emitter.emit(paused ? 'paused' : 'playing');
          break;
        case 'track-list':
          trackList = Array.isArray(e.data) ? (e.data as MpvTrack[]) : [];
          emitter.emit('tracks');
          break;
      }
    } else if (e.event === 'playback-restart' && (stage === 'loaded' || stage === 'started')) {
      stage = 'started';
      clearStall();
      stalled = false;
      // Tras un salto en pausa, el vídeo sigue en pausa.
      if (!paused) emitter.emit('playing');
    } else if (e.event === 'end-file' && e.reason === 'error') {
      // Causa de red → "Reconectando…"; cualquier otra → fallo del contenido (R-08).
      if (/timed out|timeout|connection|network|reset|unreachable|resolve/i.test(String(e.error || ''))) {
        emitter.emit('stalled');
      } else {
        emitter.emit('error');
      }
    }
  });

  native.mpv
    .start()
    .then(() => {
      ['time-pos', 'duration', 'eof-reached', 'paused-for-cache', 'pause', 'track-list'].forEach((p) => native.mpv.observe(p));
      ready = true;
      queue.splice(0).forEach((fn) => fn());
    })
    .catch(() => {
      if (!destroyed) emitter.emit('error');
    });

  function tracksOf(type: 'audio' | 'sub'): Track[] {
    const out: Track[] = [];
    if (tracksStale) return out;
    trackList
      .filter((t) => t.type === type)
      .forEach((t, i) => {
        const lang = t.lang ? String(t.lang) : null;
        out.push({ id: String(t.id), label: trackLabel(lang, i), language: lang, selected: !!t.selected });
      });
    return out;
  }

  return {
    load(url, opts) {
      live = opts.live;
      currentSec = 0;
      duration = null;
      clearStall();
      tracksStale = true;
      trackChangedAt = -TRACK_CHANGE_MS;
      stalled = false;
      waitingData = false;
      paused = false;
      stage = 'requested';
      whenReady(() => {
        // mpv >= 0.38: loadfile <url> <flags> <index> <options>. Las opciones valen solo para este vídeo:
        // empieza en marcha y con sus pistas por defecto, sin arrastrar nada del anterior.
        let options = 'pause=no,aid=auto,sid=auto';
        if (opts.startSec && opts.startSec > 0) options += ',start=' + Math.floor(opts.startSec);
        native.mpv.command(['loadfile', url, 'replace', -1, options]).catch(() => emitter.emit('error'));
      });
    },
    play() {
      whenReady(() => void native.mpv.set('pause', false).catch(() => {}));
    },
    pause() {
      whenReady(() => void native.mpv.set('pause', true).catch(() => {}));
    },
    seek(toSec) {
      whenReady(() => void native.mpv.command(['seek', Math.max(0, toSec), 'absolute']).catch(() => {}));
    },
    get currentSec() {
      return currentSec;
    },
    get durationSec() {
      return live ? null : duration;
    },
    audioTracks: () => tracksOf('audio'),
    textTracks: () => tracksOf('sub'),
    selectAudio(id) {
      changeTrack('aid', Number(id));
    },
    selectText(id) {
      changeTrack('sid', id === null ? 'no' : Number(id));
    },
    on(event: PlayerEvent, cb) {
      return emitter.on(event, cb);
    },
    destroy() {
      destroyed = true;
      clearStall();
      offEvents();
      emitter.clear();
      native.setVideoMode(false);
      native.mpv.stop().catch(() => {});
    },
  };
}
