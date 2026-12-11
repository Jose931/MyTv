import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../core/i18n';
import { getPlatform } from '../../platform';
import type { UpdateResult } from '../../platform/types';
import { Buttons } from '../components/Buttons';
import { ProgressBar } from '../components/ProgressBar';
import { pushKeyHandler } from '../nav/keys';

/**
 * Pantalla "Actualizando a la versión X…" (spec 002, contracts/update-bridge.md §5).
 * Descarga con progreso y botón "Omitir". Cuando la descarga termina bien, el proceso principal
 * instala en silencio y reabre la app, así que esta pantalla solo avisa de que se está instalando.
 */
export function Updating({ version, onFinished }: { version: string; onFinished: (r: UpdateResult) => void }) {
  const platform = getPlatform();
  const [percent, setPercent] = useState(0);
  const [installing, setInstalling] = useState(false);
  // Refs: los manejadores de tecla y de la descarga se crean una sola vez y deben ver el valor actual.
  const installingRef = useRef(false);
  const finishedRef = useRef(false);

  const finish = (r: UpdateResult) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinished(r);
  };

  /** "Omitir": cancela la descarga; download() resolverá 'cancelled'. Ya no se puede al instalar. */
  const skip = () => {
    if (installingRef.current || finishedRef.current) return;
    if (platform.updates) platform.updates.cancel();
  };

  useEffect(() => {
    const updates = platform.updates;
    if (!updates) {
      finish('cancelled'); // sin puente no hay nada que descargar: se sigue en silencio
      return;
    }
    let alive = true;
    // Si el proceso principal no consigue lanzar el instalador (update:failed), se sigue con el arranque
    // normal y el aviso. Ocurre después de 'installing', así que se permite un segundo final (FR-017).
    const offFailed = updates.onInstallFailed(() => {
      if (!alive) return;
      installingRef.current = false;
      finishedRef.current = false;
      finish('failed');
    });
    updates
      .download((p) => {
        if (alive) setPercent(Math.max(0, Math.min(100, Math.round(p))));
      })
      .then((result) => {
        if (!alive) return;
        if (result === 'installing') {
          installingRef.current = true;
          setPercent(100);
          setInstalling(true);
        }
        finish(result);
      })
      .catch(() => {
        // El contrato dice que download() nunca falla; por si acaso, se trata como fallo.
        if (alive) finish('failed');
      });
    // Atrás/Esc equivale a "Omitir", para que la tecla de volver no quede sin efecto.
    const offKeys = pushKeyHandler((key) => {
      if (key !== 'back') return false;
      skip();
      return true;
    });
    return () => {
      alive = false;
      offFailed();
      offKeys();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div class="screen screen-updating">
      <div class="updating">
        <h1 class="updating-title">{t('update.title', { version })}</h1>
        <div class="updating-progress">
          <ProgressBar value={percent / 100} label={t('update.title', { version })} />
        </div>
        <p class="updating-percent">{percent} %</p>
        {installing ? (
          <p class="updating-status">{t('update.installing')}</p>
        ) : (
          <Buttons
            id="updating-actions"
            layout="row"
            autofocus
            buttons={[{ label: t('update.skip'), onPress: skip }]}
          />
        )}
      </div>
    </div>
  );
}
