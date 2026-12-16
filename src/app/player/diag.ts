// TEMPORAL (spec 005, research D-01): cuenta los tirones y apunta por qué. Solo se usa en la versión
// de diagnóstico (node tools/build.mjs --diag) y se elimina al cerrar la historia 1.
// No cambia nada de la reproducción: solo lee. No muestra ni guarda ninguna dirección.
import { onCatalogChange } from '../../core/catalog';
import { onLocalChange } from '../../core/lists';
import { onSynced } from '../../core/sync';
import type { MytvNative } from '../../platform/windows/http';

const SAMPLE_MS = 125;
/** Tirón: el vídeo avanza menos de la mitad que el reloj durante este tiempo. */
const WINDOW_MS = 250;
const SEEK_GRACE_MS = 2000;
const RESUME_GRACE_MS = 500;
const TASK_BEFORE_MS = 2000;
/** En Windows, una respuesta de mpv más lenta que esto no sirve para medir (la app estaba ocupada). */
const MAX_ROUNDTRIP_MS = 100;

type Kind = 'datos' | 'imágenes' | 'app' | 'otro';

interface Sample {
  at: number;
  pos: number;
}

interface Stall {
  startAt: number;
  endAt: number;
  videoSec: number;
  noData: boolean;
  reserveSec: number | null;
  dropped: number;
  extra: string;
}

export interface Diag {
  /** Se ha pedido un vídeo o un canal (también al reconectar). */
  load(): void;
  /** Se ha pedido un salto. */
  seek(): void;
  stop(): void;
}

let marks: Array<{ at: number; name: string }> = [];

/** Apunta una tarea de la app, para saber si coincide con un tirón. */
export function mark(name: string): void {
  const at = Date.now();
  marks = marks.filter((m) => at - m.at < 60000);
  marks.push({ at, name });
}

export function startDiag(platformId: 'webos' | 'windows', host: HTMLElement): Diag {
  // En el navegador de desarrollo no hay mpv: se mide el <video>, como en la TV.
  const native: MytvNative | null = (platformId === 'windows' && window.mytvNative) || null;
  const video = () => host.querySelector('video') as any;

  let generation = 0;
  let loadedAt = 0;
  let startedAfter: number | null = null;
  let advances = 0;
  let samples: Sample[] = [];
  let ignoreUntil = 0;
  let paused = false;
  let waitingAt = 0;
  let busy = false;
  let stall: Stall | null = null;
  const stalls: Stall[] = [];
  let playingMs = 0;

  // Contadores de imágenes perdidas, leídos cada segundo: se guardan los últimos para restar.
  let drops: Array<{ at: number; total: number }> = [];
  let dropText = '—';

  const offs = [onLocalChange(() => mark('guardar')), onSynced(() => mark('sincronizar')), onCatalogChange(() => mark('catálogo'))];
  const onWaiting = () => {
    waitingAt = Date.now();
    if (stall) stall.noData = true;
  };
  // Los eventos del <video> no burbujean: se escuchan en la fase de captura.
  host.addEventListener('waiting', onWaiting, true);

  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;top:16px;left:16px;z-index:99999;padding:10px 14px;background:rgba(0,0,0,.75);color:#0f0;font:18px/1.35 monospace;white-space:pre;pointer-events:none;';
  document.body.appendChild(panel);

  function mpvGet(name: string): Promise<any> {
    return (native as MytvNative).mpv.get(name).catch(() => null);
  }

  /** Posición y pausa actuales; null si ahora no se puede saber. */
  async function read(): Promise<{ at: number; pos: number; paused: boolean } | null> {
    if (!native) {
      const v = video();
      return v ? { at: Date.now(), pos: v.currentTime, paused: !!v.paused } : null;
    }
    const sent = Date.now();
    const [pos, pause] = await Promise.all([mpvGet('time-pos'), mpvGet('pause')]);
    const back = Date.now();
    if (typeof pos !== 'number' || back - sent > MAX_ROUNDTRIP_MS) return null;
    return { at: (sent + back) / 2, pos, paused: pause === true };
  }

  function reserveOfVideo(): number | null {
    const v = video();
    if (!v || !v.buffered) return null;
    const pos = v.currentTime;
    for (let i = 0; i < v.buffered.length; i++) {
      if (v.buffered.start(i) <= pos && pos <= v.buffered.end(i)) return v.buffered.end(i) - pos;
    }
    return 0;
  }

  async function readDrops(): Promise<void> {
    let total = 0;
    if (native) {
      const [vo, dec, mis] = await Promise.all([mpvGet('frame-drop-count'), mpvGet('decoder-frame-drop-count'), mpvGet('mistimed-frame-count')]);
      total = (Number(vo) || 0) + (Number(dec) || 0);
      dropText = 'salida ' + (Number(vo) || 0) + ' · descodificador ' + (Number(dec) || 0) + ' · a destiempo ' + (Number(mis) || 0);
    } else {
      const v = video();
      if (!v) return;
      const q = v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality() : null;
      total = q ? q.droppedVideoFrames : v.webkitDroppedFrameCount || 0;
      dropText = q || v.webkitDroppedFrameCount !== undefined ? String(total) : 'la TV no lo dice';
    }
    const at = Date.now();
    drops = drops.filter((d) => at - d.at < 10000);
    drops.push({ at, total });
  }

  function droppedSince(at: number): number {
    if (!drops.length) return 0;
    let before = drops[0];
    drops.forEach((d) => {
      if (d.at <= at) before = d;
    });
    return Math.max(0, drops[drops.length - 1].total - before.total);
  }

  async function describe(s: Stall): Promise<void> {
    if (native) {
      const [cache, reserve, hwdec] = await Promise.all([mpvGet('paused-for-cache'), mpvGet('demuxer-cache-duration'), mpvGet('hwdec-current')]);
      if (cache === true) s.noData = true;
      if (typeof reserve === 'number' && (s.reserveSec === null || reserve < s.reserveSec)) s.reserveSec = reserve;
      s.extra = 'hwdec ' + (hwdec || 'no');
    } else {
      const reserve = reserveOfVideo();
      if (reserve !== null && (s.reserveSec === null || reserve < s.reserveSec)) s.reserveSec = reserve;
      if (Date.now() - waitingAt < 1000) s.noData = true;
    }
    if (s.reserveSec !== null && s.reserveSec < 0.5) s.noData = true;
    await readDrops();
    s.dropped = droppedSince(s.startAt - 1000);
  }

  function tasksOf(s: Stall): string[] {
    const names: string[] = [];
    marks.forEach((m) => {
      if (m.at >= s.startAt - TASK_BEFORE_MS && m.at <= s.endAt && names.indexOf(m.name) < 0) names.push(m.name);
    });
    return names;
  }

  function kindOf(s: Stall): Kind {
    if (s.noData) return 'datos';
    if (s.dropped > 0) return 'imágenes';
    if (tasksOf(s).length) return 'app';
    return 'otro';
  }

  function reset(): void {
    samples = [];
    advances = 0;
    stall = null;
  }

  async function sample(): Promise<void> {
    const gen = generation;
    const now = await read();
    if (gen !== generation || !now) return;
    if (now.paused) {
      paused = true;
      reset();
      return;
    }
    if (paused) {
      paused = false;
      ignoreUntil = now.at + RESUME_GRACE_MS;
    }
    const last = samples[samples.length - 1];
    if (now.at < ignoreUntil) return;
    if (last) {
      const moved = now.pos - last.pos;
      const elapsed = (now.at - last.at) / 1000;
      // Salto o cambio de reloj del propio vídeo (no es un tirón): se empieza a medir de nuevo.
      if (moved < -0.5 || moved > elapsed + 2) {
        samples = [now];
        stall = null;
        return;
      }
      if (startedAfter === null) {
        // Ha empezado cuando avanza dos veces seguidas.
        advances = moved > 0 ? advances + 1 : 0;
        if (advances >= 2) {
          startedAfter = (now.at - loadedAt) / 1000;
          samples = [];
        }
      } else {
        playingMs += now.at - last.at;
      }
    }
    samples.push(now);
    while (samples.length > 2 && now.at - samples[1].at >= WINDOW_MS) samples.shift();
    if (startedAfter === null) return;

    const ref = samples[0];
    const span = now.at - ref.at;
    if (span < WINDOW_MS) return;
    const slow = now.pos - ref.pos < span / 2000;
    if (slow && !stall) {
      stall = { startAt: ref.at, endAt: now.at, videoSec: now.pos, noData: false, reserveSec: null, dropped: 0, extra: '' };
      stalls.push(stall);
      await describe(stall);
    } else if (slow && stall) {
      stall.endAt = now.at;
      if (!stall.noData) await describe(stall);
    } else if (stall) {
      stall = null;
    }
  }

  function clockOf(sec: number): string {
    const s = Math.floor(sec);
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }

  function render(): void {
    const count: Record<Kind, number> = { datos: 0, imágenes: 0, app: 0, otro: 0 };
    stalls.forEach((s) => (count[kindOf(s)] += 1));
    const lines = [
      'DIAGNÓSTICO · en marcha ' + clockOf(playingMs / 1000),
      'Tardó en empezar: ' + (startedAfter === null ? '…' : startedAfter.toFixed(1) + ' s'),
      'Tirones: ' + stalls.length + '  (datos ' + count.datos + ' · imágenes ' + count['imágenes'] + ' · app ' + count.app + ' · otro ' + count.otro + ')',
      'Imágenes perdidas: ' + dropText,
    ];
    stalls.slice(-5).forEach((s) => {
      const tasks = tasksOf(s);
      lines.push(
        clockOf(s.videoSec) + ' ' + kindOf(s) + ' ' + ((s.endAt - s.startAt) / 1000).toFixed(1) + 's' +
          ' · reserva ' + (s.reserveSec === null ? '?' : s.reserveSec.toFixed(1) + 's') +
          ' · perdidas ' + s.dropped +
          (tasks.length ? ' · ' + tasks.join(', ') : '') +
          (s.extra ? ' · ' + s.extra : ''),
      );
    });
    const text = lines.join('\n');
    if (panel.textContent !== text) panel.textContent = text;
  }

  const sampler = window.setInterval(() => {
    if (busy) return;
    busy = true;
    const done = () => {
      busy = false;
    };
    sample().then(done, done);
  }, SAMPLE_MS);
  const slowTimer = window.setInterval(() => {
    void readDrops().then(render);
  }, 1000);

  return {
    load() {
      generation += 1;
      loadedAt = Date.now();
      startedAfter = null;
      paused = false;
      ignoreUntil = 0;
      drops = [];
      reset();
    },
    seek() {
      ignoreUntil = Date.now() + SEEK_GRACE_MS;
      reset();
    },
    stop() {
      generation += 1;
      window.clearInterval(sampler);
      window.clearInterval(slowTimer);
      offs.forEach((off) => off());
      host.removeEventListener('waiting', onWaiting, true);
      if (panel.parentNode) panel.parentNode.removeChild(panel);
    },
  };
}
