import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../core/i18n';
import type { ColumnMarks } from '../../core/tracks';
import type { Track } from '../../platform/types';
import { defaultAction, pushKeyHandler } from '../nav/keys';
import { spatial } from '../nav/spatial';
import { useZone } from '../nav/useZone';

const LAYER = 'tracks-menu';
const AUDIO = 'tracks-audio';
const TEXT = 'tracks-text';
const ACCEPT = 'tracks-accept';

export interface TracksMenuProps {
  audio: Track[];
  text: Track[];
  /** Las dos marcas a la vez, con lo que sonaba y se leía al pulsar Aceptar. La ventana se cierra después. */
  onAccept: (audio: ColumnMarks, text: ColumnMarks) => void;
  /** Atrás cierra la ventana sin aplicar nada y sin parar el vídeo. */
  onClose: () => void;
}

interface Option {
  id: string | null;
  label: string;
}

const selectedId = (list: Track[]): string | null => {
  const found = list.filter((x) => x.selected)[0];
  return found ? found.id : null;
};

/**
 * Ventana "Audio y subtítulos" (spec 005, contracts/reproductor.md §3): marcar no cambia el vídeo;
 * se aplica al pulsar Aceptar, que es la tercera columna.
 */
export function TracksMenu(p: TracksMenuProps) {
  const audioRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const acceptRef = useRef<HTMLDivElement>(null);

  // Lo que ha marcado el usuario; sin marcar, se sigue a la pista activa aunque las pistas lleguen tarde.
  const [userAudio, setUserAudio] = useState<string | undefined>(undefined);
  const [userText, setUserText] = useState<string | null | undefined>(undefined);
  const markedAudio = userAudio !== undefined ? userAudio : selectedId(p.audio);
  const markedText = userText !== undefined ? userText : selectedId(p.text);

  const audioOptions: Option[] = p.audio.map((x) => ({ id: x.id, label: x.label }));
  const textOptions: Option[] = p.text.length ? [{ id: null, label: t('player.subsOff') } as Option].concat(p.text.map((x) => ({ id: x.id, label: x.label }))) : [];

  const rowOf = (options: Option[], id: string | null): number => Math.max(0, options.map((o) => o.id).indexOf(id));

  /** Las columnas con algo que elegir, de izquierda a derecha, y la fila a la que se llega en cada una. */
  const columns = (): Array<{ zone: string; row: number }> =>
    [
      audioOptions.length ? { zone: AUDIO, row: rowOf(audioOptions, markedAudio) } : null,
      textOptions.length ? { zone: TEXT, row: rowOf(textOptions, markedText) } : null,
      { zone: ACCEPT, row: 0 },
    ].filter((c): c is { zone: string; row: number } => c !== null);
  const columnsRef = useRef(columns);
  columnsRef.current = columns;

  // La capa atrapa el foco; se abre antes de registrar las zonas (orden de declaración).
  useLayoutEffect(() => {
    const popLayer = spatial.pushLayer(LAYER);
    const off = pushKeyHandler((key) => {
      if (key === 'back' || key === 'stop') {
        p.onClose();
        return true;
      }
      if (key === 'left' || key === 'right') {
        // Entre columnas se llega a la opción marcada, no a la última fila visitada.
        const list = columnsRef.current();
        const next = list[list.map((c) => c.zone).indexOf(spatial.currentZoneId() || '') + (key === 'right' ? 1 : -1)];
        if (next) spatial.focusZone(next.zone, next.row, 0);
        return true;
      }
      if (key === 'up' || key === 'down' || key === 'ok') defaultAction(key);
      return true;
    });
    return () => {
      off();
      popLayer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const accept = () => {
    p.onAccept(
      { tracks: p.audio, before: selectedId(p.audio), after: markedAudio },
      { tracks: p.text, before: selectedId(p.text), after: markedText },
    );
    p.onClose();
  };

  const audioZone = useZone({
    id: AUDIO, layer: LAYER, stack: 'horizontal', el: audioRef,
    rows: audioOptions.length, cols: () => 1,
    onSelect: (r) => audioOptions[r] && setUserAudio(audioOptions[r].id as string),
  });
  const textZone = useZone({
    id: TEXT, layer: LAYER, stack: 'horizontal', el: textRef,
    rows: textOptions.length, cols: () => 1,
    onSelect: (r) => textOptions[r] && setUserText(textOptions[r].id),
  });
  const acceptZone = useZone({
    id: ACCEPT, layer: LAYER, stack: 'horizontal', el: acceptRef,
    rows: 1, cols: () => 1,
    onSelect: accept,
  });

  // Foco inicial en el audio marcado; sin audios, en los subtítulos; sin nada que elegir, en Aceptar.
  useLayoutEffect(() => {
    const first = columns()[0];
    spatial.requestFocus({ zoneId: first.zone, row: first.row, col: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const column = (title: string, options: Option[], marked: string | null, zone: ReturnType<typeof useZone>) =>
    options.map((o, i) => (
      <div
        key={title + String(o.id)}
        class={'track' + (zone.focus && zone.focus.row === i ? ' is-focused' : '')}
        onMouseEnter={() => zone.hover(i, 0)}
        onClick={() => zone.select(i, 0)}
      >
        <span class="track-mark">{o.id === marked ? '●' : '○'}</span> {o.label}
      </div>
    ));

  return (
    <div class="overlay overlay-tracks">
      <div class="tracks-menu">
        <div class="tracks-column" ref={audioRef}>
          <h3>{t('player.audio')}</h3>
          {column('audio', audioOptions, markedAudio, audioZone)}
        </div>
        <div class="tracks-column" ref={textRef}>
          <h3>{t('player.subtitles')}</h3>
          {textOptions.length === 0 ? <div class="track-empty">{t('player.noSubs')}</div> : null}
          {column('text', textOptions, markedText, textZone)}
        </div>
        <div class="tracks-accept" ref={acceptRef}>
          <button
            class={'btn' + (acceptZone.focus ? ' is-focused' : '')}
            onMouseEnter={() => acceptZone.hover(0, 0)}
            onClick={() => acceptZone.select(0, 0)}
          >
            {t('common.accept')}
          </button>
        </div>
      </div>
    </div>
  );
}
