import type { MytvLoader } from '../types';

/** El cargador de la TV, que se crea antes que la app. */
export function getLoader(): MytvLoader | undefined {
  return (window as unknown as { mytvLoader?: MytvLoader }).mytvLoader;
}
