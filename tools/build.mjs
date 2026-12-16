// Compila la app con esbuild a un script clásico (IIFE) para Chromium 53.
// Uso: node tools/build.mjs [--platform webos|windows] [--watch] [--electron]
import { build, context } from 'esbuild';
import { cpSync, existsSync, mkdirSync, copyFileSync, readFileSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

// Versión de la app (package.json): se inyecta como __APP_VERSION__ para mostrarla en Ajustes.
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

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

const outDirName = platform === 'webos' ? 'dist-webos' : platform === 'windows' ? 'dist-windows' : 'dist';
const outDir = join(root, outDirName);

function copyStatic() {
  mkdirSync(outDir, { recursive: true });
  copyFileSync(join(root, 'src', 'index.html'), join(outDir, 'index.html'));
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
  await build(jsOptions);
  await build(cssOptions);
  console.log(`Compilado → ${outDirName}/`);
}
