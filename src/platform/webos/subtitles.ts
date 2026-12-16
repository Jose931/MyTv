// Subtítulos incrustados en la TV. El <video> no los anuncia en textTracks (la TV los pinta por su cuenta)
// y al cambiar de audio deja de pintarlos. La lista y el control están en el servicio multimedia de webOS,
// sin documentar por LG (spec 005, research D-18).

declare const PalmServiceBridge: (new () => {
  onservicecallback: (msg: string) => void;
  call: (uri: string, payload: string) => void;
  cancel: () => void;
}) | undefined;

const SERVICE = 'luna://com.webos.media/';
// La lista solo llega mientras carga: hay que apuntarse en cuanto el vídeo tiene identificador. En el primer
// vídeo la TV da antes uno provisional, "<invalid mediaId>", durante varios segundos.
const POLL_MS = 10;
const POLL_TRIES = 6000;
const SELECT_DELAY_MS = 500; // tras activarlos, antes de elegir la pista
const RESTORE_DELAY_MS = 1000; // tras cambiar de audio

export interface TvSubtitle {
  index: number;
  lang: string | null;
}

export function createTvSubtitles(video: HTMLVideoElement, onList: () => void) {
  let mediaId = '';
  let list: TvSubtitle[] = [];
  let selected: number | null = null;
  let started = false;
  let pending = false; // hay algo que mandar a la TV cuando el vídeo empiece
  let poll: number | null = null;
  let sendTimer: number | null = null;
  let selectTimer: number | null = null;
  let subscription: InstanceType<NonNullable<typeof PalmServiceBridge>> | null = null;
  let command: unknown = null; // se guarda para que no lo recoja la memoria antes de contestar

  const available = () => typeof PalmServiceBridge !== 'undefined' && !!PalmServiceBridge;
  const currentId = (): string => String((video as unknown as { mediaId?: string }).mediaId || '');

  function call(method: string, params: Record<string, unknown>) {
    const bridge = new (PalmServiceBridge as NonNullable<typeof PalmServiceBridge>)();
    command = bridge;
    bridge.call(SERVICE + method, JSON.stringify({ ...params, mediaId }));
  }

  function send() {
    if (selectTimer !== null) window.clearTimeout(selectTimer);
    selectTimer = null;
    if (selected === null) {
      call('setSubtitleEnable', { enable: false });
      return;
    }
    const index = selected;
    call('setSubtitleEnable', { enable: true });
    selectTimer = window.setTimeout(() => call('selectTrack', { type: 'text', index }), SELECT_DELAY_MS);
  }

  /** Manda la elección a la TV, ahora o cuando el vídeo empiece. */
  function schedule(delay: number) {
    if (!list.length) return;
    if (!started) {
      pending = true;
      return;
    }
    if (sendTimer !== null) window.clearTimeout(sendTimer);
    sendTimer = window.setTimeout(send, delay);
  }

  function unsubscribe() {
    if (subscription) subscription.cancel();
    subscription = null;
  }

  function endSubscription() {
    if (poll !== null) window.clearInterval(poll);
    poll = null;
    unsubscribe();
  }

  function stop() {
    endSubscription();
    if (sendTimer !== null) window.clearTimeout(sendTimer);
    if (selectTimer !== null) window.clearTimeout(selectTimer);
    sendTimer = null;
    selectTimer = null;
    command = null;
  }

  function subscribe() {
    const bridge = new (PalmServiceBridge as NonNullable<typeof PalmServiceBridge>)();
    subscription = bridge;
    bridge.onservicecallback = (msg) => {
      let info: any;
      try {
        info = JSON.parse(msg).sourceInfo;
      } catch (e) {
        return;
      }
      if (!info) return;
      const program = (info.programInfo || [])[0] || {};
      list = (program.subtitleTrackInfo || []).map((x: any, i: number) => ({
        index: typeof x.trackNum === 'number' ? x.trackNum : i,
        lang: x.language ? String(x.language) : null,
      }));
      // Sin tocar nada, la TV pinta los primeros.
      selected = list.length ? list[0].index : null;
      endSubscription();
      if (list.length) onList();
    };
    bridge.call(SERVICE + 'subscribe', JSON.stringify({ mediaId, subscribe: true }));
  }

  return {
    /** Antes de cambiar el vídeo: olvida lo anterior y espera al identificador del nuevo. */
    load() {
      stop();
      list = [];
      selected = null;
      started = false;
      pending = false;
      mediaId = '';
      if (!available()) return;
      const previous = currentId();
      let tries = 0;
      // Se sigue mirando hasta que llegue la lista, por si el identificador aún cambia.
      poll = window.setInterval(() => {
        const id = currentId();
        if (id && id.charAt(0) !== '<' && id !== previous && id !== mediaId) {
          unsubscribe();
          mediaId = id;
          subscribe();
        }
        if (++tries >= POLL_TRIES) endSubscription();
      }, POLL_MS);
    },
    list: () => list,
    selected: () => selected,
    select(index: number | null) {
      selected = index;
      schedule(0);
    },
    /** Cambiar de audio los quita: se vuelven a mandar. */
    restore() {
      schedule(RESTORE_DELAY_MS);
    },
    started() {
      if (started) return;
      started = true;
      if (pending) schedule(RESTORE_DELAY_MS);
      pending = false;
    },
    stop,
  };
}
