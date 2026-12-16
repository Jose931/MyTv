// Prepara una versión de PRUEBA para la TV, sin publicar nada en GitHub. Herramienta de desarrollo.
//
// Uso:  node tools/tv-feed.mjs <carpeta> --version <x.y.z>
//   Compila la app con ese número y deja en la carpeta tv/<sha256>.js y tv/version.json.
//   Después se sirve con: node tools/update-server.mjs <carpeta> --lan
//
// Necesita MYTV_TV_FEED con la misma dirección que el paquete de prueba instalado en la TV: forma parte del
// cargador y, con otra, la TV diría que esta versión hay que instalarla a mano.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loaderFingerprint } from './fingerprint.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [folder, ...args] = process.argv.slice(2);
const version = args[args.indexOf('--version') + 1];

function stop(message) {
  console.error(message);
  process.exit(1);
}
if (!folder || folder.startsWith('--') || !args.includes('--version') || !/^\d+\.\d+\.\d+$/.test(version || '')) {
  stop('Uso: node tools/tv-feed.mjs <carpeta> --version <x.y.z>');
}
if (!process.env.MYTV_TV_FEED) {
  stop('Falta MYTV_TV_FEED: tiene que ser la misma dirección que la del paquete de prueba instalado en la TV.');
}

const built = spawnSync(process.execPath, [join(root, 'tools', 'build.mjs'), '--platform', 'webos'], {
  stdio: ['ignore', 'ignore', 'inherit'],
  env: { ...process.env, MYTV_TEST_VERSION: version },
});
if (built.status !== 0) stop('No se ha podido compilar.');

const code = readFileSync(join(root, 'dist-webos', 'app.js'));
const sha256 = createHash('sha256').update(code).digest('hex');
const published = { version, loader: loaderFingerprint(root), sha256, size: code.length };
const tv = join(resolve(folder), 'tv');
mkdirSync(tv, { recursive: true });
writeFileSync(join(tv, `${sha256}.js`), code);
writeFileSync(join(tv, 'version.json'), JSON.stringify(published, null, 2) + '\n');
console.log(`Versión de prueba ${version} en ${tv}`);
