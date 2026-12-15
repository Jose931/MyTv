/** Imagen del perfil o, si no tiene, la inicial de su nombre (FR-024). */
export function Avatar({ name, image, small }: { name: string; image: string | null; small?: boolean }) {
  const initial = (Array.from(name.trim())[0] || '').toUpperCase();
  return (
    <div class={'avatar' + (small ? ' avatar-small' : '')} aria-hidden="true">
      {image ? <img src={image} alt="" /> : initial}
    </div>
  );
}
