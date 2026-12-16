// Huella del cargador (spec 006, D-09): SHA-256 de todo lo que va en el .ipk y la TV no puede actualizar sola.
// Si la de una versión publicada no es la instalada en la TV, esa versión hay que instalarla a mano.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PACKAGE_FILES = ['index.html', 'loader.js', 'appinfo.json', 'icon.png', 'largeIcon.png'];

/** Git guarda los textos con LF y los entrega con CRLF: sin unificarlos saldrían huellas distintas. */
function normalize({ path, bytes }) {
  return path.endsWith('.png') ? bytes : Buffer.from(bytes.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
}

/** Huella de una lista de { path, bytes }. El orden en que llegan no importa. */
export function fingerprint(files) {
  const hash = createHash('sha256');
  for (const file of [...files].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))) {
    const bytes = normalize(file);
    hash.update(`${file.path}\n${bytes.length}\n`); // con el tamaño, la ruta y el contenido no se confunden
    hash.update(bytes);
  }
  return hash.digest('hex');
}

/** Huella del paquete ya compilado. Quedan fuera app.js e installed.js: son la versión incluida. */
export function loaderFingerprint(root) {
  const files = PACKAGE_FILES.map((name) => ({ path: name, bytes: readFileSync(join(root, 'dist-webos', name)) }));
  const addFolder = (folder, prefix) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const full = join(folder, entry.name);
      if (entry.isDirectory()) addFolder(full, `${prefix}${entry.name}/`);
      else files.push({ path: prefix + entry.name, bytes: readFileSync(full) });
    }
  };
  addFolder(join(root, 'webos', 'service'), 'service/');
  return fingerprint(files);
}
