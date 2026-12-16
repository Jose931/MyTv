// Reproductor (película, episodio o canal en directo). Máquina de estados de data-model.md:
// loading → playing ⇄ paused · reconnecting · countdown · refused · failed.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { getCurrentProfile, getMain } from '../../core/account-store';
import { getCatalog, getItem } from '../../core/catalog';
import { currentAndNext, getShortEpg, nextChannel } from '../../core/epg';
import type { ErrorType } from '../../core/errorlog';
import { AppError } from '../../core/errors';
import { t } from '../../core/i18n';
import { markFinished, saveProgress } from '../../core/progress';
import type { ProgressSeed } from '../../core/progress';
import { getSession } from '../../core/session';
import type { CatalogItem, Episode, EpgProgram, SeriesDetail } from '../../core/types';
import { getAccountInfo, getSeriesDetail, nextEpisode, playUrl } from '../../core/xtream';
import { getPlatform } from '../../platform';
import type { Player as PlayerApi, Track } from '../../platform/types';
import { Buttons } from '../components/Buttons';
import { showError } from '../components/ErrorDialog';
import { handleAccountInvalid } from '../nav/account';
import { setPlaying } from '../nav/background';
import { pushKeyHandler } from '../nav/keys';
import { router } from '../nav/router';
import { goNext } from '../nav/start';
import { spatial } from '../nav/spatial';
import { Controls } from '../player/Controls';
import { LiveInfo } from '../player/LiveInfo';
import { NextEpisode } from '../player/NextEpisode';
import { Reconnecting } from '../player/Reconnecting';
import { TracksMenu } from '../player/TracksMenu';
import { mark, startDiag } from '../player/diag';
import type { Diag } from '../player/diag';

type Phase = 'loading' | 'playing' | 'paused' | 'reconnecting' | 'countdown' | 'refused' | 'failed';

export interface PlayerParams {
  kind: 'movie' | 'episode' | 'live';
  id?: string;
  title?: string;
  ext?: string;
  startSec?: number;
  episode?: Episode;
  detail?: SeriesDetail;
  seriesTitle?: string;
}

const CONTROLS_MS = 5000;
const BANNER_MS = 4000;
const RECONNECT_TICK_MS = 5000;
// Un reintento cada 15 s (a los 5, 20, 35 y 50): antes no se corta una carga que todavía puede llegar (D-17).
const RECONNECT_TICKS_PER_TRY = 3;
const RECONNECT_TOTAL_MS = 60000;
const SAVE_EVERY_MS = 10000;

export function Player(params: PlayerParams) {
  const platform = getPlatform();
  const session = getSession();
  const live = params.kind === 'live';
  // Al salir se guarda el avance, y para entonces puede que ya no haya perfil en uso.
  const [profile] = useState(getCurrentProfile);

  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<PlayerApi | null>(null);
  const destroyedRef = useRef(false);
  const diagRef = useRef<Diag | null>(null); // temporal: diagnóstico de tirones (spec 005, D-01)

  const [phase, setPhaseState] = useState<Phase>('loading');
  const phaseRef = useRef<Phase>('loading');
  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };

  const [episode, setEpisode] = useState<Episode | undefined>(params.episode);
  const episodeRef = useRef<Episode | undefined>(params.episode);
  const detailRef = useRef<SeriesDetail | undefined>(params.detail);
  const [channel, setChannel] = useState<CatalogItem | undefined>(live && params.id ? getItem('live', params.id) : undefined);
  const channelRef = useRef<CatalogItem | undefined>(channel);

  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState<number | null>(null);
  const [controlsVisible, setControlsVisible] = useState(false);
  const [bannerVisible, setBannerVisible] = useState(false);
  const [tracksOpen, setTracksOpen] = useState(false);
  const [tracks, setTracks] = useState<{ audio: Track[]; text: Track[] }>({ audio: [], text: [] });
  const [programs, setPrograms] = useState<EpgProgram[]>([]);

  const controlsTimer = useRef<number | null>(null);
  const bannerTimer = useRef<number | null>(null);
  const reconnectTimer = useRef<number | null>(null);
  const reconnectSince = useRef(0);
  const lastPos = useRef(0);
  const startedRef = useRef(false); // el vídeo pedido ha empezado: hasta entonces no hay minuto que guardar
  const lastSave = useRef(0);
  const checking = useRef(false);
  const startSecRef = useRef(params.startSec || 0);
  const tracksOpenRef = useRef(false);
  tracksOpenRef.current = tracksOpen;
  const controlsRef = useRef(false);
  controlsRef.current = controlsVisible;
  const bannerRef = useRef(false);
  bannerRef.current = bannerVisible;

  // ---------- contenido actual ----------

  const contentName = (): string => {
    if (live) return channelRef.current ? channelRef.current.name : '';
    if (params.kind === 'episode') {
      const ep = episodeRef.current;
      return (params.seriesTitle || '') + (ep ? ' T' + ep.season + ' E' + ep.number : '');
    }
    return params.title || '';
  };

  const sourceUrl = (): string => {
    const s = getSession();
    if (!s) return '';
    if (live) return playUrl(s, { kind: 'live', id: channelRef.current ? channelRef.current.id : '' });
    if (params.kind === 'episode' && episodeRef.current) return playUrl(s, { kind: 'episode', id: episodeRef.current.id, ext: episodeRef.current.ext });
    return playUrl(s, { kind: 'movie', id: params.id || '', ext: params.ext });
  };

  const buildSeed = (pos: number, dur: number): ProgressSeed | null => {
    if (params.kind === 'movie') {
      return { key: 'movie:' + params.id, kind: 'movie', itemId: params.id || '', seriesId: null, season: null, episode: null, title: params.title || '', ext: params.ext || 'mp4', positionSec: pos, durationSec: dur };
    }
    const ep = episodeRef.current;
    if (params.kind === 'episode' && ep) {
      return { key: 'episode:' + ep.id, kind: 'episode', itemId: ep.id, seriesId: ep.seriesId, season: ep.season, episode: ep.number, title: params.seriesTitle || '', ext: ep.ext, positionSec: pos, durationSec: dur };
    }
    return null;
  };

  const nextSeed = (): ProgressSeed | null => {
    const ep = episodeRef.current;
    const detail = detailRef.current;
    if (params.kind !== 'episode' || !ep || !detail) return null;
    const n = nextEpisode(detail, ep);
    if (!n) return null;
    return { key: 'episode:' + n.id, kind: 'episode', itemId: n.id, seriesId: n.seriesId, season: n.season, episode: n.number, title: params.seriesTitle || '', ext: n.ext, positionSec: 0, durationSec: n.durationSec || 0 };
  };

  const saveNow = (finished?: boolean) => {
    const main = getMain();
    const p = playerRef.current;
    if (live || !p || !startedRef.current) return;
    // Se cerró la sesión o se eliminó el perfil desde otro dispositivo: no hay dónde guardar.
    if (profile === null || !main || !main.profiles.some((x) => x.id === profile)) return;
    const dur = p.durationSec || (episodeRef.current && episodeRef.current.durationSec) || 0;
    const pos = finished && dur > 0 ? dur : p.currentSec || lastPos.current;
    const seed = buildSeed(pos, dur);
    if (seed) saveProgress(profile, seed, nextSeed());
    lastSave.current = Date.now();
  };

  // ---------- control de reproducción ----------

  const destroyPlayer = () => {
    if (destroyedRef.current) return;
    destroyedRef.current = true;
    if (__DIAG__ && diagRef.current) diagRef.current.stop();
    if (playerRef.current) playerRef.current.destroy();
  };

  const startPlayback = (startSec: number) => {
    const p = playerRef.current;
    if (!p) return;
    setPhase('loading');
    startedRef.current = false;
    // Si la conexión falla durante la carga, la reconexión arranca desde aquí y no desde el principio.
    lastPos.current = startSec;
    setPosition(0);
    setDuration(null);
    if (__DIAG__ && diagRef.current) diagRef.current.load();
    p.load(sourceUrl(), { startSec: startSec > 0 ? startSec : undefined, live });
  };

  const close = () => {
    router.back();
  };

  const clearReconnect = () => {
    if (reconnectTimer.current !== null) {
      window.clearInterval(reconnectTimer.current);
      reconnectTimer.current = null;
    }
  };

  const fail = (type: ErrorType) => {
    clearReconnect();
    setPhase('failed');
    saveNow();
    destroyPlayer();
    showError({ type, content: contentName(), onAccept: close });
  };

  const enterReconnecting = () => {
    const ph = phaseRef.current;
    if (ph === 'reconnecting' || ph === 'failed' || ph === 'countdown') return;
    const p = playerRef.current;
    lastPos.current = p ? p.currentSec || lastPos.current : lastPos.current;
    setPhase('reconnecting');
    reconnectSince.current = Date.now();
    clearReconnect();
    let tick = 0;
    reconnectTimer.current = window.setInterval(() => {
      if (Date.now() - reconnectSince.current >= RECONNECT_TOTAL_MS) {
        fail('playback_lost');
        return;
      }
      tick += 1;
      if (tick % RECONNECT_TICKS_PER_TRY !== 1) return;
      const pl = playerRef.current;
      if (__DIAG__ && diagRef.current) diagRef.current.load();
      if (pl) pl.load(sourceUrl(), { startSec: live ? undefined : lastPos.current, live });
    }, RECONNECT_TICK_MS);
  };

  /** El proveedor no admite la IPTV: puede tardar unos segundos, mientras se mira si la cuenta tiene otra. */
  const refuse = (reason: 'expired' | 'rejected', expiresAt?: number | null) => {
    saveNow();
    destroyPlayer();
    setPhase('refused');
    handleAccountInvalid(reason, expiresAt);
  };

  // R-08: tras un fallo de contenido se consulta una vez la cuenta para elegir el mensaje.
  const onContentError = async () => {
    const ph = phaseRef.current;
    if (ph === 'failed' || ph === 'countdown' || ph === 'reconnecting' || checking.current) return;
    const s = getSession();
    if (!s) return;
    checking.current = true;
    try {
      const info = await getAccountInfo(platform, s.server, s.username, s.password);
      if (destroyedRef.current) return;
      if (info.status === 'expired') {
        refuse('expired', info.expiresAt);
      } else if (info.status !== 'active') {
        refuse('rejected');
      } else if (info.activeCons >= info.maxConnections) {
        fail('connection_limit');
      } else {
        fail('not_playable');
      }
    } catch (e) {
      if (destroyedRef.current) return;
      // Algunos proveedores rechazan los datos con un 401 o un 403.
      if (e instanceof AppError && e.type === 'bad_credentials') refuse('rejected');
      else enterReconnecting(); // la consulta tampoco responde
    } finally {
      checking.current = false;
    }
  };

  const onEnded = () => {
    if (live) {
      enterReconnecting();
      return;
    }
    saveNow(true);
    if (params.kind === 'episode' && nextSeed()) setPhase('countdown');
    else close();
  };

  const playNextEpisode = () => {
    const ep = episodeRef.current;
    const detail = detailRef.current;
    const n = ep && detail ? nextEpisode(detail, ep) : null;
    if (!n) {
      close();
      return;
    }
    episodeRef.current = n;
    setEpisode(n);
    startPlayback(0);
  };

  // ---------- controles y banner ----------

  const showControls = () => {
    setControlsVisible(true);
    if (controlsTimer.current !== null) window.clearTimeout(controlsTimer.current);
    controlsTimer.current = window.setTimeout(() => {
      if (!tracksOpenRef.current) setControlsVisible(false);
    }, CONTROLS_MS);
  };

  const showBanner = () => {
    setBannerVisible(true);
    if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
    bannerTimer.current = window.setTimeout(() => {
      if (!tracksOpenRef.current) setBannerVisible(false);
    }, BANNER_MS);
  };

  const togglePlay = () => {
    const p = playerRef.current;
    if (!p) return;
    if (phaseRef.current === 'paused') p.play();
    else if (phaseRef.current === 'playing') p.pause();
  };

  const seekBy = (delta: number) => {
    const p = playerRef.current;
    if (!p || live) return;
    const dur = p.durationSec;
    let target = (p.currentSec || 0) + delta;
    if (dur) target = Math.min(target, dur - 1);
    if (__DIAG__ && diagRef.current) diagRef.current.seek();
    p.seek(Math.max(0, target));
  };

  const seekTo = (fraction: number) => {
    const p = playerRef.current;
    if (!p || live || !p.durationSec) return;
    if (__DIAG__ && diagRef.current) diagRef.current.seek();
    p.seek(Math.max(0, Math.min(1, fraction)) * p.durationSec);
  };

  const refreshTracks = () => {
    const p = playerRef.current;
    if (p) setTracks({ audio: p.audioTracks(), text: p.textTracks() });
  };

  const openTracks = () => {
    refreshTracks();
    setTracksOpen(true);
  };

  const loadBannerInfo = (ch: CatalogItem | undefined) => {
    setPrograms([]);
    const s = getSession();
    if (!ch || !s) return;
    getShortEpg(platform, s, ch.id).then((list) => {
      if (channelRef.current && channelRef.current.id === ch.id && !destroyedRef.current) setPrograms(list);
    });
  };

  const switchChannel = (dir: 1 | -1) => {
    const cur = channelRef.current;
    const cat = getCatalog();
    if (!cur || !cat) return;
    const channels = cat.live.filter((c) => c.categoryId === cur.categoryId);
    const next = nextChannel(channels, cur.id, dir);
    if (!next || next.id === cur.id) return;
    channelRef.current = next;
    setChannel(next);
    startPlayback(0);
    loadBannerInfo(next);
    showBanner();
  };

  // ---------- montaje ----------

  useLayoutEffect(() => {
    if (!session) {
      goNext(false);
      return;
    }
    const host = hostRef.current as HTMLElement;
    const p = platform.createPlayer(host);
    playerRef.current = p;
    destroyedRef.current = false;
    if (__DIAG__) diagRef.current = startDiag(platform.id, host);

    const offs = [
      p.on('playing', () => {
        startedRef.current = true;
        if (phaseRef.current === 'reconnecting') clearReconnect();
        if (phaseRef.current !== 'countdown' && phaseRef.current !== 'failed') setPhase('playing');
        setDuration(p.durationSec);
        refreshTracks();
      }),
      p.on('paused', () => {
        if (phaseRef.current === 'playing') setPhase('paused');
      }),
      p.on('time', () => {
        const pos = p.currentSec;
        setPosition(pos);
        setDuration(p.durationSec);
        if (phaseRef.current === 'playing' || phaseRef.current === 'paused') lastPos.current = pos;
        if (!live && Date.now() - lastSave.current >= SAVE_EVERY_MS) saveNow();
      }),
      p.on('ended', onEnded),
      p.on('stalled', enterReconnecting),
      p.on('error', () => void onContentError()),
      p.on('tracks', refreshTracks),
    ];

    startPlayback(startSecRef.current);
    if (live) {
      loadBannerInfo(channelRef.current);
      showBanner();
    } else {
      showControls();
      // Si no vino la ficha de la serie (p. ej. desde Seguir viendo), se pide en silencio para el episodio siguiente.
      if (params.kind === 'episode' && !detailRef.current && params.episode) {
        getSeriesDetail(platform, session, params.episode.seriesId)
          .then((d) => {
            detailRef.current = d;
          })
          .catch(() => {});
      }
    }

    return () => {
      offs.forEach((off) => off());
      clearReconnect();
      if (controlsTimer.current !== null) window.clearTimeout(controlsTimer.current);
      if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
      if (phaseRef.current !== 'countdown') saveNow();
      destroyPlayer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Para la regla de los 30 minutos en segundo plano: en pausa no cuenta como reproducir.
  useEffect(() => setPlaying(phase !== 'paused' && phase !== 'failed'), [phase]);
  useEffect(() => () => setPlaying(false), []);

  // ---------- teclas ----------

  useLayoutEffect(
    () =>
      pushKeyHandler((key) => {
        const ph = phaseRef.current;
        if (ph === 'failed') return true;
        if (ph === 'refused') {
          if (key === 'back') close();
          return true;
        }
        if (tracksOpenRef.current) return false; // el menú de audio y subtítulos gestiona sus teclas
        const wasHidden = live ? !bannerRef.current : !controlsRef.current;

        if (key === 'back' || key === 'stop') {
          close();
          return true;
        }
        if (live) {
          if (key === 'up' || key === 'channelUp') return switchChannel(1), true;
          if (key === 'down' || key === 'channelDown') return switchChannel(-1), true;
          if (key === 'ok' || key === 'info') {
            if (wasHidden) {
              showBanner();
              return true;
            }
            if (key === 'info') return true;
            showBanner();
            return false; // con el banner visible, OK pulsa su botón "Audio y subtítulos"
          }
          return key === 'left' || key === 'right' || key === 'playPause';
        }
        // Película / episodio
        if (key === 'play' || key === 'pause' || key === 'playPause') {
          togglePlay();
          showControls();
          return true;
        }
        if (key === 'forward') return seekBy(30), showControls(), true;
        if (key === 'rewind') return seekBy(-30), showControls(), true;
        if (wasHidden) {
          // Con los controles ocultos: Izquierda/Derecha = ±10 s, OK = pausa; cualquier tecla los muestra.
          if (key === 'left') seekBy(-10);
          else if (key === 'right') seekBy(10);
          else if (key === 'ok') togglePlay();
          showControls();
          return true;
        }
        showControls();
        return false; // controles visibles: las flechas mueven el foco y OK pulsa el botón
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    if (__DIAG__) mark(controlsVisible || bannerVisible ? 'controles a la vista' : 'controles ocultos');
  }, [controlsVisible, bannerVisible]);

  // Con los controles visibles, el foco inicial está en ⏯.
  useEffect(() => {
    if (controlsVisible && !live) spatial.requestFocus({ zoneId: 'player-bottom', row: 0, col: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controlsVisible]);

  if (!session) return <div class="screen-player" />;

  const { current, next } = currentAndNext(programs, Date.now());
  const toggleOverlay = () => {
    if (tracksOpen) return;
    if (live) showBanner();
    else showControls();
  };

  return (
    <div class="screen-player" onMouseMove={() => !live && !tracksOpen && showControls()} onClick={toggleOverlay}>
      <div class="player-host" ref={hostRef} />
      {phase === 'loading' || phase === 'refused' ? <div class="player-loading">{t('common.loading')}</div> : null}
      {phase === 'reconnecting' ? <Reconnecting /> : null}
      {!live && controlsVisible && !tracksOpen && phase !== 'countdown' ? (
        <Controls position={position} duration={duration || (episode && episode.durationSec) || null} paused={phase === 'paused'} onTogglePlay={togglePlay} onSeekBy={seekBy} onSeekTo={seekTo} onTracks={openTracks} />
      ) : null}
      {live && bannerVisible && !tracksOpen ? (
        <div class="live-banner">
          <LiveInfo name={channel ? channel.name : ''} current={current} next={next} />
          <Buttons id="live-tracks" layout="row" autofocus buttons={[{ label: t('player.audioSubs'), onPress: openTracks }]} />
        </div>
      ) : null}
      {tracksOpen ? (
        <TracksMenu
          audio={tracks.audio}
          text={tracks.text}
          onSelectAudio={(id) => playerRef.current && playerRef.current.selectAudio(id)}
          onSelectText={(id) => playerRef.current && playerRef.current.selectText(id)}
          onClose={() => setTracksOpen(false)}
        />
      ) : null}
      {phase === 'countdown' ? <NextEpisode onNext={playNextEpisode} onCancel={close} /> : null}
    </div>
  );
}
