// Pantalla "Actualizando a la versión X…" del cargador (spec 006, contracts/cargador.md §5). Lleva sus propios textos:
// si los compartiera con la app, retocar uno obligaría a instalar a mano (D-05). Sus estilos, en webos/index.html.
import type { Language } from './store';

const TEXTS = {
  es: { title: 'Actualizando a la versión {version}…', skip: 'Pulsa Atrás para omitir' },
  en: { title: 'Updating to version {version}…', skip: 'Press Back to skip' },
};

export interface Screen {
  show(version: string, language: Language): void;
  /** De 0 a 100. */
  progress(percent: number): void;
  /** La descarga ha terminado: ya no se puede omitir. */
  downloaded(): void;
  hide(): void;
}

let root: HTMLElement | null = null;
let fill: HTMLElement;
let percentText: HTMLElement;
let help: HTMLElement;

function add(parent: HTMLElement, className: string, text = ''): HTMLElement {
  const el = document.createElement('div');
  el.className = className;
  el.textContent = text;
  parent.appendChild(el);
  return el;
}

export const screen: Screen = {
  show(version, language) {
    const texts = TEXTS[language];
    root = add(document.body, 'loader');
    add(root, 'loader-title', texts.title.replace('{version}', version));
    fill = add(add(root, 'loader-bar'), 'loader-fill');
    percentText = add(root, 'loader-percent');
    help = add(root, 'loader-help', texts.skip);
    screen.progress(0);
  },
  progress(percent) {
    if (!root) return;
    fill.style.width = percent + '%';
    percentText.textContent = percent + ' %';
  },
  downloaded() {
    if (root) help.textContent = '';
  },
  hide() {
    if (root) document.body.removeChild(root);
    root = null;
  },
};
