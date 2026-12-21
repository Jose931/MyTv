// Reproductor (película, episodio o canal en directo). Máquina de estados de data-model.md:
// loading → playing ⇄ paused · reconnecting · countdown · refused · failed.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { getCurrentProfile, getMain } from '../../core/account-store';
import { getCatalog, getItem } from '../../core/catalog';
import { currentAndNext, getShortEpg, nextChannel } from '../../core/epg';
import type { RawMoments } from '../../core/moments';
import type { ErrorType } from '../../core/errorlog';
import { AppError } from '../../core/errors';
import { t } from '../../core/i18n';
import { nowPlayingTitle } from '../../core/now-playing';
import { buttonAt, getRawMoments, resolveMoments } from '../../core/moments';
import { getTitleProgress, markFinished, saveProgress, setTracks } from '../../core/progress';
import type { ProgressSeed } from '../../core/progress';
import { getSession } from '../../core/session';
import { clock } from '../../core/text';
import { findTrack, mergeChoice } from '../../core/tracks';
import type { ColumnMarks } from '../../core/tracks';
import type { CatalogItem, Episode, EpgProgram, SeriesDetail, TracksChoice } from '../../core/types';
import { getAccountInfo, nextEpisode, playUrl } from '../../core/xtream';
import { getPlatform } from '../../platform';
import type { Player as PlayerApi, Track } from '../../platform/types';
import { Buttons } from '../components/Buttons';
import { closeDialog, hasOpenDialog, showDialog } from '../components/Dialog';
import { showError } from '../components/ErrorDialog';
import { handleAccountInvalid } from '../nav/account';
import { setPlaying } from '../nav/background';
import { pushKeyHandler } from '../nav/keys';
import { router } from '../nav/router';
import { goNext } from '../nav/start';
import { spatial } from '../nav/spatial';
import { ControlsBottom, ControlsTop } from '../player/Controls';
import { LiveInfo } from '../player/LiveInfo';
import { NextEpisode } from '../player/NextEpisode';
import { Reconnecting } from '../player/Reconnecting';
import { TracksMenu } from '../player/TracksMenu';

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
  const [tracks, setTrackLists] = useState<{ audio: Track[]; text: Track[] }>({ audio: [], text: [] });
  const [programs, setPrograms] = useState<EpgProgram[]>([]);

  const controlsTimer = useRef<number | null>(null);
  const bannerTimer = useRef<number | null>(null);
  const reconnectTimer = useRef<number | null>(null);
  const reconnectSince = useRef(0);
  const lastPos = useRef(0);
  const startedRef = useRef(false); // el vídeo pedido ha empezado: hasta entonces no hay minuto que guardar
  const lastDur = useRef(0); // al reconectar, el reproductor deja de dar la duración un momento
  const exitDialog = useRef<number | null>(null); // cuadro "¿Quieres parar el vídeo?", si está abierto
  const lastSave = useRef(0);
  const checking = useRef(false);
  // Audio y subtítulos elegidos (FR-013): los guardados del título o, en un canal, los de mientras se ve.
  const titleKey = (): string =>
    params.kind === 'episode' && episodeRef.current ? 'series:' + episodeRef.current.seriesId : 'movie:' + params.id;
  const [savedChoice] = useState<TracksChoice | null>(() => {
    const entry = !live && profile !== null ? getTitleProgress(profile, titleKey()) : null;
    return (entry && entry.tracks) || null;
  });
  const choiceRef = useRef(savedChoice);
  // Lo ya pedido en la carga actual, para no repetir la orden. null = tras Aceptar, no se toca nada más.
  const requested = useRef<{ audio?: string | null; text?: string | null } | null>({});
  const startSecRef = useRef(params.startSec || 0);
  const tracksOpenRef = useRef(false);
  tracksOpenRef.current = tracksOpen;
  const controlsRef = useRef(false);
  controlsRef.current = controlsVisible;
  const bannerRef = useRef(false);
  bannerRef.current = bannerVisible;
  const pressSkipRef = useRef<(() => void) | null>(null); // lo que hace el botón sobre el vídeo, si está
  const pastNext = useRef(false); // la posición ya ha pasado el momento del siguiente capítulo
  // Momentos del episodio que se ve, cuando llegan; y si se acaba de saltar la introducción.
  const rawMoments = useRef<RawMoments | null>(null);
  const introSkipped = useRef(false);
  const [, momentsChanged] = useState(0);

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

  /** La elección en uso va en todo lo que se guarda y manda sobre la del registro. */
  const withChoice = (seed: ProgressSeed): ProgressSeed => (choiceRef.current ? { ...seed, tracks: choiceRef.current } : seed);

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

  // ---------- momentos del episodio ----------

  /** La duración del reproductor y, si no la da, la del proveedor. */
  const knownDuration = (): number | null => {
    const p = playerRef.current;
    return (p && p.durationSec) || lastDur.current || (episodeRef.current && episodeRef.current.durationSec) || null;
  };

  const moments = () => resolveMoments(rawMoments.current, knownDuration(), nextSeed() !== null);

  /** Pide los momentos del episodio sin esperarlos (FR-023). También el último puede tener introducción. */
  const requestMoments = () => {
    rawMoments.current = null;
    introSkipped.current = false;
    const ep = episodeRef.current;
    if (params.kind !== 'episode' || !ep) return;
    const item = getItem('series', ep.seriesId);
    if (!item || !item.tmdbId) return;
    getRawMoments(platform, item.tmdbId, ep.season, ep.number).then((data) => {
      // Si ya se está viendo otro episodio, se ignora.
      if (destroyedRef.current || episodeRef.current !== ep) return;
      rawMoments.current = data;
      momentsChanged((n) => n + 1);
    });
  };

  /** En ese punto ya se ofrece el siguiente capítulo: el actual se da por visto (FR-020a). */
  const isPastNext = (pos: number): boolean => {
    const from = moments().nextFromSec;
    return from !== null && pos >= from;
  };

  const canSave = (): boolean => {
    const main = getMain();
    if (live || !playerRef.current || !startedRef.current) return false;
    // Se cerró la sesión o se eliminó el perfil desde otro dispositivo: no hay dónde guardar.
    return profile !== null && !!main && main.profiles.some((x) => x.id === profile);
  };

  /** Fuera de Seguir viendo y, si hay capítulo siguiente, queda él, sin empezar. */
  const finish = () => {
    if (!canSave()) return;
    const p = playerRef.current as PlayerApi;
    const dur = knownDuration() || 0;
    const seed = buildSeed(dur || p.currentSec || lastPos.current, dur);
    const next = nextSeed();
    if (seed) markFinished(profile as string, withChoice(seed), next && withChoice(next));
    lastSave.current = Date.now();
  };

  /** Guarda el avance: el actual, o exactamente `at`, el minuto que se le ha enseñado al usuario. */
  const saveNow = (at?: number) => {
    if (!canSave()) return;
    const p = playerRef.current as PlayerApi;
    const pos = at !== undefined ? at : p.currentSec || lastPos.current;
    if (isPastNext(pos)) {
      finish();
      return;
    }
    const seed = buildSeed(pos, knownDuration() || 0);
    const next = nextSeed();
    if (seed) saveProgress(profile as string, withChoice(seed), next && withChoice(next));
    lastSave.current = Date.now();
  };

  // ---------- control de reproducción ----------

  const destroyPlayer = () => {
    if (destroyedRef.current) return;
    destroyedRef.current = true;
    if (playerRef.current) playerRef.current.destroy();
  };

  const load = (startSec: number | undefined) => {
    const p = playerRef.current;
    if (!p) return;
    requested.current = {};
    p.load(sourceUrl(), { startSec, live });
  };

  const startPlayback = (startSec: number) => {
    const p = playerRef.current;
    if (!p) return;
    setPhase('loading');
    startedRef.current = false;
    // Si la conexión falla durante la carga, la reconexión arranca desde aquí y no desde el principio.
    lastPos.current = startSec;
    lastDur.current = 0;
    pastNext.current = false;
    requestMoments();
    setPosition(0);
    setDuration(null);
    load(startSec > 0 ? startSec : undefined);
  };

  const close = () => {
    router.back();
  };

  // ---------- salir ----------

  const closeExitDialog = () => {
    if (exitDialog.current !== null) closeDialog(exitDialog.current);
    exitDialog.current = null;
  };

  /** Atrás, Parar o "← Atrás". Un canal, o un vídeo que aún no ha empezado, sale sin preguntar. */
  const requestExit = () => {
    const p = playerRef.current;
    if (live || !p || !startedRef.current) {
      close();
      return;
    }
    if (exitDialog.current !== null) return;
    const ph = phaseRef.current;
    const wasPaused = ph === 'paused';
    const minute = Math.floor(ph === 'reconnecting' ? lastPos.current : p.currentSec || lastPos.current);
    p.pause();
    const resume = () => {
      exitDialog.current = null;
      if (!wasPaused && playerRef.current) playerRef.current.play();
      // El cuadro tenía la selección: con los controles ocultos vuelve al botón sobre el vídeo.
      window.setTimeout(() => {
        if (pressSkipRef.current && !controlsRef.current) spatial.requestFocus({ zoneId: 'player-skip', row: 0, col: 0 });
      }, 0);
    };
    const stop = () => {
      exitDialog.current = null;
      saveNow(minute);
      startedRef.current = false; // que el guardado al cerrar la pantalla no lo sustituya
      // Con el cuadro ya cerrado, para que el foco vuelva donde estaba en la pantalla anterior.
      window.setTimeout(close, 0);
    };
    exitDialog.current = showDialog({
      message: t('player.exitConfirm', { time: clock(minute) }),
      buttons: [
        { label: t('player.exit'), onPress: stop },
        { label: t('common.cancel'), onPress: resume },
      ],
      onDismiss: resume,
    });
  };

  const clearReconnect = () => {
    if (reconnectTimer.current !== null) {
      window.clearInterval(reconnectTimer.current);
      reconnectTimer.current = null;
    }
  };

  const fail = (type: ErrorType) => {
    clearReconnect();
    closeExitDialog();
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
      load(live ? undefined : lastPos.current);
    }, RECONNECT_TICK_MS);
  };

  /** El proveedor no admite la IPTV: puede tardar unos segundos, mientras se mira si la cuenta tiene otra. */
  const refuse = (reason: 'expired' | 'rejected', expiresAt?: number | null) => {
    closeExitDialog();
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
    closeExitDialog();
    finish();
    if (params.kind === 'episode' && nextSeed()) setPhase('countdown');
    else close();
  };

  /** "Ver siguiente capítulo": el actual queda visto y el otro empieza sin cuadro ni cuenta atrás. */
  const watchNext = () => {
    finish();
    playNextEpisode();
  };

  const skipIntro = () => {
    const p = playerRef.current;
    const intro = moments().intro;
    if (!p || !intro) return;
    // Se recuerda hasta salir del tramo: la TV puede caer un poco antes del punto pedido.
    introSkipped.current = true;
    p.seek(intro.endSec);
    momentsChanged((n) => n + 1);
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
    p.seek(Math.max(0, target));
  };

  const seekTo = (fraction: number) => {
    const p = playerRef.current;
    if (!p || live || !p.durationSec) return;
    p.seek(Math.max(0, Math.min(1, fraction)) * p.durationSec);
  };

  const refreshTracks = () => {
    const p = playerRef.current;
    if (p) setTrackLists({ audio: p.audioTracks(), text: p.textTracks() });
  };

  /** Pone la elección en el vídeo cargado. Las pistas pueden llegar de una en una: se mira en cada aviso. */
  const applyChoice = () => {
    const p = playerRef.current;
    const choice = choiceRef.current;
    const done = requested.current;
    if (!p || !choice || !done) return;

    const audio = p.audioTracks();
    const audioId = findTrack(audio, choice.audio);
    if (typeof audioId === 'string' && audioId !== done.audio) {
      done.audio = audioId;
      if (!audio.some((x) => x.id === audioId && x.selected)) p.selectAudio(audioId);
    }

    const text = p.textTracks();
    const textId = findTrack(text, choice.text);
    if (textId === undefined || textId === done.text) return;
    // "Desactivados" solo se pide si hay algo que se esté leyendo, que puede no haber llegado aún.
    if (textId === null && !text.some((x) => x.selected)) return;
    done.text = textId;
    if (!text.some((x) => x.id === textId && x.selected)) p.selectText(textId);
  };

  const onTracks = () => {
    refreshTracks();
    applyChoice();
  };

  /** Aceptar en la ventana: se aplica lo marcado y se recuerda. */
  const acceptTracks = (audio: ColumnMarks, text: ColumnMarks) => {
    const p = playerRef.current;
    if (!p) return;
    choiceRef.current = mergeChoice(choiceRef.current, audio, text);
    requested.current = null;
    if (audio.after !== null && audio.after !== audio.before) p.selectAudio(audio.after);
    if (text.after !== text.before) p.selectText(text.after);
    // Si el título aún no está en Seguir viendo, se guardará con el primer minuto.
    const main = getMain();
    if (!live && profile !== null && main && main.profiles.some((x) => x.id === profile)) {
      setTracks(profile, titleKey(), choiceRef.current);
    }
  };

  const closeTracks = () => {
    tracksOpenRef.current = false;
    setTracksOpen(false);
    // Con la ventana abierta no se ocultan: se vuelve a contar el tiempo.
    if (live) showBanner();
    else showControls();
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
    choiceRef.current = null; // en los canales la elección no se recuerda (FR-015)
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

    const offs = [
      p.on('playing', () => {
        startedRef.current = true;
        if (phaseRef.current === 'reconnecting') clearReconnect();
        if (phaseRef.current !== 'countdown' && phaseRef.current !== 'failed') setPhase('playing');
        setDuration(p.durationSec);
        lastDur.current = p.durationSec || lastDur.current;
        onTracks();
        // La reconexión lo ha conseguido con el cuadro de salir abierto: espera en pausa la respuesta.
        if (exitDialog.current !== null) p.pause();
      }),
      p.on('paused', () => {
        if (phaseRef.current === 'playing') setPhase('paused');
      }),
      p.on('time', () => {
        const pos = p.currentSec;
        setPosition(pos);
        setDuration(p.durationSec);
        lastDur.current = p.durationSec || lastDur.current;
        if (phaseRef.current === 'playing' || phaseRef.current === 'paused') lastPos.current = pos;
        if (live) return;
        const intro = moments().intro;
        if (introSkipped.current && (!intro || pos < intro.startSec || pos >= intro.endSec)) introSkipped.current = false;
        // Además de cada 10 s, se guarda al cruzar el momento del siguiente capítulo, en los dos sentidos.
        const past = startedRef.current && isPastNext(pos);
        const crossed = startedRef.current && past !== pastNext.current;
        if (crossed) pastNext.current = past;
        if (crossed || Date.now() - lastSave.current >= SAVE_EVERY_MS) saveNow();
      }),
      p.on('ended', onEnded),
      p.on('stalled', enterReconnecting),
      p.on('error', () => void onContentError()),
      p.on('tracks', onTracks),
    ];

    startPlayback(startSecRef.current);
    if (live) {
      loadBannerInfo(channelRef.current);
      showBanner();
    } else {
      showControls();
    }

    return () => {
      offs.forEach((off) => off());
      clearReconnect();
      if (controlsTimer.current !== null) window.clearTimeout(controlsTimer.current);
      if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
      if (phaseRef.current !== 'countdown') saveNow();
      closeExitDialog();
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
          requestExit();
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
          // Con el botón sobre el vídeo, OK lo pulsa sin pausar ni mostrar los controles.
          if (key === 'ok' && pressSkipRef.current) {
            pressSkipRef.current();
            return true;
          }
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

  // Con los controles visibles, el foco inicial está en ⏯.
  useEffect(() => {
    if (controlsVisible && !live) spatial.requestFocus({ zoneId: 'player-bottom', row: 0, col: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controlsVisible]);

  // Botón sobre el vídeo: solo con el vídeo empezado, en marcha o en pausa y sin la ventana de pistas.
  const skip =
    !live && startedRef.current && (phase === 'playing' || phase === 'paused') && !tracksOpen
      ? buttonAt(moments(), position, introSkipped.current)
      : null;
  const showSkip = skip !== null;
  const skipAction = skip === 'intro' ? skipIntro : watchNext;
  pressSkipRef.current = showSkip ? skipAction : null;

  // La selección: con los controles ocultos, en el botón; con ellos a la vista no se mueve al aparecer.
  const hadSkip = useRef(false);
  useEffect(() => {
    const had = hadSkip.current;
    hadSkip.current = showSkip;
    if (hasOpenDialog() || tracksOpenRef.current) return;
    if (showSkip && !controlsVisible) spatial.requestFocus({ zoneId: 'player-skip', row: 0, col: 0 });
    // El botón se ha ido estando seleccionado y los controles siguen: a ⏯.
    else if (had && !showSkip && controlsVisible && !spatial.currentZoneId()) spatial.requestFocus({ zoneId: 'player-bottom', row: 0, col: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showSkip, controlsVisible]);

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
      {!live && controlsVisible && !tracksOpen && phase !== 'countdown' ? <ControlsTop
          onTracks={openTracks}
          onExit={requestExit}
          title={
            // Con el estado `episode` (no con la referencia): al pasar al siguiente episodio, el texto cambia al momento.
            params.kind === 'episode'
              ? nowPlayingTitle({ kind: 'episode', seriesTitle: params.seriesTitle, episode })
              : nowPlayingTitle({ kind: 'movie', title: params.title })
          }
        /> : null}
      {showSkip ? (
        <div class="player-skip" onClick={(e) => e.stopPropagation()}>
          <Buttons id="player-skip" layout="row" autofocus={false} buttons={[{ label: t(skip === 'intro' ? 'player.skipIntro' : 'player.nextEpisode'), onPress: skipAction }]} />
        </div>
      ) : null}
      {!live && controlsVisible && !tracksOpen && phase !== 'countdown' ? (
        <ControlsBottom position={position} duration={duration || (episode && episode.durationSec) || null} paused={phase === 'paused'} onTogglePlay={togglePlay} onSeekBy={seekBy} onSeekTo={seekTo} />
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
          onAccept={acceptTracks}
          onClose={closeTracks}
        />
      ) : null}
      {phase === 'countdown' ? <NextEpisode onNext={playNextEpisode} onCancel={close} /> : null}
    </div>
  );
}
