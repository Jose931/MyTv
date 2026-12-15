import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { getCurrentProfile } from '../../core/account-store';
import { getCategoryName, getItem } from '../../core/catalog';
import { t } from '../../core/i18n';
import { has as inMyList, toggle } from '../../core/mylist';
import { listProgress } from '../../core/progress';
import { getSession } from '../../core/session';
import type { Episode, SeriesDetail as SeriesDetailData } from '../../core/types';
import { getSeriesDetail } from '../../core/xtream';
import { getPlatform } from '../../platform';
import { Buttons } from '../components/Buttons';
import { handleIfAccountError } from '../nav/account';
import { router } from '../nav/router';
import { ensureVisible } from '../nav/scroll';
import { spatial } from '../nav/spatial';
import { useZone } from '../nav/useZone';

function minutes(sec: number | null): string {
  return sec ? t('detail.minutes', { n: Math.max(1, Math.round(sec / 60)) }) : '';
}

export function SeriesDetail({ id }: { id: string }) {
  const item = getItem('series', id);
  const session = getSession();
  const [detail, setDetail] = useState<SeriesDetailData | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [seasonIdx, setSeasonIdx] = useState(0);
  const profile = getCurrentProfile();
  // Se mira en cada repintado: puede cambiar desde otro dispositivo.
  const listed = profile !== null && inMyList(profile, 'series', id);
  const [, repaint] = useState(0);
  const toggleListed = () => {
    if (profile !== null) toggle(profile, 'series', id);
    repaint((n) => n + 1);
  };
  const listRef = useRef<HTMLDivElement>(null);

  const pending = profile !== null ? listProgress(profile).filter((p) => p.seriesId === id)[0] : undefined;

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    getSeriesDetail(getPlatform(), session, id)
      .then((d) => {
        if (cancelled) return;
        setDetail(d);
        setLoaded(true);
        if (pending) {
          const idx = d.seasons.findIndex((s) => s.episodes.some((e) => e.id === pending.itemId));
          if (idx >= 0) setSeasonIdx(idx);
        }
      })
      .catch((e) => {
        if (cancelled) return;
        setLoaded(true);
        handleIfAccountError(e);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const season = detail && detail.seasons[seasonIdx] ? detail.seasons[seasonIdx] : null;
  const episodes: Episode[] = season ? season.episodes : [];

  const playEpisode = (ep: Episode) => {
    if (!item || !detail) return;
    const startSec = pending && pending.itemId === ep.id ? pending.positionSec : 0;
    router.push('Player', { kind: 'episode', episode: ep, detail, seriesTitle: item.name, startSec });
  };

  const zone = useZone({
    id: 'episodes',
    el: listRef,
    rows: episodes.length,
    cols: () => 1,
    onSelect: (r) => episodes[r] && playEpisode(episodes[r]),
  });

  useLayoutEffect(() => {
    if (zone.focus && listRef.current) ensureVisible(listRef.current, listRef.current.children[zone.focus.row] as HTMLElement);
  });

  // Foco inicial en el episodio pendiente (si lo hay en la temporada mostrada).
  useEffect(() => {
    if (!pending || episodes.length === 0) return;
    const row = episodes.findIndex((e) => e.id === pending.itemId);
    if (row >= 0) spatial.requestFocus({ zoneId: 'episodes', row, col: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, seasonIdx]);

  if (!item || !session) return <div class="screen" />;

  const cover = (detail && detail.cover) || item.image;
  const rating = detail && detail.rating !== undefined ? detail.rating : item.rating;

  return (
    <div class="screen screen-detail screen-series">
      <div class="detail-cover">{cover ? <img src={cover} alt="" /> : <div class="card-placeholder" />}</div>
      <div class="detail-body">
        <h1 class="detail-title">{item.name}</h1>
        <div class="detail-meta">
          <span>{t('kind.series')}</span>
          <span> · {getCategoryName('series', item.categoryId)}</span>
          {detail && detail.year ? <span> · {detail.year}</span> : null}
          {rating !== null && rating !== undefined && rating > 0 ? <span> · ★ {rating}</span> : null}
        </div>
        {detail && detail.plot ? <p class="detail-plot">{detail.plot}</p> : null}
        <Buttons
          id="detail-actions"
          layout="row"
          autofocus={!pending}
          buttons={[{ label: listed ? t('detail.removeFromList') : t('detail.addToList'), onPress: toggleListed }]}
        />
        {detail && detail.seasons.length > 0 ? (
          <Buttons
            id="seasons"
            layout="row"
            buttons={detail.seasons.map((s, i) => ({ label: t('detail.season', { n: s.number }), active: i === seasonIdx, onPress: () => setSeasonIdx(i) }))}
          />
        ) : null}
        {loaded && episodes.length === 0 ? <p class="empty-text">{t('detail.noEpisodes')}</p> : null}
        {!loaded ? <p class="empty-text">{t('common.loading')}</p> : null}
        <div class="episode-list" ref={listRef}>
          {episodes.map((ep, i) => (
            <div
              key={ep.id}
              class={'episode' + (zone.focus && zone.focus.row === i ? ' is-focused' : '')}
              onMouseEnter={() => zone.hover(i, 0)}
              onClick={() => zone.select(i, 0)}
            >
              <span class="episode-number">{ep.number}</span>
              <span class="episode-title">{ep.title}</span>
              {pending && pending.itemId === ep.id ? <span class="episode-tag">{t('detail.pending')}</span> : null}
              <span class="episode-duration">{minutes(ep.durationSec)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
