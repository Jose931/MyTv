import { t } from '../../core/i18n';
import { Buttons } from '../components/Buttons';
import { router } from '../nav/router';

function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const two = (n: number) => (n < 10 ? '0' + n : String(n));
  return (h > 0 ? two(h) + ':' : '') + two(m) + ':' + two(r);
}

export interface ControlsProps {
  position: number;
  duration: number | null;
  paused: boolean;
  onTogglePlay: () => void;
  onSeekBy: (delta: number) => void;
  /** Clic en la barra: ir a ese punto (0–1). */
  onSeekTo: (fraction: number) => void;
  onTracks: () => void;
}

/** Controles de película/episodio: ← Atrás, Audio y subtítulos, barra de progreso y ⏪ ⏯ ⏩. */
export function Controls(p: ControlsProps) {
  const frac = p.duration ? Math.min(1, p.position / p.duration) : 0;
  return (
    <div class="controls">
      <div class="controls-top">
        <Buttons
          id="player-top"
          layout="row"
          autofocus={false}
          buttons={[
            { label: '← ' + t('common.back'), onPress: () => router.back() },
            { label: t('player.audioSubs'), onPress: p.onTracks },
          ]}
        />
      </div>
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
    </div>
  );
}
