// Desplegable de orden de películas y series (spec 007, contracts/pantallas.md §1): un botón "Orden: …" que abre un
// cuadro con las cinco opciones en columna. El orden elegido se guarda por perfil.
import { useEffect, useState } from 'preact/hooks';
import { getCurrentProfile } from '../../core/account-store';
import { t } from '../../core/i18n';
import { getSortOrder, setSortOrder, SORT_ORDERS } from '../../core/sort';
import type { SortOrder } from '../../core/sort';
import { Buttons } from './Buttons';
import type { ButtonSpec } from './Buttons';
import { showDialog } from './Dialog';

const LABEL_KEY: Record<SortOrder, string> = {
  rating: 'sort.rating',
  'year-asc': 'sort.yearAsc',
  'year-desc': 'sort.yearDesc',
  name: 'sort.name',
  default: 'sort.default',
};

/** Texto de una opción, en el idioma de la app. */
export function sortLabel(order: SortOrder): string {
  return t(LABEL_KEY[order]);
}

// Todas las pantallas que haya montadas a la vez (p. ej. una categoría y la lupa) comparten el orden del perfil.
const listeners: Array<() => void> = [];

function read(): SortOrder {
  const profile = getCurrentProfile();
  return profile ? getSortOrder(profile) : 'default';
}

/** Orden del perfil en uso y cómo cambiarlo. Elegir el que ya está activo no hace nada. */
export function useSortOrder(): [SortOrder, (order: SortOrder) => void] {
  const [order, setOrder] = useState<SortOrder>(read);

  useEffect(() => {
    const l = () => setOrder(read());
    listeners.push(l);
    return () => {
      const i = listeners.indexOf(l);
      if (i >= 0) listeners.splice(i, 1);
    };
  }, []);

  const choose = (next: SortOrder) => {
    if (next === order) return;
    const profile = getCurrentProfile();
    if (!profile) {
      setOrder(next);
      return;
    }
    setSortOrder(profile, next);
    listeners.slice().forEach((l) => l());
  };
  return [order, choose];
}

/** El botón "Orden: …" como una opción más de una fila de botones (la de "Buscar en esta categoría"). */
export function sortButtonSpec(order: SortOrder, onChange: (order: SortOrder) => void): ButtonSpec {
  const open = () =>
    showDialog({
      message: t('sort.title'),
      layout: 'column',
      initialFocus: SORT_ORDERS.indexOf(order),
      buttons: SORT_ORDERS.map((o) => ({
        label: (o === order ? '✓ ' : '') + sortLabel(o),
        onPress: () => onChange(o),
      })),
    });
  return { label: t('sort.button', { orden: sortLabel(order) }), onPress: open };
}

export interface SortButtonProps {
  /** Identificador de la zona de foco: distinto en cada pantalla que pueda estar montada a la vez. */
  id: string;
  order: SortOrder;
  onChange: (order: SortOrder) => void;
}

export function SortButton({ id, order, onChange }: SortButtonProps) {
  return (
    <div class="sort-bar">
      <Buttons id={id} layout="row" autofocus={false} buttons={[sortButtonSpec(order, onChange)]} />
    </div>
  );
}
