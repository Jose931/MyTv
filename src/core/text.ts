/** Minúsculas, sin acentos (NFD + quitar diacríticos). */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/** Minuto de un vídeo: `12:34`, o `01:12:34` a partir de una hora. */
export function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const two = (n: number) => (n < 10 ? '0' + n : String(n));
  return (h > 0 ? two(h) + ':' : '') + two(m) + ':' + two(r);
}
