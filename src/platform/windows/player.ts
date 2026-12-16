import { trackLabel } from '../../core/i18n';
import { Emitter } from '../events';
import type { Player, PlayerEvent, Track } from '../types';
import type { MytvNative } from './http';

const STALL_MS = 5000;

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
  let stallTimer: number | null = null;
  let stalled = false; // se ha avisado de que faltan datos y aún no han vuelto
  let paused = false;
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
    if (stallTimer !== null || destroyed) return;
    stallTimer = window.setTimeout(() => {
      stallTimer = null;
      if (destroyed) return;
      stalled = true;
      emitter.emit('stalled');
    }, STALL_MS);
  }
  function whenReady(fn: () => void) {
    if (ready) fn();
    else queue.push(fn);
  }

  native.setVideoMode(true);

  const offEvents = native.mpv.onEvent((e) => {
    if (destroyed) return;
    if (e.event === 'property-change') {
      switch (e.name) {
        case 'time-pos':
          if (typeof e.data === 'number') {
            currentSec = e.data;
            emitter.emit('time', currentSec);
          }
          break;
        case 'duration':
          duration = typeof e.data === 'number' ? e.data : null;
          break;
        case 'eof-reached':
          if (e.data === true) emitter.emit('ended');
          break;
        case 'paused-for-cache':
          if (e.data === true) armStall();
          else {
            clearStall();
            // mpv sigue solo, sin playback-restart: hay que avisar, o la app volvería a cargar el vídeo.
            if (e.data === false && stalled) {
              stalled = false;
              emitter.emit('playing');
              if (paused) emitter.emit('paused');
            }
          }
          break;
        case 'pause':
          paused = e.data === true;
          emitter.emit(paused ? 'paused' : 'playing');
          break;
        case 'track-list':
          trackList = Array.isArray(e.data) ? (e.data as MpvTrack[]) : [];
          emitter.emit('tracks');
          break;
      }
    } else if (e.event === 'playback-restart') {
      clearStall();
      stalled = false;
      emitter.emit('playing');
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
      stalled = false;
      whenReady(() => {
        // mpv >= 0.38: loadfile <url> <flags> <index> <options>.
        const cmd: (string | number)[] = ['loadfile', url, 'replace'];
        if (opts.startSec && opts.startSec > 0) {
          cmd.push(-1, 'start=' + Math.floor(opts.startSec));
        }
        native.mpv.set('pause', false).catch(() => {});
        native.mpv.command(cmd).catch(() => emitter.emit('error'));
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
      whenReady(() => void native.mpv.set('aid', Number(id)).catch(() => {}));
    },
    selectText(id) {
      whenReady(() => void native.mpv.set('sid', id === null ? 'no' : Number(id)).catch(() => {}));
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
