// Enlace de la IPTV y bibliotecas de listas (research D-08 y D-14).
import { requireSession } from './auth';
import type { AccountRow } from './auth';
import { ApiError, noContent, readJson } from './common';
import type { Env } from './common';
import { decryptJson, encryptJson, iptvKey } from './crypto';

export interface IptvData {
  server: string;
  username: string;
  password: string;
}

/** Datos de la IPTV enlazada, o null si no hay ninguna. */
export async function readIptv(env: Env, account: AccountRow): Promise<IptvData | null> {
  return account.iptv_enc ? decryptJson<IptvData>(env, account.iptv_enc) : null;
}

function readText(body: Record<string, unknown>, field: keyof IptvData, re: RegExp): string {
  const value = body[field];
  if (typeof value !== 'string' || !re.test(value)) throw new ApiError('INVALID', { field });
  return value;
}

/** La app ya ha comprobado los datos con el proveedor (FR-013) y envía el servidor normalizado. */
export async function putIptv(request: Request, env: Env): Promise<Response> {
  const session = await requireSession(request, env);
  const body = await readJson(request);
  const data: IptvData = {
    server: readText(body, 'server', /^https?:\/\/\S+$/),
    username: readText(body, 'username', /\S/),
    password: readText(body, 'password', /\S/),
  };
  const key = await iptvKey(env, data.server, data.username);
  const enc = await encryptJson(env, data);

  // Si otro dispositivo cambia la IPTV entre la lectura y el guardado, se vuelve a mirar la situación.
  for (let i = 0; i < 5; i++) {
    const account = await env.DB.prepare('SELECT * FROM accounts WHERE id = ?').bind(session.id).first<AccountRow>();
    if (!account) throw new ApiError('SESSION_REVOKED');
    if (account.library_id !== null) {
      const same = await env.DB.prepare('SELECT id FROM libraries WHERE id = ? AND iptv_key = ?').bind(account.library_id, key).first();
      if (!same) throw new ApiError('ASK_PROVIDER');
    }
    const saved = (await env.DB.batch([
      env.DB.prepare(
        `INSERT OR IGNORE INTO libraries (id, account_id, iptv_key)
         SELECT ?1, id, ?2 FROM accounts WHERE id = ?3 AND library_id IS ?4`,
      ).bind(crypto.randomUUID(), key, account.id, account.library_id),
      env.DB.prepare(
        `UPDATE accounts SET iptv_enc = ?1, rev = rev + 1, iptv_rev = rev + 1,
           library_id = (SELECT id FROM libraries WHERE account_id = ?2 AND iptv_key = ?3)
         WHERE id = ?2 AND library_id IS ?4`,
      ).bind(enc, account.id, key, account.library_id),
    ]))[1];
    if (saved.meta.changes > 0) return noContent();
  }
  throw new Error('La IPTV no deja de cambiar');
}
