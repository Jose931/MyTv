// Prepara una versión de PRUEBA para la TV, sin publicar nada en GitHub. Herramienta de desarrollo.
//
// Uso:  node tools/tv-feed.mjs <carpeta> --version <x.y.z> [--break throw|silent|hang|later] [--manual]
//   Compila la app con ese número y deja en la carpeta tv/<sha256>.js y tv/version.json.
//   --break throw   la versión da un error al ejecutarse
//   --break silent  no da error, pero no pinta nada
//   --break hang    se bloquea del todo al arrancar
//   --break later   arranca bien la primera vez y se bloquea del todo en las siguientes
//   --manual        dice que necesita otro cargador: la TV no la descarga y avisa de que hay que instalarla a mano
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
const breakMode = args.includes('--break') ? args[args.indexOf('--break') + 1] : null;

function stop(message) {
  console.error(message);
  process.exit(1);
}
if (!folder || folder.startsWith('--') || !args.includes('--version') || !/^\d+\.\d+\.\d+$/.test(version || '')) {
  stop('Uso: node tools/tv-feed.mjs <carpeta> --version <x.y.z>');
}
if (breakMode !== null && ['throw', 'silent', 'hang', 'later'].indexOf(breakMode) < 0) {
  stop('--break tiene que ser throw, silent, hang o later.');
}
if (!process.env.MYTV_TV_FEED) {
  stop('Falta MYTV_TV_FEED: tiene que ser la misma dirección que la del paquete de prueba instalado en la TV.');
}

const built = spawnSync(process.execPath, [join(root, 'tools', 'build.mjs'), '--platform', 'webos'], {
  stdio: ['ignore', 'ignore', 'inherit'],
  env: { ...process.env, MYTV_TEST_VERSION: version },
});
if (built.status !== 0) stop('No se ha podido compilar.');

/** Versiones rotas a propósito (contracts/publicacion.md §5). Llegan íntegras: lo que falla es el arranque. */
function breakVersion(app) {
  const hang = 'for(;;){}';
  switch (breakMode) {
    case 'throw':
      return `throw new Error("MyTv ${version}: versión rota a propósito");\n` + app;
    case 'silent':
      return `/* MyTv ${version}: versión que no pinta nada, a propósito */\n`;
    case 'hang':
      return `/* MyTv ${version}: se bloquea a propósito */\n${hang}\n`;
    case 'later':
      // Solo se bloquea cuando el cargador ya la tiene como buena: la primera vez arranca y no deja restos.
      return `(function(){var s=null;try{s=JSON.parse(localStorage.getItem("mytv.loader"))}catch(e){}if(s&&s.good===${JSON.stringify(version)}){${hang}}})();\n` + app;
    default:
      return app;
  }
}

const code = Buffer.from(breakVersion(readFileSync(join(root, 'dist-webos', 'app.js'), 'utf8')), 'utf8');
const sha256 = createHash('sha256').update(code).digest('hex');
const installed = loaderFingerprint(root);
// --manual: una huella válida, pero distinta de la del paquete instalado.
const loader = args.includes('--manual') ? createHash('sha256').update(installed + ' otro cargador').digest('hex') : installed;
const published = { version, loader, sha256, size: code.length };
const tv = join(resolve(folder), 'tv');
mkdirSync(tv, { recursive: true });
writeFileSync(join(tv, `${sha256}.js`), code);
writeFileSync(join(tv, 'version.json'), JSON.stringify(published, null, 2) + '\n');
const notes = [breakMode && `rota: ${breakMode}`, loader !== installed && 'para instalar a mano'].filter(Boolean);
console.log(`Versión de prueba ${version}${notes.length ? ` (${notes.join(', ')})` : ''} en ${tv}`);
