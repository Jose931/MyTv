// localStorage con prefijo y versión (data-model: Almacenamiento).
// REGLA (spec 006, data-model §7): el formato de lo que se guarda solo se amplía. Si una versión no arranca, la TV vuelve
// a una anterior, que tiene que poder leerlo. Y `prefs.language` no cambia nunca: lo lee el cargador (src/loader).
export const PREFIX = 'mytv.v1.';

export function getJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null || raw === undefined) return fallback;
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : (parsed as T);
  } catch (e) {
    return fallback;
  }
}

export function setJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch (e) {
    /* almacenamiento lleno o no disponible: no se rompe la app */
  }
}

export function remove(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch (e) {
    /* nada que hacer */
  }
}

/** Claves guardadas que empiezan por `prefix`, sin el prefijo `mytv.v1.`. Nunca devuelve claves ajenas a MyTv. */
export function keysWithPrefix(prefix: string): string[] {
  const out: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.indexOf(PREFIX + prefix) === 0) out.push(key.slice(PREFIX.length));
    }
  } catch (e) {
    /* almacenamiento no disponible */
  }
  return out;
}

export function removeByPrefix(prefix: string): void {
  keysWithPrefix(prefix).forEach(remove);
}
