// Cuentas y sesiones de los dispositivos (research D-04 a D-06).
import { ApiError, json, noContent, readJson, readText } from './common';
import type { Env } from './common';
import { hashPassword, randomToken, sha256, verifyPassword } from './crypto';
import { sendResetMail } from './mail';
import { readLang, resetForm, resetMessage } from './reset-page';

/** Fila de `accounts` (data-model §1). */
export interface AccountRow {
  id: string;
  email: string;
  pass_hash: string;
  pass_salt: string;
  pass_iter: number;
  fails: number;
  locked_until: number | null;
  iptv_enc: string | null;
  library_id: string | null;
  rev: number;
  iptv_rev: number;
  profiles_rev: number;
  reset_hash: string | null;
  reset_expires: number | null;
  reset_sent_at: number | null;
}

/** Abre una sesión sin caducidad. Solo se guarda la huella: el código lo tiene únicamente el dispositivo. */
export async function createSession(env: Env, accountId: string): Promise<string> {
  const token = randomToken();
  await env.DB.prepare('INSERT INTO sessions (token_hash, account_id) VALUES (?, ?)').bind(await sha256(token), accountId).run();
  return token;
}

/** Huella de la sesión que hace la petición, o null si no trae ninguna. */
export async function sessionHash(request: Request): Promise<string | null> {
  const m = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('Authorization') || '');
  return m ? sha256(m[1]) : null;
}

/** Cuenta de la petición. Sale SIEMPRE de aquí, nunca de lo que envía la app (FR-035). */
export async function requireSession(request: Request, env: Env): Promise<AccountRow> {
  const hash = await sessionHash(request);
  const account = hash
    ? await env.DB.prepare('SELECT a.* FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ?').bind(hash).first<AccountRow>()
    : null;
  if (!account) throw new ApiError('SESSION_REVOKED');
  return account;
}

// ---------- alta, entrada y cierre de sesión ----------

const MIN_PASSWORD = 8;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60000;

const normalizeEmail = (text: string): string => text.trim().toLowerCase();

function readEmail(body: Record<string, unknown>): string {
  const email = typeof body.email === 'string' ? normalizeEmail(body.email) : '';
  if (!/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(email)) throw new ApiError('INVALID', { field: 'email' });
  return email;
}

function readPassword(body: Record<string, unknown>, field: string, min: number): string {
  const password = body[field];
  if (typeof password !== 'string' || password.length < min) throw new ApiError('INVALID', { field });
  return password;
}

function findByEmail(env: Env, email: string): Promise<AccountRow | null> {
  return env.DB.prepare('SELECT * FROM accounts WHERE email = ?').bind(email).first<AccountRow>();
}

/**
 * Comprueba la contraseña de MAIN con el bloqueo tras 5 fallos (D-06). Lanza WRONG_PASSWORD o LOCKED.
 * El intento se apunta ANTES de comprobarlo: así muchos a la vez no se saltan el límite.
 */
export async function checkPassword(env: Env, account: AccountRow, password: string): Promise<void> {
  const now = Date.now();
  const attempt = await env.DB.prepare(
    `UPDATE accounts SET
       fails = CASE WHEN locked_until IS NULL THEN fails + 1 ELSE 1 END,
       locked_until = CASE WHEN locked_until IS NULL AND fails + 1 >= ${MAX_FAILS} THEN ?1 ELSE NULL END
     WHERE id = ?2 AND (locked_until IS NULL OR locked_until <= ?3)
     RETURNING locked_until`,
  ).bind(now + LOCK_MS, account.id, now).first<{ locked_until: number | null }>();
  if (attempt && (await verifyPassword(env, password, account))) {
    await env.DB.prepare('UPDATE accounts SET fails = 0, locked_until = NULL WHERE id = ?').bind(account.id).run();
    return;
  }
  if (attempt && attempt.locked_until === null) throw new ApiError('WRONG_PASSWORD');
  const row = attempt || (await env.DB.prepare('SELECT locked_until FROM accounts WHERE id = ?').bind(account.id).first<{ locked_until: number | null }>());
  const left = ((row && row.locked_until) || now) - now;
  throw new ApiError('LOCKED', { retryAfterSec: Math.max(1, Math.ceil(left / 1000)) });
}

export async function signup(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const email = readEmail(body);
  const password = readPassword(body, 'password', MIN_PASSWORD);
  if (await findByEmail(env, email)) throw new ApiError('EMAIL_TAKEN');
  if ((env.ALLOWED_EMAILS || '').split(',').map(normalizeEmail).indexOf(email) < 0) throw new ApiError('EMAIL_NOT_ALLOWED');
  const id = crypto.randomUUID();
  const p = await hashPassword(env, password);
  const r = await env.DB.prepare(
    'INSERT INTO accounts (id, email, pass_hash, pass_salt, pass_iter) VALUES (?, ?, ?, ?, ?) ON CONFLICT (email) DO NOTHING',
  ).bind(id, email, p.pass_hash, p.pass_salt, p.pass_iter).run();
  if (r.meta.changes === 0) throw new ApiError('EMAIL_TAKEN'); // otro dispositivo la creó a la vez
  return json({ token: await createSession(env, id) }, 201);
}

export async function login(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const email = readEmail(body);
  const password = readPassword(body, 'password', 1);
  const account = await findByEmail(env, email);
  if (!account) throw new ApiError('NO_ACCOUNT');
  await checkPassword(env, account, password);
  return json({ token: await createSession(env, account.id) });
}

export async function logout(request: Request, env: Env): Promise<Response> {
  await requireSession(request, env);
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sessionHash(request)).run();
  return noContent();
}

// ---------- contraseña ----------

/** La app la pide antes de cambiar de IPTV (FR-014). */
export async function verify(request: Request, env: Env): Promise<Response> {
  const account = await requireSession(request, env);
  const password = readPassword(await readJson(request), 'password', 1);
  await checkPassword(env, account, password);
  return noContent();
}

/** Cierra las demás sesiones de la cuenta; la que hace la petición sigue (FR-008). */
export async function change(request: Request, env: Env): Promise<Response> {
  const account = await requireSession(request, env);
  const body = await readJson(request);
  const current = readPassword(body, 'current', 1);
  const next = readPassword(body, 'next', MIN_PASSWORD);
  await checkPassword(env, account, current);
  const p = await hashPassword(env, next);
  // Solo si nadie la ha cambiado mientras tanto: entonces esta sesión ya se ha cerrado.
  const results = await env.DB.batch([
    env.DB.prepare(
      `DELETE FROM sessions WHERE account_id = ?1 AND token_hash <> ?2
         AND EXISTS (SELECT 1 FROM accounts WHERE id = ?1 AND pass_hash = ?3)`,
    ).bind(account.id, await sessionHash(request), account.pass_hash),
    env.DB.prepare(
      `UPDATE accounts SET pass_hash = ?1, pass_salt = ?2, pass_iter = ?3, reset_hash = NULL, reset_expires = NULL
       WHERE id = ?4 AND pass_hash = ?5`,
    ).bind(p.pass_hash, p.pass_salt, p.pass_iter, account.id, account.pass_hash),
  ]);
  if (results[1].meta.changes === 0) throw new ApiError('SESSION_REVOKED');
  return noContent();
}

// ---------- recuperación (research D-03) ----------

const RESET_MS = 60 * 60000;
const RESEND_MS = 60000;

/** Envía un enlace para poner otra contraseña. De él solo se guarda la huella. */
export async function forgot(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const account = await findByEmail(env, readEmail(body));
  if (!account) throw new ApiError('NO_ACCOUNT');
  const lang = readLang(body.lang);
  const token = randomToken();
  const hash = await sha256(token);
  const now = Date.now();
  // El enlace nuevo anula el anterior. Si se envió otro hace menos de 1 minuto, se responde que sí sin repetirlo.
  const r = await env.DB.prepare(
    `UPDATE accounts SET reset_hash = ?1, reset_expires = ?2, reset_sent_at = ?3
     WHERE id = ?4 AND (reset_sent_at IS NULL OR reset_sent_at <= ?5)`,
  ).bind(hash, now + RESET_MS, now, account.id, now - RESEND_MS).run();
  if (r.meta.changes === 0) return noContent();
  try {
    await sendResetMail(env, account.email, `${new URL(request.url).origin}/reset?token=${token}&lang=${lang}`, lang);
  } catch (e) {
    // No ha salido: vuelve a valer el enlace anterior y se puede repetir sin esperar.
    await env.DB.prepare('UPDATE accounts SET reset_hash = ?, reset_expires = ?, reset_sent_at = ? WHERE id = ? AND reset_hash = ?')
      .bind(account.reset_hash, account.reset_expires, account.reset_sent_at, account.id, hash).run();
    throw e;
  }
  return noContent();
}

async function validReset(env: Env, hash: string): Promise<boolean> {
  return !!(await env.DB.prepare('SELECT id FROM accounts WHERE reset_hash = ? AND reset_expires > ?').bind(hash, Date.now()).first());
}

/** Abrir el enlace no lo gasta: algunos programas de correo los abren por su cuenta. */
export async function resetPage(request: Request, env: Env): Promise<Response> {
  const q = new URL(request.url).searchParams;
  const lang = readLang(q.get('lang'));
  const token = q.get('token') || '';
  return (await validReset(env, await sha256(token))) ? resetForm(lang, token) : resetMessage(lang, 'badLink');
}

/** Guarda la contraseña nueva, gasta el enlace, cierra todas las sesiones y levanta el bloqueo. */
export async function resetPassword(request: Request, env: Env): Promise<Response> {
  const form = new URLSearchParams(await readText(request));
  const lang = readLang(form.get('lang'));
  const token = form.get('token') || '';
  const password = form.get('password') || '';
  const hash = await sha256(token);
  if (!(await validReset(env, hash))) return resetMessage(lang, 'badLink');
  if (password.length < MIN_PASSWORD) return resetForm(lang, token, 'shortPassword');
  if (password !== form.get('repeat')) return resetForm(lang, token, 'mismatch');
  const p = await hashPassword(env, password);
  const now = Date.now();
  const results = await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE account_id = (SELECT id FROM accounts WHERE reset_hash = ? AND reset_expires > ?)').bind(hash, now),
    env.DB.prepare(
      `UPDATE accounts SET pass_hash = ?1, pass_salt = ?2, pass_iter = ?3, fails = 0, locked_until = NULL, reset_hash = NULL, reset_expires = NULL
       WHERE reset_hash = ?4 AND reset_expires > ?5`,
    ).bind(p.pass_hash, p.pass_salt, p.pass_iter, hash, now),
  ]);
  return resetMessage(lang, results[1].meta.changes > 0 ? 'done' : 'badLink');
}
