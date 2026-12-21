import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { clearErrors, listErrors } from '../../core/errorlog';
import { formatDate, formatTime, t } from '../../core/i18n';
import { Buttons } from '../components/Buttons';
import { confirm } from '../components/Dialog';
import { ensureVisible } from '../nav/scroll';
import { useZone } from '../nav/useZone';

export function ErrorLog() {
  const [entries, setEntries] = useState(listErrors());
  const listRef = useRef<HTMLDivElement>(null);
  const zone = useZone({
    id: 'errorlog-list',
    el: listRef,
    rows: entries.length,
    cols: () => 1,
    onSelect: () => {},
  });

  // Solo cuando el foco cambia y no por un clic: lo desplazado con la rueda no vuelve al foco al repintar (spec 008, D-13).
  useLayoutEffect(() => {
    if (zone.focus && !zone.focus.byMouse && listRef.current) {
      ensureVisible(listRef.current, listRef.current.children[zone.focus.row] as HTMLElement);
    }
  }, [zone.focus]);

  return (
    <div class="screen screen-errorlog">
      <h1 class="screen-title">{t('errorlog.title')}</h1>
      <Buttons
        id="errorlog-actions"
        layout="row"
        autofocus
        buttons={[
          {
            label: t('errorlog.clear'),
            onPress: () =>
              confirm(t('errorlog.clearConfirm'), t('errorlog.clear'), () => {
                clearErrors();
                setEntries([]);
              }),
            disabled: entries.length === 0,
          },
        ]}
      />
      {entries.length === 0 ? (
        <p class="empty-text">{t('errorlog.empty')}</p>
      ) : (
        <div class="errorlog-list" ref={listRef}>
          {entries.map((e, i) => (
            <div key={e.at + ':' + i} class={'errorlog-entry' + (zone.focus && zone.focus.row === i ? ' is-focused' : '')} onMouseEnter={() => zone.hover(i, 0)}>
              <div class="errorlog-head">
                <span class="errorlog-date">{formatDate(e.at)} {formatTime(e.at)}</span>
                <span class="errorlog-type">{t('errtype.' + e.type)}</span>
              </div>
              <div class="errorlog-message">{e.message}</div>
              <div class="errorlog-extra">
                {e.username ? t('errorlog.user') + ': ' + e.username : ''}
                {e.username && e.content ? ' · ' : ''}
                {e.content ? t('errorlog.content') + ': ' + e.content : ''}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
