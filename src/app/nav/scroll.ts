/** Desplaza el contenedor lo justo para que `child` quede visible (Chrome 53: sin scrollIntoView con opciones). */
export function ensureVisible(container: HTMLElement | null, child: HTMLElement | null, margin = 20): void {
  if (!container || !child) return;
  const top = child.offsetTop;
  const bottom = top + child.offsetHeight;
  if (top - margin < container.scrollTop) container.scrollTop = Math.max(0, top - margin);
  else if (bottom + margin > container.scrollTop + container.clientHeight) container.scrollTop = bottom + margin - container.clientHeight;
}
