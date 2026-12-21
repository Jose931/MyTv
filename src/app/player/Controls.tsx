import { t } from '../../core/i18n';
import { clock } from '../../core/text';
import { Buttons } from '../components/Buttons';

export interface ControlsTopProps {
  onTracks: () => void;
  /** "← Atrás": salir del vídeo, con la misma confirmación que la tecla. */
  onExit: () => void;
  /** Qué se está viendo (spec 007): una línea debajo de los botones. Vacío: no se pinta nada. */
  title?: string;
}

export interface ControlsBottomProps {
  position: number;
  duration: number | null;
  paused: boolean;
  onTogglePlay: () => void;
  onSeekBy: (delta: number) => void;
  /** Clic en la barra: ir a ese punto (0–1). */
  onSeekTo: (fraction: number) => void;
}

// Controles de película/episodio en dos bloques: entre ellos va el botón de saltar, y de su orden en la página
// sale el de las flechas (spec 005, research D-14).

/** ← Atrás y Audio y subtítulos. */
export function ControlsTop(p: ControlsTopProps) {
  return (
    <div class="controls-top">
      <Buttons
        id="player-top"
        layout="row"
        autofocus={false}
        buttons={[
          { label: '← ' + t('common.back'), onPress: p.onExit },
          { label: t('player.audioSubs'), onPress: p.onTracks },
        ]}
      />
      {p.title ? <div class="controls-title">{p.title}</div> : null}
    </div>
  );
}

/** Barra de progreso y ⏪ ⏯ ⏩. */
export function ControlsBottom(p: ControlsBottomProps) {
  const frac = p.duration ? Math.min(1, p.position / p.duration) : 0;
  return (
    <div class="controls-bottom">
      <div class="controls-progress">
        <div
          class="controls-bar"
          title={t('player.progress')}
          onClick={(e) => {
            const el = e.currentTarget as HTMLElement;
            const r = el.getBoundingClientRect();
            if (r.width > 0) p.onSeekTo((e.clientX - r.left) / r.width);
            e.stopPropagation();
          }}
        >
          <div class="controls-bar-fill" style={{ width: frac * 100 + '%' }} />
        </div>
        <span class="controls-time">
          {clock(p.position)} / {p.duration ? clock(p.duration) : '--:--'}
        </span>
      </div>
      <Buttons
        id="player-bottom"
        layout="row"
        autofocus
        buttons={[
          { label: '⏪ 10 s', onPress: () => p.onSeekBy(-10) },
          { label: p.paused ? '▶' : '⏸', onPress: p.onTogglePlay },
          { label: '10 s ⏩', onPress: () => p.onSeekBy(10) },
        ]}
      />
    </div>
  );
}
