// Publica una versión de MyTv para Windows y para la TV a la vez: `npm run publish:version`.
// Contrato: specs/006-actualiza-tv/contracts/publicacion.md §3 y §4. Guía: docs/publicar-version.md.
//
//  1. Comprueba que todo está en orden. Si no, se para sin publicar nada.
//  2. Mira qué hay publicado: tv/version.json en la rama gh-pages y latest.yml en Releases.
//  3. Compila la TV, crea el .ipk y calcula la huella del cargador.
//  4. Enseña el resumen y pregunta. Solo "s" publica.
//  5. Windows: compila y publica con electron-builder, como antes. Se salta si ya está completa.
//  6. TV: un solo commit en gh-pages con .nojekyll, tv/<sha256>.js y tv/version.json. Se salta si ya está.
//  7. Espera, 10 minutos como mucho, a que las dos direcciones públicas la enseñen.
//
// Repetir es ejecutar el mismo comando con el mismo número: lo que ya esté completo se salta.
// El valor de GH_TOKEN nunca se escribe en la pantalla.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loaderFingerprint } from './fingerprint.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OWNER = 'Jose931';
const REPO = 'MyTv';
const BRANCH = 'gh-pages';
export const TV_URL = `https://${OWNER.toLowerCase()}.github.io/${REPO}/tv/version.json`;
export const WINDOWS_URL = `https://github.com/${OWNER}/${REPO}/releases/latest/download/latest.yml`;
const PACKAGE = 'out\\com.mytv.app_1.0.0_all.ipk';
const AGAIN = 'Repite el mismo comando, con el mismo número.';

// ---------- decisiones (sin Git ni red: tests/unit/publish.test.ts) ----------

function compareVersions(a, b) {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
}

/** Paso 1: lo que impide publicar, todo a la vez. Vacío si está en orden. */
export function preflight({ version, clean, head, tag, remoteTag, token, env }) {
  const problems = [];
  const name = `v${version}`;
  if (!clean) problems.push('Hay cambios sin guardar en Git. Guárdalos con un commit, o descártalos, y repite.');
  if (!tag) problems.push(`No existe la etiqueta ${name}. Créala con: npm version ${version}`);
  else if (tag !== head) problems.push(`La etiqueta ${name} no apunta al commit actual. Publica desde ese commit, o sube el número con npm version.`);
  else if (!remoteTag) problems.push(`La etiqueta ${name} no está en GitHub. Súbela con: git push --follow-tags`);
  else if (remoteTag !== tag) problems.push(`La etiqueta ${name} en GitHub apunta a otro commit que la de este ordenador.`);
  if (!token) problems.push('Falta GH_TOKEN. Mira "Antes de empezar" en docs/publicar-version.md.');
  for (const variable of ['MYTV_TV_FEED', 'MYTV_TEST_VERSION']) {
    if (env[variable]) problems.push(`${variable} está definida: es solo para paquetes de prueba. Cierra esta ventana, abre otra y repite.`);
  }
  return problems;
}

/** Paso 2: qué falta por publicar, o por qué se para. */
export function planPublish({ version, tv, windowsThis, windowsLatest }) {
  if (tv && compareVersions(version, tv.version) < 0) {
    return { stop: `La versión ${version} es menor que la ${tv.version}, publicada para la TV. Sube el número con npm version.` };
  }
  if (windowsLatest && compareVersions(version, windowsLatest) < 0) {
    return { stop: `La versión ${version} es menor que la ${windowsLatest}, publicada para Windows. Sube el número con npm version.` };
  }
  const plan = { windows: !windowsThis, tv: !(tv && tv.version === version) };
  if (!plan.windows && !plan.tv) return { stop: `La versión ${version} ya está publicada en los dos aparatos. No hay nada que hacer.` };
  return plan;
}

/** Paso 4: el resumen que se enseña antes de preguntar. */
export function summary({ version, loader, previous, windows, tv }) {
  const lines = [`Versión ${version}`, `  Windows: ${windows ? 'la recibirá sola.' : 'ya estaba publicada.'}`];
  if (!tv) lines.push('  TV:      ya estaba publicada.');
  else if (previous && previous.loader === loader) {
    lines.push(`  TV:      la recibirá sola. El cargador es el mismo que en la ${previous.version}, la última publicada.`);
  } else {
    lines.push(
      '  TV:      HAY QUE INSTALARLA A MANO. Ha cambiado algo que la TV no puede actualizar sola.',
      '           La TV avisará y seguirá con la versión que tiene.',
      `           Paquete para instalar: ${PACKAGE}`,
    );
  }
  return lines.join('\n');
}

/** Solo "s" publica. */
export function confirmed(answer) {
  return typeof answer === 'string' && answer.trim().toLowerCase() === 's';
}

export function parseLatestYml(text) {
  const m = /^version:\s*['"]?(\d+\.\d+\.\d+)['"]?\s*$/m.exec(text);
  return m ? m[1] : null;
}

/** Al parar a medias: en qué aparato ha quedado. */
export function whereItIs({ windows, tv }) {
  if (windows && tv) return 'Ha quedado publicada en los dos aparatos.';
  if (windows) return `Ha quedado publicada en Windows; en la TV, no. ${AGAIN}`;
  if (tv) return `Ha quedado publicada en la TV; en Windows, no. ${AGAIN}`;
  return `No ha quedado publicada en ningún aparato. ${AGAIN}`;
}

export function redact(text, token) {
  return token ? String(text).split(token).join('***') : String(text);
}

// ---------- Git, GitHub y la rama de la TV ----------

class Stop extends Error {}

function git(args, cwd = root, { allowFail = false } = {}) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) {
    if (allowFail) return null;
    throw new Stop(`Git ha fallado (git ${args[0]}): ${redact((r.stderr || r.stdout || '').trim(), process.env.GH_TOKEN)}`);
  }
  return r.stdout.trim();
}

/** Commit al que apunta la etiqueta en `remote`, o null. Las de `npm version` llevan anotación: se mira `^{}`. */
function remoteTagCommit(remote, name) {
  const out = git(['ls-remote', '--tags', remote, `refs/tags/${name}`, `refs/tags/${name}^{}`]);
  const lines = out.split('\n').filter(Boolean).map((l) => l.split('\t'));
  const peeled = lines.find(([, ref]) => ref.endsWith('^{}'));
  const plain = lines.find(([, ref]) => ref === `refs/tags/${name}`);
  return (peeled || plain || [null])[0];
}

async function github(path, token) {
  let res;
  try {
    res = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'MyTv-publish' },
    });
  } catch {
    throw new Stop('No se ha podido consultar GitHub. Comprueba la conexión a internet.');
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Stop(`GitHub ha contestado ${res.status} al consultar ${path}. Comprueba GH_TOKEN en docs/publicar-version.md.`);
  return res.json();
}

/** GH_TOKEN puede escribir en el repositorio. Sin acceso, GitHub contesta 404, que no es "no hay nada publicado". */
async function checkAccess(token) {
  const repo = await github('', token);
  if (!repo || !repo.permissions || !repo.permissions.push) {
    throw new Stop(`GH_TOKEN no puede escribir en ${OWNER}/${REPO}. Revisa sus permisos en docs/publicar-version.md, "Si algo falla".`);
  }
}

/** ¿La versión tiene su latest.yml en Releases? Sin él, Windows no la ve. */
async function windowsComplete(version, token) {
  const release = await github(`/releases/tags/v${version}`, token);
  return !!release && !release.draft && release.assets.some((a) => a.name === 'latest.yml');
}

async function windowsLatest(token) {
  const release = await github('/releases/latest', token);
  return release ? release.tag_name.replace(/^v/, '') : null;
}

/**
 * Prepara en `dir`, que debe estar vacía, una copia de la rama gh-pages de `remote` y devuelve su tv/version.json, o
 * null. Si la rama no existe, la prepara vacía. Un fallo de red para todo: no es "no hay nada publicado".
 */
export function openPages(remote, dir) {
  const exists = git(['ls-remote', '--heads', remote, BRANCH]) !== '';
  if (exists) {
    git(['clone', '-q', '-c', 'core.autocrlf=false', '--depth', '1', '--branch', BRANCH, '--single-branch', remote, dir], root);
  } else {
    git(['init', '-q', dir], root);
    git(['symbolic-ref', 'HEAD', `refs/heads/${BRANCH}`], dir);
    git(['config', 'core.autocrlf', 'false'], dir);
    git(['remote', 'add', 'origin', remote], dir);
  }
  const file = join(dir, 'tv', 'version.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
}

/** Paso 2: lo publicado para la TV, en la copia `dir`, y en Releases. Solo lee. */
export async function lookPublished({ remote, dir, version, token }) {
  const previous = openPages(remote, dir);
  return { previous, windowsThis: await windowsComplete(version, token), windowsLatest: await windowsLatest(token) };
}

/**
 * Paso 6, sobre la copia de `openPages`: un solo commit con los tres ficheros y lo envía. Los ficheros de versiones
 * anteriores se quedan. Devuelve 'skipped' si esa versión ya estaba.
 */
export function publishTv({ dir, version, loader, code, author }) {
  const file = join(dir, 'tv', 'version.json');
  if (existsSync(file) && JSON.parse(readFileSync(file, 'utf8')).version === version) return 'skipped';
  const sha256 = createHash('sha256').update(code).digest('hex');
  mkdirSync(join(dir, 'tv'), { recursive: true });
  if (!existsSync(join(dir, '.nojekyll'))) writeFileSync(join(dir, '.nojekyll'), '');
  writeFileSync(join(dir, 'tv', `${sha256}.js`), code);
  writeFileSync(file, JSON.stringify({ version, loader, sha256, size: code.length }, null, 2) + '\n');
  git(['add', '.nojekyll', 'tv'], dir);
  git(['-c', `user.name=${author.name}`, '-c', `user.email=${author.email}`, 'commit', '-q', '-m', `MyTv ${version} para la TV`], dir);
  // Lo que va a recibir la TV tiene que ser exactamente lo compilado (D-06): Git no debe haber tocado nada.
  const stored = spawnSync('git', ['show', `HEAD:tv/${sha256}.js`], { cwd: dir, maxBuffer: 64 * 1024 * 1024 }).stdout;
  if (createHash('sha256').update(stored).digest('hex') !== sha256) throw new Stop('El código guardado en gh-pages no coincide con el compilado.');
  git(['push', '-q', 'origin', `HEAD:refs/heads/${BRANCH}`], dir);
  return 'published';
}

// ---------- el comando ----------

function run(command, env = process.env) {
  // Sin entrada: lo que se escriba es la respuesta a la pregunta del paso 4, no para ellos.
  const r = spawnSync(command, { cwd: root, stdio: ['ignore', 'inherit', 'inherit'], shell: true, env });
  return r.status === 0;
}

async function waitPublic(version) {
  const shows = async (url, read) => {
    try {
      const res = await fetch(`${url}?${Date.now()}`, { headers: { 'User-Agent': 'MyTv-publish' } });
      return res.ok && read(await res.text()) === version;
    } catch {
      return false;
    }
  };
  const until = Date.now() + 10 * 60 * 1000;
  let tv = false;
  let windows = false;
  process.stdout.write('Esperando a que GitHub la enseñe');
  while (Date.now() < until) {
    tv = tv || (await shows(TV_URL, (t) => JSON.parse(t).version));
    windows = windows || (await shows(WINDOWS_URL, parseLatestYml));
    if (tv && windows) break;
    process.stdout.write('.');
    await new Promise((r) => setTimeout(r, 15000));
  }
  console.log('');
  if (tv && windows) console.log(`Publicada. Las dos direcciones ya enseñan la ${version}.`);
  else {
    console.log('Está publicada, pero GitHub aún no la enseña en todas partes. Míralo dentro de un rato:');
    if (!windows) console.log(`  Windows: ${WINDOWS_URL}`);
    if (!tv) console.log(`  TV:      ${TV_URL}`);
  }
}

async function main() {
  const token = process.env.GH_TOKEN || '';
  const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
  const done = { windows: false, tv: false };
  let work = null;
  let reached = false; // a partir del paso 5, al parar se dice en qué aparato ha quedado
  try {
    // 1
    const remote = git(['remote', 'get-url', 'origin']);
    const tag = git(['rev-parse', '--verify', '--quiet', `refs/tags/v${version}^{commit}`], root, { allowFail: true });
    const problems = preflight({
      version,
      clean: git(['status', '--porcelain']) === '',
      head: git(['rev-parse', 'HEAD']),
      tag,
      remoteTag: tag ? remoteTagCommit(remote, `v${version}`) : null,
      token,
      env: process.env,
    });
    if (problems.length) throw new Stop(problems.join('\n'));
    await checkAccess(token);

    // 2
    work = mkdtempSync(join(tmpdir(), 'mytv-gh-pages-'));
    const pages = join(work, 'rama');
    const { previous, windowsThis, windowsLatest } = await lookPublished({ remote, dir: pages, version, token });
    const plan = planPublish({ version, tv: previous, windowsThis, windowsLatest });
    if (plan.stop) throw new Stop(plan.stop);
    done.windows = !plan.windows;
    done.tv = !plan.tv;

    // 3
    if (!run('npm run package:webos')) throw new Stop('No se ha podido crear el paquete de la TV.');
    const installed = readFileSync(join(root, 'dist-webos', 'installed.js'), 'utf8');
    if (!installed.includes(`"version":"${version}"`)) throw new Stop(`El paquete de la TV no lleva la versión ${version}.`);
    const loader = loaderFingerprint(root);
    const code = readFileSync(join(root, 'dist-webos', 'app.js'));

    // 4
    console.log('\n' + summary({ version, loader, previous, windows: plan.windows, tv: plan.tv }) + '\n');
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    // Si la entrada se cierra sin respuesta, es un no.
    const answer = await new Promise((resolve) => {
      rl.on('close', () => resolve(''));
      rl.question('¿Publicar? (s/N) ').then(resolve, () => resolve(''));
    });
    rl.close();
    if (!confirmed(answer)) {
      console.log('No se ha publicado nada.');
      return;
    }
    reached = true;

    // 5
    if (plan.windows) {
      if (!run(`"${process.execPath}" tools/build.mjs --platform windows`)) throw new Stop('No se ha podido compilar para Windows.');
      const published = run('npx electron-builder --config windows/electron-builder.yml --publish always', { ...process.env, EP_GH_IGNORE_TIME: 'true' });
      if (!published || !(await windowsComplete(version, token))) {
        throw new Stop(`Windows no ha quedado completa: falta latest.yml en la versión v${version} de Releases.`);
      }
      done.windows = true;
    }

    // 6
    if (plan.tv) {
      const author = { name: git(['config', 'user.name']), email: git(['config', 'user.email']) };
      publishTv({ dir: pages, version, loader, code, author });
      done.tv = true;
    }

    // 7
    await waitPublic(version);
  } catch (error) {
    console.error('\n' + redact(error instanceof Stop ? error.message : (error && error.stack) || error, token));
    console.error(reached ? whereItIs(done) : 'No se ha publicado nada.');
    process.exitCode = 1;
  } finally {
    if (work) rmSync(work, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
