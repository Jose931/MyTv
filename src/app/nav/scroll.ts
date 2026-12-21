/** Desplaza el contenedor lo justo para que `child` quede visible (Chrome 53: sin scrollIntoView con opciones). */
export function ensureVisible(container: HTMLElement | null, child: HTMLElement | null, margin = 20): void {
  if (!container || !child) return;
  const top = child.offsetTop;
  const bottom = top + child.offsetHeight;
  if (top - margin < container.scrollTop) container.scrollTop = Math.max(0, top - margin);
  else if (bottom + margin > container.scrollTop + container.clientHeight) container.scrollTop = bottom + margin - container.clientHeight;
}

/** Limita un desplazamiento a [0, content − view]. Si el contenido cabe, 0 (spec 008, rueda y flechas ‹ ›). */
export function clampScroll(value: number, content: number, view: number): number {
  return Math.max(0, Math.min(value, content - view));
}

/** Paso de las flechas ‹ ›: las tarjetas enteras que caben en `view`, en píxeles (spec 008). */
export function pageStep(view: number, pitch: number): number {
  return Math.floor(view / pitch) * pitch;
}
