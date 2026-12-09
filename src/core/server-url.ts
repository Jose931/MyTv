/** Error de validación del formulario de acceso (se muestra junto al campo, sin registro: FR-033). */
export class ValidationError extends Error {
  field: 'server' | 'credentials';
  constructor(field: 'server' | 'credentials') {
    super(field);
    this.field = field;
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
}

const VALID = /^https?:\/\/([A-Za-z0-9._-]+|\[[0-9a-fA-F:]+\])(:\d{1,5})?(\/[^\s]*)?$/;

/** Normaliza la dirección del servidor (data-model: Account → Validación). Lanza ValidationError('server'). */
export function normalizeServer(input: string): string {
  let s = (input || '').trim();
  if (!/^https?:\/\//i.test(s)) s = 'http://' + s;
  s = s.replace(/^https?:\/\//i, (m) => m.toLowerCase());
  // Quitar un player_api.php / get.php pegado (con o sin parámetros).
  s = s.replace(/\/(player_api|get)\.php.*$/i, '');
  s = s.replace(/[?#].*$/, '');
  s = s.replace(/\/+$/, '');
  if (!VALID.test(s)) throw new ValidationError('server');
  return s;
}
