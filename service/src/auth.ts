// Cuentas y sesiones de los dispositivos (research D-04 a D-06).
import { ApiError } from './common';
import type { Env } from './common';
import { randomToken, sha256 } from './crypto';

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
