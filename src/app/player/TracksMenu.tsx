import { useLayoutEffect, useRef } from 'preact/hooks';
import { t } from '../../core/i18n';
import type { Track } from '../../platform/types';
import { defaultAction, pushKeyHandler } from '../nav/keys';
import { spatial } from '../nav/spatial';
import { useZone } from '../nav/useZone';

const LAYER = 'tracks-menu';

export interface TracksMenuProps {
  audio: Track[];
  text: Track[];
  onSelectAudio: (id: string) => void;
  onSelectText: (id: string | null) => void;
  /** Atrás cierra el menú sin parar el vídeo. */
  onClose: () => void;
}

/** Menú "Audio y subtítulos": dos columnas con la pista activa marcada (SC-006: ≤ 4 pulsaciones). */
export function TracksMenu(p: TracksMenuProps) {
  const audioRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);

  // La capa atrapa el foco; se abre antes de registrar las zonas (orden de declaración).
  useLayoutEffect(() => {
    const popLayer = spatial.pushLayer(LAYER);
    const off = pushKeyHandler((key) => {
      if (key === 'back' || key === 'stop') {
        p.onClose();
        return true;
      }
      if (key === 'up' || key === 'down' || key === 'left' || key === 'right' || key === 'ok') defaultAction(key);
      return true;
    });
    return () => {
      off();
      popLayer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const textOptions: Array<{ id: string | null; label: string; selected: boolean }> = [];
  if (p.text.length > 0) {
    textOptions.push({ id: null, label: t('player.subsOff'), selected: !p.text.some((x) => x.selected) });
    p.text.forEach((x) => textOptions.push({ id: x.id, label: x.label, selected: x.selected }));
  }

  const audioZone = useZone({
    id: 'tracks-audio', layer: LAYER, stack: 'horizontal', el: audioRef,
    rows: p.audio.length, cols: () => 1,
    onSelect: (r) => p.audio[r] && p.onSelectAudio(p.audio[r].id),
  });
  const textZone = useZone({
    id: 'tracks-text', layer: LAYER, stack: 'horizontal', el: textRef,
    rows: textOptions.length, cols: () => 1,
    onSelect: (r) => textOptions[r] && p.onSelectText(textOptions[r].id),
  });

  // Foco inicial en la pista de audio activa (o en los subtítulos si no hay audio que elegir).
  useLayoutEffect(() => {
    const ai = p.audio.findIndex((x) => x.selected);
    if (p.audio.length > 0) spatial.requestFocus({ zoneId: 'tracks-audio', row: Math.max(0, ai), col: 0 });
    else if (textOptions.length > 0) spatial.requestFocus({ zoneId: 'tracks-text', row: Math.max(0, textOptions.findIndex((x) => x.selected)), col: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div class="overlay overlay-tracks">
      <div class="tracks-menu">
        <div class="tracks-column" ref={audioRef}>
          <h3>{t('player.audio')}</h3>
          {p.audio.map((x, i) => (
            <div
              key={x.id}
              class={'track' + (audioZone.focus && audioZone.focus.row === i ? ' is-focused' : '')}
              onMouseEnter={() => audioZone.hover(i, 0)}
              onClick={() => audioZone.select(i, 0)}
            >
              <span class="track-mark">{x.selected ? '●' : '○'}</span> {x.label}
            </div>
          ))}
        </div>
        <div class="tracks-column" ref={textRef}>
          <h3>{t('player.subtitles')}</h3>
          {textOptions.length === 0 ? <div class="track-empty">{t('player.noSubs')}</div> : null}
          {textOptions.map((x, i) => (
            <div
              key={String(x.id)}
              class={'track' + (textZone.focus && textZone.focus.row === i ? ' is-focused' : '')}
              onMouseEnter={() => textZone.hover(i, 0)}
              onClick={() => textZone.select(i, 0)}
            >
              <span class="track-mark">{x.selected ? '●' : '○'}</span> {x.label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
