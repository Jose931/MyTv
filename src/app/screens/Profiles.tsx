import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { getCurrentProfile, getMain, setCurrentProfile } from '../../core/account-store';
import { MAX_PROFILES } from '../../core/account-types';
import type { Profile } from '../../core/account-types';
import { t } from '../../core/i18n';
import { onSynced, syncWithin } from '../../core/sync';
import { Avatar } from '../components/Avatar';
import { Buttons } from '../components/Buttons';
import { pushKeyHandler } from '../nav/keys';
import { router } from '../nav/router';
import { spatial } from '../nav/spatial';
import { goNext } from '../nav/start';
import { useZone } from '../nav/useZone';

const ZONE = 'profiles';

/** "¿Quién está viendo?" (contracts/pantallas.md §4). Encima de otra pantalla = abierta desde Ajustes. */
export function Profiles(props: { editing?: boolean }) {
  const [entry] = useState(() => router.current());
  const [fromSettings] = useState(() => router.depth() > 1);
  const [editing, setEditingState] = useState(!!props.editing);
  const [busy, setBusy] = useState(false);
  const [, force] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const main = getMain();
  const profiles = main ? main.profiles : [];

  // Se guarda en la pantalla para seguir en modo edición al volver de editar un perfil.
  const setEditing = (value: boolean) => {
    router.updateParams({ editing: value });
    setEditingState(value);
  };

  useEffect(() => onSynced(() => force((n) => n + 1)), []);

  const latest = useRef({ busy, editing });
  latest.current = { busy, editing };
  useLayoutEffect(
    () =>
      pushKeyHandler((key) => {
        if (latest.current.busy) return true; // ya se ha elegido: son 5 s como mucho
        if (key !== 'back' || !latest.current.editing) return false;
        setEditing(false);
        return true;
      }),
    [],
  );

  // Desde Ajustes, el foco empieza en el perfil en uso. Al volver de editar, lo coloca el router.
  useLayoutEffect(() => {
    if (!fromSettings || (entry && entry.focus)) return;
    const col = profiles.map((p) => p.id).indexOf(getCurrentProfile() || '');
    if (col > 0) spatial.requestFocus({ zoneId: ZONE, row: 0, col });
  }, []);

  const choose = async (profile: Profile) => {
    if (busy) return;
    if (editing) {
      router.push('ProfileEdit', { id: profile.id });
      return;
    }
    setBusy(true);
    setCurrentProfile(profile.id);
    const result = await syncWithin(5000);
    // Mientras tanto se pudo cerrar la sesión o eliminar el perfil desde otro dispositivo: ya se ha avisado.
    if (getCurrentProfile() !== profile.id || router.current() !== entry) return;
    // Desde Ajustes no se cambia de IPTV a media sesión (D-15).
    goNext(result === 'ok', !fromSettings);
  };

  const zone = useZone({
    id: ZONE,
    el: ref,
    autofocus: true,
    rows: profiles.length > 0 ? 1 : 0,
    cols: () => profiles.length,
    onSelect: (_r, c) => void choose(profiles[c]),
  });

  const actions = [{ label: t(editing ? 'profiles.done' : 'profiles.edit'), onPress: () => !busy && setEditing(!editing) }];
  if (profiles.length < MAX_PROFILES) actions.unshift({ label: t('profiles.add'), onPress: () => !busy && router.push('ProfileEdit') });

  return (
    <div class="screen screen-profiles">
      <h1 class="profiles-title">{t('profiles.title')}</h1>
      <div class="profiles-row" ref={ref}>
        {profiles.map((p, i) => (
          <div
            key={p.id}
            class={'profile' + (zone.focus && zone.focus.col === i ? ' is-focused' : '')}
            onMouseEnter={() => zone.hover(0, i)}
            onClick={() => zone.select(0, i)}
          >
            <div class="profile-picture">
              <Avatar name={p.name} image={p.avatar} />
              {editing ? <span class="profile-pencil" aria-hidden="true"><span class="icon-pencil" /></span> : null}
            </div>
            <div class="profile-name">{p.name}</div>
          </div>
        ))}
      </div>
      <Buttons id="profiles-actions" layout="row" className="profiles-actions" buttons={actions} />
      <p class="profiles-status">{busy ? t('common.loading') : ''}</p>
    </div>
  );
}
