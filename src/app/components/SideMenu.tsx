// Menú lateral de las pestañas Todo, Películas, Series y Canales en directo (spec 003).
// Lo pintan la pantalla de inicio y, para las pantallas apiladas encima, la raíz de la app (research D-01).
// Cerrado muestra los distintivos; se abre con el foco o con el ratón encima, por encima del contenido.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { getCatalog, getSections } from '../../core/catalog';
import { getLanguage, t } from '../../core/i18n';
import { kindOf, sideEntries } from '../../core/side-menu';
import type { SideBadge, Tab } from '../../core/side-menu';
import { pushKeyHandler } from '../nav/keys';
import { desktopMouse } from '../nav/pointer';
import { ensureVisible } from '../nav/scroll';
import { spatial } from '../nav/spatial';
import type { FocusSnapshot } from '../nav/spatial';
import { useZone } from '../nav/useZone';
import { PLATFORM_LOGOS } from './platform-logos';

export const SIDE_ZONE = 'side-menu';

/** Zonas desde las que ← no abre el menú lateral (research D-04). */
const NO_LEFT_OPEN = ['home-tabs', 'global-search', 'back-button', SIDE_ZONE];

export interface SideMenuProps {
  tab: Tab;
  /** Id de la entrada elegida ('fav', 'continue', 'cat:<id>') o null. */
  selected: string | null;
  onSelect: (id: string) => void;
  /**
   * Solo en la pantalla de inicio: lleva el foco a la pestaña activa del menú superior (↑ en la primera
   * entrada). En las pantallas apiladas no hay menú superior y ↑ en la primera entrada no hace nada.
   */
  onTop?: () => void;
}

function Badge({ badge }: { badge: SideBadge }) {
  if (badge.type === 'icon') return <span class="side-badge side-badge-icon">{badge.icon + '\uFE0E' /* como texto, no como emoji */}</span>;
  if (badge.type === 'logo') {
    // Logo de la plataforma en Series (FR-021); abierto, va acompañado del nombre de la categoría.
    return (
      <span class="side-badge side-badge-logo">
        <img src={PLATFORM_LOGOS[badge.platform]} alt="" />
      </span>
    );
  }
  return <span class={'side-badge' + (badge.text.length > 3 ? ' is-long' : '')}>{badge.text}</span>;
}

export function SideMenu({ tab, selected, onSelect, onTop }: SideMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const items = useRef<Array<HTMLDivElement | null>>([]);
  const [hovering, setHovering] = useState(false);
  /** Dónde estaba el foco antes de entrar en el menú (para devolverlo al cerrar). */
  const saved = useRef<FocusSnapshot | null>(null);
  /** Cómo se abrió: con el ratón se cierra al sacarlo; con teclas o mando, no (FR-018). */
  const openedBy = useRef<'keys' | 'mouse' | null>(null);

  const kind = kindOf(tab);
  const catalog = getCatalog();
  const language = getLanguage();
  const entries = useMemo(() => sideEntries(tab, kind ? getSections(kind) : [], t), [tab, kind, catalog, language]);

  const zone = useZone({
    id: SIDE_ZONE,
    el: ref,
    rows: entries.length,
    cols: () => 1,
    autofocus: false,
    hop: false,
    // En horizontal: ↑/↓ en los extremos (también con la rueda) no salta a otra zona (FR-018a).
    stack: 'horizontal',
    onSelect: (r) => {
      const e = entries[r];
      if (!e) return;
      saved.current = null;
      openedBy.current = null;
      onSelect(e.id);
    },
  });

  // Lo último de cada render, para el manejador de teclas (se registra una sola vez).
  const latest = useRef({ entries, selected, onTop });
  latest.current = { entries, selected, onTop };

  /** Entrada en la que se entra: la elegida; si no, la primera categoría; si no hay, la primera. */
  const entryRow = (): number => {
    const { entries: list, selected: sel } = latest.current;
    const chosen = sel ? list.map((e): string => e.id).indexOf(sel) : -1;
    if (chosen >= 0) return chosen;
    const firstCat = list.map((e) => e.type).indexOf('category');
    return firstCat >= 0 ? firstCat : 0;
  };

  const enterWithKeys = () => {
    if (latest.current.entries.length === 0) return false;
    saved.current = spatial.snapshot();
    openedBy.current = 'keys';
    return spatial.focusZone(SIDE_ZONE, entryRow(), 0);
  };

  const giveBack = () => {
    const back = saved.current;
    saved.current = null;
    openedBy.current = null;
    spatial.requestFocus(back);
  };

  useEffect(
    () =>
      pushKeyHandler((key) => {
        const zid = spatial.currentZoneId();
        if (zid === SIDE_ZONE) {
          const snap = spatial.snapshot();
          const row = snap ? snap.row : 0;
          switch (key) {
            case 'right':
            case 'back':
              giveBack();
              return true;
            case 'up':
              openedBy.current = 'keys';
              if (row === 0) {
                const top = latest.current.onTop;
                if (top) {
                  saved.current = null;
                  openedBy.current = null;
                  top();
                }
              } else spatial.move('up');
              return true;
            case 'down':
              openedBy.current = 'keys';
              spatial.move('down'); // en la última entrada no hace nada (sin vuelta)
              return true;
            case 'left':
              openedBy.current = 'keys';
              return true;
            default:
              return false; // OK: lo atiende la navegación por defecto (onSelect)
          }
        }
        if (key === 'left' && zid !== null && NO_LEFT_OPEN.indexOf(zid) < 0) {
          if (spatial.move('left')) return true;
          enterWithKeys();
          return true;
        }
        // ↓ en el menú superior con el contenido vacío: al menú lateral (FR-018a, excepción).
        if (key === 'down' && zid === 'home-tabs' && latest.current.onTop) {
          if (spatial.move('down')) return true;
          enterWithKeys();
          return true;
        }
        return false;
      }),
    [],
  );

  // La entrada enfocada siempre se ve (FR-022). Solo cuando el foco cambia y no por un clic, para que lo desplazado
  // con la rueda en Windows no vuelva al foco (spec 008, research D-13).
  useEffect(() => {
    if (zone.focus && !zone.focus.byMouse) ensureVisible(ref.current, items.current[zone.focus.row] || null);
  }, [zone.focus]);

  if (entries.length === 0) return null;
  const open = zone.focus !== null || hovering;

  return (
    <div
      class={'side-menu' + (open ? ' is-open' : '')}
      ref={ref}
      onMouseEnter={() => {
        // En Windows el ratón ya no mueve el foco: el menú solo se abre, sin guardar ni tomar el foco (spec 008, D-19).
        // Si no, se guarda dónde estaba el foco ANTES de que la entrada lo tome con hover (research D-05).
        if (!desktopMouse() && spatial.currentZoneId() !== SIDE_ZONE) {
          saved.current = spatial.snapshot();
          openedBy.current = 'mouse';
        }
        setHovering(true);
      }}
      onMouseLeave={() => {
        setHovering(false);
        if (openedBy.current === 'mouse') giveBack(); // con desktopMouse() nunca se abre con el ratón
      }}
    >
      {entries.map((e, i) => {
        const focused = !!zone.focus && zone.focus.row === i;
        return (
          <div
            key={e.id}
            ref={(el) => {
              items.current[i] = el;
            }}
            class={'side-entry' + (focused ? ' is-focused' : '') + (e.id === selected ? ' is-selected' : '')}
            onMouseEnter={() => zone.hover(i, 0)}
            onClick={() => zone.select(i, 0)}
          >
            <Badge badge={e.badge} />
            <span class="side-label">{e.label}</span>
          </div>
        );
      })}
    </div>
  );
}
