// Enlace de la IPTV y bibliotecas de listas (research D-08 y D-14).
import { requireSession } from './auth';
import type { AccountRow } from './auth';
import { ApiError, noContent, readJson } from './common';
import type { D1Statement, Env } from './common';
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

/** La IPTV pasa a usar la biblioteca que ya le correspondía o, si no tenía, una vacía. */
function link(env: Env, account: AccountRow, key: string, enc: string): D1Statement[] {
  return [
    env.DB.prepare(
      `INSERT OR IGNORE INTO libraries (id, account_id, iptv_key)
       SELECT ?1, id, ?2 FROM accounts WHERE id = ?3 AND library_id IS ?4`,
    ).bind(crypto.randomUUID(), key, account.id, account.library_id),
    env.DB.prepare(
      `UPDATE accounts SET iptv_enc = ?1, rev = rev + 1, iptv_rev = rev + 1,
         library_id = (SELECT id FROM libraries WHERE account_id = ?2 AND iptv_key = ?3)
       WHERE id = ?2 AND library_id IS ?4`,
    ).bind(enc, account.id, key, account.library_id),
  ];
}

/**
 * Es el mismo proveedor: la biblioteca actual pasa a ser la de la IPTV nueva. Si esta ya tenía otra, se
 * mezclan con la regla de D-11 y la otra se elimina. Lo que se mueve lleva el `rev` nuevo, para que llegue a
 * los demás dispositivos.
 */
function keepLibrary(env: Env, account: AccountRow, key: string, enc: string): D1Statement[] {
  const current = 'EXISTS (SELECT 1 FROM accounts WHERE id = ?1 AND library_id = ?2)';
  return [
    env.DB.prepare(
      `INSERT INTO entries (profile_id, library_id, list, item_key, data, changed_at, rev)
       SELECT e.profile_id, a.library_id, e.list, e.item_key, e.data, e.changed_at, a.rev + 1
       FROM accounts a
         JOIN libraries l ON l.account_id = a.id AND l.iptv_key = ?3 AND l.id <> a.library_id
         JOIN entries e ON e.library_id = l.id
       WHERE a.id = ?1 AND a.library_id = ?2
       ON CONFLICT (profile_id, library_id, list, item_key)
         DO UPDATE SET data = excluded.data, changed_at = excluded.changed_at, rev = excluded.rev
         WHERE excluded.changed_at > entries.changed_at`,
    ).bind(account.id, account.library_id, key),
    env.DB.prepare(`DELETE FROM libraries WHERE account_id = ?1 AND id <> ?2 AND iptv_key = ?3 AND ${current}`)
      .bind(account.id, account.library_id, key),
    env.DB.prepare(`UPDATE libraries SET iptv_key = ?3 WHERE id = ?2 AND ${current}`).bind(account.id, account.library_id, key),
    env.DB.prepare('UPDATE accounts SET iptv_enc = ?3, rev = rev + 1, iptv_rev = rev + 1 WHERE id = ?1 AND library_id = ?2')
      .bind(account.id, account.library_id, enc),
  ];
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
  const same = body.sameProvider;
  if (same !== undefined && typeof same !== 'boolean') throw new ApiError('INVALID', { field: 'sameProvider' });
  const key = await iptvKey(env, data.server, data.username);
  const enc = await encryptJson(env, data);

  // Si otro dispositivo cambia la IPTV entre la lectura y el guardado, se vuelve a mirar la situación.
  for (let i = 0; i < 5; i++) {
    const account = await env.DB.prepare('SELECT * FROM accounts WHERE id = ?').bind(session.id).first<AccountRow>();
    if (!account) throw new ApiError('SESSION_REVOKED');
    const unchanged = account.library_id === null
      || !!(await env.DB.prepare('SELECT id FROM libraries WHERE id = ? AND iptv_key = ?').bind(account.library_id, key).first());
    if (!unchanged && same === undefined) throw new ApiError('ASK_PROVIDER');
    const results = await env.DB.batch((!unchanged && same ? keepLibrary : link)(env, account, key, enc));
    if (results[results.length - 1].meta.changes > 0) return noContent();
  }
  throw new Error('La IPTV no deja de cambiar');
}
