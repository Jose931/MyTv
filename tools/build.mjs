// Compila la app con esbuild a un script clásico (IIFE) para Chromium 53.
// Uso: node tools/build.mjs [--platform webos|windows] [--watch] [--electron]
import { build, context } from 'esbuild';
import { existsSync, mkdirSync, copyFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loaderFingerprint } from './fingerprint.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

// Versión de la app (package.json): se inyecta como __APP_VERSION__ para mostrarla en Ajustes.
let { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

const platform = option('--platform');
const watch = flag('--watch');
const launchElectron = flag('--electron');
const production = process.env.NODE_ENV === 'production' || (!watch && platform !== undefined);

// Dirección del servicio de cuentas (spec 004, D-10): se lee de .env.local y se inyecta como __ACCOUNT_URL__.
function readAccountUrl() {
  const file = join(root, '.env.local');
  if (!existsSync(file)) return '';
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*MYTV_ACCOUNT_URL\s*=(.*)$/.exec(line);
    if (m) return m[1].trim().replace(/^(["'])(.*)\1$/, '$2').replace(/\/+$/, '');
  }
  return '';
}
const accountUrl = readAccountUrl();
// Así no se puede empaquetar por descuido una versión que no conecta con el servicio.
if (!watch && (platform === 'webos' || platform === 'windows') && !/^https:\/\/[^/]/.test(accountUrl)) {
  console.error(
    (accountUrl
      ? 'MYTV_ACCOUNT_URL, en .env.local, no empieza por https://. La dirección local solo sirve para desarrollar.'
      : 'Falta MYTV_ACCOUNT_URL en .env.local: es la dirección del servicio de cuentas.') +
      '\nPon la dirección real (la escribe "npm run service:setup") y vuelve a compilar.',
  );
  process.exit(1);
}

// Momentos de introducción y créditos (spec 005). MYTV_INTRO_URL, en la ventana de PowerShell, solo para desarrollar.
const introUrl = (process.env.MYTV_INTRO_URL || 'https://api.theintrodb.org/v4').replace(/\/+$/, '');
if (!watch && (platform === 'webos' || platform === 'windows') && !/^https:\/\/[^/]/.test(introUrl)) {
  console.error('MYTV_INTRO_URL no empieza por https://. La dirección local solo sirve para desarrollar: cierra esta ventana y vuelve a compilar.');
  process.exit(1);
}

// Sitio de versiones de la TV (spec 006, D-03). MYTV_TV_FEED, en la ventana de PowerShell, solo para paquetes de prueba.
let tvFeed = 'https://jose931.github.io/MyTv/';
if (platform === 'webos') {
  if (watch) {
    console.error('--watch no sirve para la TV: el cargador necesita el paquete completo.');
    process.exit(1);
  }
  if (process.env.MYTV_TV_FEED) {
    if (!/^https?:\/\/[^/]/.test(process.env.MYTV_TV_FEED)) {
      console.error('MYTV_TV_FEED tiene que ser una dirección que empiece por http:// o https://.');
      process.exit(1);
    }
    tvFeed = new URL(process.env.MYTV_TV_FEED.replace(/\/*$/, '/')).href;
    console.warn(`\n*** PAQUETE DE PRUEBA: la TV buscará las versiones en ${tvFeed} ***\n`);
  }
  // Otro número para la versión incluida, sin tocar package.json (tools/tv-feed.mjs y quickstart 6.5).
  if (process.env.MYTV_TEST_VERSION) {
    if (!process.env.MYTV_TV_FEED || !/^\d+\.\d+\.\d+$/.test(process.env.MYTV_TEST_VERSION)) {
      console.error('MYTV_TEST_VERSION solo sirve para probar: necesita MYTV_TV_FEED y un número como 9.0.1.');
      process.exit(1);
    }
    version = process.env.MYTV_TEST_VERSION;
  }
}

const outDirName = platform === 'webos' ? 'dist-webos' : platform === 'windows' ? 'dist-windows' : 'dist';
const outDir = join(root, outDirName);

function copyStatic() {
  mkdirSync(outDir, { recursive: true });
  // En la TV, la página es la del cargador.
  copyFileSync(join(root, platform === 'webos' ? 'webos' : 'src', 'index.html'), join(outDir, 'index.html'));
  if (platform === 'webos') {
    for (const f of ['appinfo.json', 'icon.png', 'largeIcon.png']) {
      copyFileSync(join(root, 'webos', f), join(outDir, f));
    }
  }
}

const common = {
  absWorkingDir: root,
  bundle: true,
  target: 'chrome53',
  format: 'iife',
  jsx: 'automatic',
  jsxImportSource: 'preact',
  logLevel: 'info',
  minify: production,
  sourcemap: production ? false : 'inline',
  // En producción se eliminan los console.* de depuración (privacidad: FR-035).
  pure: production ? ['console.log', 'console.debug', 'console.info', 'console.warn'] : [],
  drop: production ? ['debugger'] : [],
  define: {
    'process.env.NODE_ENV': JSON.stringify(production ? 'production' : 'development'),
    __APP_VERSION__: JSON.stringify(version),
    __ACCOUNT_URL__: JSON.stringify(accountUrl),
    __INTRO_URL__: JSON.stringify(introUrl),
  },
};

const jsOptions = {
  ...common,
  entryPoints: [join(root, 'src', 'main.tsx')],
  outfile: join(outDir, 'app.js'),
  // Los logos de plataformas (assets/platforms) van dentro de app.js: sin rutas que cuidar en webOS ni en Electron.
  loader: { '.svg': 'dataurl', '.png': 'dataurl' },
};
const cssOptions = {
  ...common,
  format: undefined,
  bundle: false,
  entryPoints: [join(root, 'src', 'styles', 'app.css')],
  outfile: join(outDir, 'app.css'),
  sourcemap: false,
};

/** TV: una versión es un solo fichero, app.js, que empieza añadiendo sus estilos (spec 006, D-04). */
async function buildWebos() {
  const css = (await build({ ...cssOptions, write: false })).outputFiles[0].text;
  const addStyles = `(function(){var s=document.createElement("style");s.textContent=${JSON.stringify(css)};document.head.appendChild(s)})();`;
  await build({ ...jsOptions, banner: { js: addStyles } });
  // El cargador no recibe la versión ni las direcciones de la app: cambiarían su huella sin motivo.
  await build({
    ...common,
    entryPoints: [join(root, 'src', 'loader', 'main.ts')],
    outfile: join(outDir, 'loader.js'),
    define: { __TV_FEED__: JSON.stringify(tvFeed) },
  });
  const installed = { version, loader: loaderFingerprint(root) };
  writeFileSync(join(outDir, 'installed.js'), `window.mytvInstalled = ${JSON.stringify(installed)};\n`);
}

if (!watch) rmSync(outDir, { recursive: true, force: true });
copyStatic();

if (watch) {
  const jsCtx = await context(jsOptions);
  const cssCtx = await context(cssOptions);
  await jsCtx.watch();
  await cssCtx.watch();
  console.log(`Vigilando cambios → ${outDirName}/`);
  if (launchElectron) {
    const electronBin = join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'electron.cmd' : 'electron');
    if (!existsSync(electronBin)) {
      console.error('No se encuentra Electron: ejecuta "npm install".');
    } else {
      const child = spawn(electronBin, [join(root, 'windows', 'main.js')], {
        stdio: 'inherit',
        shell: process.platform === 'win32',
        env: { ...process.env, MYTV_DIST: outDirName },
      });
      child.on('exit', async () => {
        await jsCtx.dispose();
        await cssCtx.dispose();
        process.exit(0);
      });
    }
  }
} else {
  if (platform === 'webos') {
    await buildWebos();
  } else {
    await build(jsOptions);
    await build(cssOptions);
  }
  console.log(`Compilado → ${outDirName}/`);
}
