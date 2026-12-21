// Modo ratón y modo teclado en Windows (spec 008, research D-10 y D-20; contracts/raton-windows.md §1).
// Con el ratón, pasar por encima solo resalta (CSS :hover) y el clic pone el foco; con las flechas, se ve la marca
// del foco. <html> lleva `is-desktop` siempre en Windows e `is-mouse` en modo ratón. En el reproductor se comporta
// como la TV. En la TV no se instala, así que todo sigue como hoy.
import type { Platform } from '../../platform/types';
import { router } from './router';

export interface PointerState {
  /** Aviso de movimiento con la posición en la pantalla: solo cuenta si ha cambiado. */
  move(x: number, y: number): void;
  /** Se ha pulsado una flecha: modo teclado. Devuelve true si antes estaba en modo ratón (fuera del reproductor). */
  arrow(): boolean;
  setPlayer(on: boolean): void;
  /** Windows y fuera del reproductor: pasar el ratón no mueve el foco y el clic lo pone. */
  desktopMouse(): boolean;
  /** Modo ratón y fuera del reproductor. */
  mouseMode(): boolean;
}

/** Lógica de estados, sin documento ni router, para poder probarla. Empieza en modo teclado. */
export function createPointerState(desktop: boolean): PointerState {
  let mode: 'keys' | 'mouse' = 'keys';
  let player = false;
  let last: { x: number; y: number } | null = null;
  const desktopMouse = () => desktop && !player;
  const mouseMode = () => desktopMouse() && mode === 'mouse';
  return {
    move(x, y) {
      // El primer aviso solo dice dónde está el ratón: al abrir la app bajo un ratón quieto también llega uno.
      // Los que llegan al desplazarse algo debajo de un ratón quieto repiten la posición y tampoco cuentan.
      const moved = last !== null && (last.x !== x || last.y !== y);
      last = { x, y };
      if (moved) mode = 'mouse';
    },
    arrow() {
      const was = mouseMode();
      mode = 'keys';
      return was;
    },
    setPlayer(on) {
      player = on;
    },
    desktopMouse,
    mouseMode,
  };
}

let state = createPointerState(false);
let paint: () => void = () => {};

/** Windows y fuera del reproductor: pasar el ratón no mueve el foco y el clic lo pone (contracts/raton-windows.md §2). */
export function desktopMouse(): boolean {
  return state.desktopMouse();
}

/** Modo ratón y fuera del reproductor. Con él, <html> lleva `is-mouse`. */
export function mouseMode(): boolean {
  return state.mouseMode();
}

/** Se ha pulsado una flecha: vuelve el modo teclado. Devuelve true si antes estaba en modo ratón. */
export function useKeys(): boolean {
  const was = state.arrow();
  paint();
  return was;
}

/** Solo en Windows (también en el navegador de desarrollo). Pone `is-desktop` en <html> y escucha el ratón y el router. */
export function installPointer(platform: Platform): void {
  if (platform.id !== 'windows') return;
  state = createPointerState(true);
  const root = document.documentElement;
  root.classList.add('is-desktop');
  paint = () => {
    if (state.mouseMode()) root.classList.add('is-mouse');
    else root.classList.remove('is-mouse');
  };
  document.addEventListener('mousemove', (e: MouseEvent) => {
    state.move(e.screenX, e.screenY);
    paint();
  });
  const onScreen = () => {
    const current = router.current();
    state.setPlayer(current !== null && current.name === 'Player');
    paint();
  };
  router.subscribe(onScreen);
  onScreen();
}
