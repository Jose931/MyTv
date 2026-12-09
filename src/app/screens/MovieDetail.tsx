import { useEffect, useState } from 'preact/hooks';
import { getCategoryName, getItem } from '../../core/catalog';
import { t } from '../../core/i18n';
import { has as inMyList, toggle } from '../../core/mylist';
import { getProgress, MIN_POSITION_SEC } from '../../core/progress';
import { getSession } from '../../core/session';
import type { MovieDetail as MovieDetailData } from '../../core/types';
import { getMovieDetail } from '../../core/xtream';
import { getPlatform } from '../../platform';
import { Buttons } from '../components/Buttons';
import type { ButtonSpec } from '../components/Buttons';
import { handleIfAccountError } from '../nav/account';
import { router } from '../nav/router';

export function MovieDetail({ id }: { id: string }) {
  const item = getItem('movie', id);
  const session = getSession();
  const [detail, setDetail] = useState<MovieDetailData | null>(null);
  const [listed, setListed] = useState(session ? inMyList(session.accountId, 'movie', id) : false);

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

  const progress = getProgress(session.accountId, 'movie:' + id);
  const resume = progress && progress.positionSec >= MIN_POSITION_SEC ? progress.positionSec : 0;
  const play = (startSec: number) =>
    router.push('Player', { kind: 'movie', id, title: item.name, image: item.image, ext: item.ext || 'mp4', startSec });

  const buttons: ButtonSpec[] = [];
  if (resume > 0) buttons.push({ label: t('detail.continue'), onPress: () => play(resume) });
  buttons.push({ label: t('detail.play'), onPress: () => play(0) });
  buttons.push({
    label: listed ? t('detail.removeFromList') : t('detail.addToList'),
    onPress: () => setListed(toggle(session.accountId, 'movie', id)),
  });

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
        <Buttons id="detail-actions" layout="row" autofocus buttons={buttons} />
      </div>
    </div>
  );
}
