// De un archivo del ordenador al avatar del perfil (research D-17). El original no sale de aquí: solo se usa
// el recorte, ya en pequeño. Solo se llama en Windows.
import { isAvatar } from '../../core/account-types';

export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const SIZE = 256;
/** El mismo color que el avatar con la inicial (.avatar, en app.css): es lo que se ve tras las transparencias. */
const BACKGROUND = '#2f56a8';
const QUALITIES = [0.9, 0.8, 0.65, 0.5, 0.3];

export function isAvatarFile(file: { type: string; size: number }): boolean {
  return AVATAR_TYPES.indexOf(file.type) >= 0 && file.size > 0 && file.size <= MAX_FILE_BYTES;
}

/** El cuadrado más grande que cabe en el centro de la imagen. */
export function centerCrop(width: number, height: number): { x: number; y: number; size: number } {
  const size = Math.min(width, height);
  return { x: Math.floor((width - size) / 2), y: Math.floor((height - size) / 2), size };
}

/**
 * Imagen lista para guardar en el perfil. Falla si el archivo no se admite o no se puede dibujar (dañado, o
 * con la extensión cambiada).
 */
export async function readAvatar(file: File): Promise<string> {
  if (!isAvatarFile(file)) throw new Error('avatar');
  const image = await createImageBitmap(file); // aplica el giro que guardan las fotos de los móviles
  try {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('avatar');
    const crop = centerCrop(image.width, image.height);
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, crop.x, crop.y, crop.size, crop.size, 0, 0, SIZE, SIZE);
    for (const quality of QUALITIES) {
      const data = canvas.toDataURL('image/jpeg', quality);
      if (isAvatar(data)) return data;
    }
    throw new Error('avatar');
  } finally {
    image.close();
  }
}
