// Preparación guiada del servicio de cuentas (spec 004, FR-039). Uso: npm run service:setup
// (en PowerShell, si Windows bloquea los scripts: npm.cmd run service:setup).
// Se puede repetir sin estropear nada: solo crea lo que falta y solo cambia lo que se escriba.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WRANGLER = join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const CONFIG = join(root, 'service', 'wrangler.jsonc');
const ENV_FILE = join(root, '.env.local');
const DB_NAME = 'mytv-cuentas';

class Stop extends Error {}

// ---------- piezas sin efectos (tests/unit/service-setup.test.ts) ----------

/** Cambia o añade `name=value` sin tocar las demás líneas. */
export function setEnvLine(text, name, value) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const line = name + '=' + value;
  const re = new RegExp('^[ \\t]*' + name + '[ \\t]*=.*$', 'm');
  if (re.test(text)) return text.replace(re, () => line);
  return text + (text === '' || text.endsWith('\n') ? '' : eol) + line + eol;
}

/** Escribe el identificador de la base en wrangler.jsonc conservando los comentarios. */
export function setDatabaseId(text, id) {
  const re = /("database_id"\s*:\s*")[^"]*(")/;
  if (!re.test(text)) throw new Error('No se encuentra "database_id" en service/wrangler.jsonc');
  return text.replace(re, (_m, a, b) => a + id + b);
}

/** Correos separados por comas, en minúsculas y sin repetir. Null si alguno no parece un correo. */
export function parseEmails(text) {
  const list = text.split(',').map((s) => s.trim().toLowerCase()).filter((s) => s !== '');
  if (list.length === 0 || list.some((e) => !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(e))) return null;
  return Array.from(new Set(list));
}

// ---------- wrangler ----------

// Se ejecuta con Node directamente: en PowerShell, npx puede estar bloqueado.
function wrangler(args, opts = {}) {
  const r = spawnSync(process.execPath, [WRANGLER, ...args], {
    cwd: root,
    encoding: 'utf8',
    input: opts.input,
    stdio: opts.show ? 'inherit' : ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, WRANGLER_HIDE_BANNER: 'true', ...opts.env },
  });
  return { ok: r.status === 0, out: r.stdout || '', err: (r.stderr || '') + (r.stdout || '') };
}

function must(r, what) {
  if (!r.ok) throw new Stop(what + (r.err ? '\n\nCloudflare dice:\n' + r.err.trim() : ''));
  return r;
}

/** JSON de la salida, aunque wrangler escriba algún aviso antes. */
function parseJson(text) {
  const i = text.search(/^[[{]/m);
  return JSON.parse(i >= 0 ? text.slice(i) : text);
}

// ---------- preguntas ----------

function ask(question, hidden) {
  return new Promise((done, fail) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let answered = false;
    rl.question(question, (answer) => {
      answered = true;
      rl.close();
      if (hidden) process.stdout.write('\n');
      done(answer.trim());
    });
    // Lo que se pega no se ve en pantalla.
    if (hidden) rl._writeToOutput = () => {};
    rl.on('close', () => {
      if (!answered) fail(new Stop('Cancelado.'));
    });
  });
}

async function askUntil(question, parse, problem, hidden) {
  for (;;) {
    const value = parse(await ask(question, hidden));
    if (value !== null) return value;
    console.log('  ' + problem);
  }
}

const step = (n, text) => console.log('\n[' + n + '/7] ' + text);

// ---------- pasos ----------

function login() {
  if (wrangler(['whoami', '--json']).ok) return;
  console.log('Se abrirá el navegador: entra en Cloudflare y pulsa "Allow" (Permitir).');
  must(wrangler(['login'], { show: true }), 'No se ha podido entrar en Cloudflare.');
}

function findDatabase() {
  const r = must(wrangler(['d1', 'list', '--json']), 'No se han podido consultar las bases de datos.');
  return parseJson(r.out).filter((d) => d.name === DB_NAME)[0] || null;
}

function prepareDatabase() {
  let db = findDatabase();
  if (db) console.log('Ya existía.');
  else {
    must(wrangler(['d1', 'create', DB_NAME, '--location', 'weur'], { input: '' }), 'No se ha podido crear la base de datos.');
    db = findDatabase();
    if (!db) throw new Stop('La base de datos no aparece después de crearla. Espera un minuto y repite.');
    console.log('Creada.');
  }
  const before = readFileSync(CONFIG, 'utf8');
  const after = setDatabaseId(before, db.uuid);
  if (after !== before) writeFileSync(CONFIG, after);
  must(wrangler(['d1', 'execute', 'DB', '--remote', '--yes', '--file', join(root, 'service', 'schema.sql'), '--config', CONFIG]), 'No se han podido crear las tablas.');
}

/** Nombres de los secretos que ya tiene el servicio. */
function existingSecrets() {
  const r = wrangler(['secret', 'list', '--config', CONFIG]);
  if (r.ok) return parseJson(r.out).map((s) => s.name);
  // Solo "no existe" significa que no hay secretos. Con cualquier otro fallo hay que parar: generar
  // otros nuevos dejaría sin acceso a las cuentas que ya existen.
  if (/Worker "[^"]*" not found/i.test(r.err)) return [];
  throw new Stop('No se ha podido consultar el servicio.\n\nCloudflare dice:\n' + r.err.trim());
}

function countAccounts() {
  const r = must(
    wrangler(['d1', 'execute', 'DB', '--remote', '--json', '--command', 'SELECT COUNT(*) AS n FROM accounts', '--config', CONFIG]),
    'No se ha podido consultar la base de datos.',
  );
  return parseJson(r.out)[0].results[0].n;
}

/** Claves de cifrado que faltan. Nunca se sustituyen las que ya hay. */
async function newKeys(existing) {
  const keys = {};
  if (!existing.includes('PEPPER')) keys.PEPPER = randomBytes(32).toString('base64');
  if (!existing.includes('DATA_KEY')) keys.DATA_KEY = randomBytes(32).toString('base64');
  const names = Object.keys(keys);
  if (names.length === 0) {
    console.log('Ya existían. No se cambian.');
    return keys;
  }
  if (countAccounts() > 0) {
    throw new Stop(
      'Ya hay cuentas creadas, pero al servicio le falta ' + names.join(' y ') + '.\n' +
        'Recupera el valor de tu copia y ponlo con:\n' +
        names.map((n) => '  npx.cmd wrangler secret put ' + n + ' --config service/wrangler.jsonc').join('\n') +
        '\nGenerar otro dejaría sin acceso a esas cuentas.',
    );
  }
  console.log('\nGUARDA UNA COPIA AHORA, por ejemplo en el gestor de contraseñas del navegador.');
  console.log('No se pueden volver a ver. Si se pierden, habrá que recuperar las contraseñas y volver a enlazar la IPTV.');
  console.log('No las guardes en la carpeta del proyecto ni las envíes por chat o correo.\n');
  names.forEach((n) => console.log('  ' + n + ' = ' + keys[n]));
  await askUntil('\nCuando las hayas guardado, escribe "guardadas": ', (a) => (a.toLowerCase().replace(/"/g, '') === 'guardadas' ? true : null), 'Guárdalas primero y escribe guardadas.');
  return keys;
}

function deploy(vars) {
  const dir = mkdtempSync(join(tmpdir(), 'mytv-'));
  const file = join(dir, 'salida.ndjson');
  try {
    const args = ['deploy', '--config', CONFIG, '--keep-vars'];
    Object.keys(vars).forEach((k) => args.push('--var', k + ':' + vars[k]));
    // A la vista: la primera vez puede preguntar qué subdominio de workers.dev usar.
    must(wrangler(args, { show: true, env: { WRANGLER_OUTPUT_FILE_PATH: file } }), 'No se ha podido publicar el servicio.');
    const entries = readFileSync(file, 'utf8').split('\n').filter((l) => l.trim() !== '').map((l) => JSON.parse(l));
    const targets = entries.filter((e) => e.type === 'deploy').map((e) => e.targets || [])[0] || [];
    const url = targets.filter((t) => /^https:\/\/[^/]+\.workers\.dev$/.test(t))[0];
    if (!url) throw new Stop('El servicio se ha publicado, pero sin dirección workers.dev. Actívala en la web de Cloudflare y repite.');
    return url;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function main() {
  if (!existsSync(WRANGLER)) throw new Stop('Faltan las dependencias. Ejecuta antes: npm install (o npm.cmd install)');
  if (!process.stdin.isTTY) throw new Stop('Este asistente hace preguntas: ejecútalo en una terminal.');
  console.log('Preparación del servicio de cuentas de MyTv. Puedes parar con Ctrl+C y repetirlo cuando quieras.');

  step(1, 'Cuenta de Cloudflare');
  login();

  step(2, 'Base de datos');
  prepareDatabase();

  step(3, 'Claves de cifrado');
  const existing = existingSecrets();
  const secrets = await newKeys(existing);

  step(4, 'Correo de recuperación (Brevo)');
  const firstTime = !existing.includes('BREVO_API_KEY');
  const keep = firstTime ? '' : ' (Intro para dejar lo que hay)';
  const optional = (parse) => (a) => (a === '' && !firstTime ? '' : parse(a));
  const brevo = await askUntil('Clave API de Brevo; al pegarla no se verá' + keep + ': ', optional((a) => (/^xkeysib-\S+$/.test(a) ? a : null)), 'Debe empezar por xkeysib-', true);
  if (brevo) secrets.BREVO_API_KEY = brevo;
  const oneEmail = (a) => {
    const list = parseEmails(a);
    return list && list.length === 1 ? list[0] : null;
  };
  const vars = {};
  const from = await askUntil('Correo remitente, verificado en Brevo' + keep + ': ', optional(oneEmail), 'Escribe un solo correo.');
  if (from) vars.MAIL_FROM = from;

  step(5, 'Correos autorizados para crear una cuenta');
  if (!firstTime) console.log('Si escribes algo, sustituye a la lista completa.');
  const allowed = await askUntil('Correos, separados por comas' + keep + ': ', optional(parseEmails), 'Revisa los correos: alguno no es válido.');
  if (allowed) vars.ALLOWED_EMAILS = allowed.join(',');

  step(6, 'Publicar');
  const url = deploy(vars);
  if (Object.keys(secrets).length > 0) {
    must(wrangler(['secret', 'bulk', '--config', CONFIG], { input: JSON.stringify(secrets) }), 'No se han podido guardar los secretos. Repite el asistente: las claves de cifrado que has copiado no valen, se generarán otras.');
  }

  step(7, 'Dirección del servicio');
  writeFileSync(ENV_FILE, setEnvLine(existsSync(ENV_FILE) ? readFileSync(ENV_FILE, 'utf8') : '', 'MYTV_ACCOUNT_URL', url));
  console.log('Guardada en .env.local: ' + url);
  console.log('\nListo. El servicio está publicado.');
  console.log('Para autorizar o retirar un correo más adelante, edita ALLOWED_EMAILS en la web de Cloudflare.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error('\n' + (e instanceof Stop ? e.message : 'Fallo inesperado: ' + (e && e.message)));
    process.exit(1);
  });
}
