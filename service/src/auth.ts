// Cuentas y sesiones de los dispositivos (research D-04 a D-06).
import { ApiError, json, noContent, readJson } from './common';
import type { Env } from './common';
import { hashPassword, randomToken, sha256, verifyPassword } from './crypto';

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
