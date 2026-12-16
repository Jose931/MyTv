import { trackLabel } from '../../core/i18n';
import { Emitter } from '../events';
import type { Player, PlayerEvent, Track } from '../types';
import { createTvSubtitles } from './subtitles';

const STALL_MS = 5000;

/** Reproductor de webOS: elemento <video> del navegador de la TV (research R-06). */
export function createWebosPlayer(host: HTMLElement): Player {
  const video = document.createElement('video');
  video.style.width = '100%';
  video.style.height = '100%';
  video.style.background = '#000';
  video.autoplay = true;
  host.appendChild(video);

  const emitter = new Emitter();
  let live = false;
  let startSec = 0;
  let stallTimer: number | null = null;
  let timeTimer: number | null = null;
  let destroyed = false;
  const tvSubtitles = createTvSubtitles(video, () => emitter.emit('tracks'));

  function clearStall() {
    if (stallTimer !== null) {
      window.clearTimeout(stallTimer);
      stallTimer = null;
    }
  }
  function armStall() {
    // En pausa la TV puede avisar de que no llegan datos: no es un corte.
    if (stallTimer !== null || destroyed || video.paused) return;
    stallTimer = window.setTimeout(() => {
      stallTimer = null;
      if (!destroyed) emitter.emit('stalled');
    }, STALL_MS);
  }

  video.addEventListener('loadedmetadata', () => {
    if (startSec > 0 && !live) {
      try {
        video.currentTime = startSec;
      } catch (e) {
        /* se ignora: empezará desde el principio */
      }
    }
    emitter.emit('tracks');
  });
  video.addEventListener('playing', () => {
    clearStall();
    tvSubtitles.started();
    emitter.emit('playing');
  });
  video.addEventListener('pause', () => {
    clearStall();
    emitter.emit('paused');
  });
  video.addEventListener('timeupdate', () => clearStall());
  video.addEventListener('waiting', armStall);
  video.addEventListener('stalled', armStall);
  video.addEventListener('ended', () => emitter.emit('ended'));
  video.addEventListener('error', () => {
    const err = video.error;
    if (!err) return;
    if (err.code === 2 /* MEDIA_ERR_NETWORK */) emitter.emit('stalled');
    else if (err.code === 3 /* DECODE */ || err.code === 4 /* SRC_NOT_SUPPORTED */) emitter.emit('error');
  });

  timeTimer = window.setInterval(() => {
    if (!destroyed) emitter.emit('time', video.currentTime);
  }, 1000);

  // Cambios en las listas de pistas.
  const anyVideo = video as any;
  const notifyTracks = () => emitter.emit('tracks');
  ['audioTracks', 'textTracks'].forEach((name) => {
    const list = anyVideo[name];
    if (list && list.addEventListener) {
      list.addEventListener('addtrack', notifyTracks);
      list.addEventListener('removetrack', notifyTracks);
      list.addEventListener('change', notifyTracks);
    }
  });

  function audioTracks(): Track[] {
    const list = anyVideo.audioTracks;
    const out: Track[] = [];
    if (!list) return out;
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      const lang: string | null = t.language ? String(t.language) : null;
      out.push({ id: String(i), label: trackLabel(lang, i), language: lang, selected: !!t.enabled });
    }
    return out;
  }

  function textTracks(): Track[] {
    // Los incrustados que anuncia el servicio multimedia; si no hay, los del <video>.
    const embedded = tvSubtitles.list();
    if (embedded.length) {
      return embedded.map((x, i) => ({ id: String(x.index), label: trackLabel(x.lang, i), language: x.lang, selected: tvSubtitles.selected() === x.index }));
    }
    const list = video.textTracks;
    const out: Track[] = [];
    if (!list) return out;
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (t.kind !== 'subtitles' && t.kind !== 'captions') continue;
      const lang: string | null = t.language ? String(t.language) : null;
      out.push({ id: String(i), label: trackLabel(lang, out.length), language: lang, selected: t.mode === 'showing' });
    }
    return out;
  }

  return {
    load(url, opts) {
      live = opts.live;
      startSec = opts.startSec || 0;
      clearStall();
      tvSubtitles.load();
      video.src = url;
      video.load();
      const p = video.play() as unknown as Promise<void> | undefined;
      if (p && p.catch) p.catch(() => {});
    },
    play() {
      const p = video.play() as unknown as Promise<void> | undefined;
      if (p && p.catch) p.catch(() => {});
    },
    pause() {
      video.pause();
    },
    seek(toSec) {
      video.currentTime = Math.max(0, toSec);
    },
    get currentSec() {
      return video.currentTime || 0;
    },
    get durationSec() {
      if (live) return null;
      const d = video.duration;
      return isFinite(d) && d > 0 ? d : null;
    },
    audioTracks,
    textTracks,
    selectAudio(id) {
      const list = anyVideo.audioTracks;
      if (!list) return;
      for (let i = 0; i < list.length; i++) list[i].enabled = String(i) === id;
      tvSubtitles.restore();
      emitter.emit('tracks');
    },
    selectText(id) {
      if (tvSubtitles.list().length) {
        tvSubtitles.select(id === null ? null : Number(id));
        emitter.emit('tracks');
        return;
      }
      const list = video.textTracks;
      if (!list) return;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (t.kind !== 'subtitles' && t.kind !== 'captions') continue;
        t.mode = id !== null && String(i) === id ? 'showing' : 'disabled';
      }
      emitter.emit('tracks');
    },
    on(event: PlayerEvent, cb) {
      return emitter.on(event, cb);
    },
    destroy() {
      destroyed = true;
      clearStall();
      tvSubtitles.stop();
      if (timeTimer !== null) window.clearInterval(timeTimer);
      emitter.clear();
      try {
        video.pause();
      } catch (e) {
        /* nada */
      }
      video.removeAttribute('src');
      video.load();
      if (video.parentNode) video.parentNode.removeChild(video);
    },
  };
}
