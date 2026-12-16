import { useEffect, useRef, useState } from 'preact/hooks';
import { getCurrentProfile } from '../../core/account-store';
import { getCategoryName, getItem } from '../../core/catalog';
import { t } from '../../core/i18n';
import { has as inMyList, toggle } from '../../core/mylist';
import { getProgress, getTitleProgress, MIN_POSITION_SEC } from '../../core/progress';
import { getSession } from '../../core/session';
import type { MovieDetail as MovieDetailData } from '../../core/types';
import { getMovieDetail } from '../../core/xtream';
import { getPlatform } from '../../platform';
import { Buttons } from '../components/Buttons';
import type { ButtonSpec } from '../components/Buttons';
import { closeDialog } from '../components/Dialog';
import { handleIfAccountError } from '../nav/account';
import { askResume, askStopWatching } from '../nav/open';
import { router } from '../nav/router';
import { spatial } from '../nav/spatial';

export function MovieDetail({ id }: { id: string }) {
  const item = getItem('movie', id);
  const session = getSession();
  const [detail, setDetail] = useState<MovieDetailData | null>(null);
  const profile = getCurrentProfile();
  // Se mira en cada repintado: puede cambiar desde otro dispositivo.
  const listed = profile !== null && inMyList(profile, 'movie', id);
  const [, repaint] = useState(0);
  const dialogRef = useRef<number | null>(null);
  // Si la pantalla cambia con el cuadro abierto, se lo lleva consigo.
  useEffect(
    () => () => {
      if (dialogRef.current !== null) closeDialog(dialogRef.current);
    },
    [],
  );
  const toggleListed = () => {
    if (profile !== null) toggle(profile, 'movie', id);
    repaint((n) => n + 1);
  };

  // Tras "Dejar de ver" y ya repintado, el foco pasa a "Reproducir", que queda el primero.
  const [stopped, setStopped] = useState(false);
  useEffect(() => {
    if (stopped) spatial.focusZone('detail-actions', 0, 0);
  }, [stopped]);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    getMovieDetail(getPlatform(), session, id)
      .then((d) => {
        if (!cancelled) setDetail(d);
      })
      .catch((e) => {
        // Un fallo de la ficha es silencioso (FR-033), salvo que la cuenta haya sido rechazada.
        if (!cancelled) handleIfAccountError(e);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!item || !session) return <div class="screen" />;

  const progress = profile !== null ? getProgress(profile, 'movie:' + id) : null;
  const resume = progress && progress.positionSec >= MIN_POSITION_SEC ? progress.positionSec : 0;
  const play = (startSec: number) =>
    router.push('Player', { kind: 'movie', id, title: item.name, ext: item.ext || 'mp4', startSec });

  // El minuto se mira al pulsar: puede haber cambiado desde otro dispositivo.
  const playAsking = () => {
    const now = profile !== null ? getProgress(profile, 'movie:' + id) : null;
    dialogRef.current = askResume(now ? now.positionSec : 0, play);
  };

  const buttons: ButtonSpec[] = [];
  if (resume > 0) buttons.push({ label: t('detail.continue'), onPress: () => play(resume) });
  buttons.push({ label: t('detail.play'), onPress: playAsking });
  buttons.push({
    label: listed ? t('detail.removeFromList') : t('detail.addToList'),
    onPress: toggleListed,
  });
  if (profile !== null && getTitleProgress(profile, 'movie:' + id)) {
    buttons.push({
      label: t('detail.stopWatching'),
      onPress: () => {
        setStopped(false);
        dialogRef.current = askStopWatching(profile, 'movie:' + id, item.name, () => setStopped(true));
      },
    });
  }

  const cover = (detail && detail.cover) || item.image;
  const rating = detail && detail.rating !== undefined ? detail.rating : item.rating;

  return (
    <div class="screen screen-detail">
      <div class="detail-cover">{cover ? <img src={cover} alt="" /> : <div class="card-placeholder" />}</div>
      <div class="detail-body">
        <h1 class="detail-title">{item.name}</h1>
        <div class="detail-meta">
          <span>{t('kind.movie')}</span>
          <span> · {getCategoryName('movie', item.categoryId)}</span>
          {detail && detail.year ? <span> · {detail.year}</span> : null}
          {rating !== null && rating !== undefined && rating > 0 ? <span> · ★ {rating}</span> : null}
          {detail && detail.durationSec ? <span> · {t('detail.minutes', { n: Math.round(detail.durationSec / 60) })}</span> : null}
        </div>
        {detail && detail.plot ? <p class="detail-plot">{detail.plot}</p> : null}
        <Buttons id="detail-actions" layout="row" autofocus keepFocus buttons={buttons} />
      </div>
    </div>
  );
}
