// Única operación de sincronización (research D-13) y fusión de las listas (D-11 y D-12).
import type { AccountIptv, Profile, SyncEntry, SyncResponse } from '../../src/core/account-types';
import { requireSession } from './auth';
import type { AccountRow } from './auth';
import { ApiError, json, readJson } from './common';
import type { Env } from './common';
import { readIptv } from './iptv';

/** Elementos que admite cada lista (data-model §1). */
const KEYS: Record<string, RegExp> = {
  fav: /^(movie|series|live):.{1,200}$/,
  progress: /^(movie|series):.{1,200}$/,
};

function isChange(c: any): boolean {
  return !!c && typeof c === 'object' && typeof c.profile === 'string'
    && typeof c.list === 'string' && Object.keys(KEYS).indexOf(c.list) >= 0
    && typeof c.key === 'string' && KEYS[c.list].test(c.key)
    && typeof c.data === 'object' && !Array.isArray(c.data)
    && Number.isSafeInteger(c.changedAt) && c.changedAt >= 0;
}

export async function sync(request: Request, env: Env): Promise<Response> {
  const session = await requireSession(request, env);
  const body = await readJson(request);
  const asked = body.library;
  const changes = body.changes;
  if (asked !== null && typeof asked !== 'string') throw new ApiError('INVALID', { field: 'library' });
  if (typeof body.since !== 'number' || !(body.since >= 0)) throw new ApiError('INVALID', { field: 'since' });
  if (!Array.isArray(changes) || !changes.every(isChange)) throw new ApiError('INVALID', { field: 'changes' });

  const now = Date.now();
  // Todo en una transacción: `rev` y los datos tienen que corresponderse, o se podría saltar un cambio hecho
  // entre dos lecturas. Los cambios solo valen para perfiles y bibliotecas de la cuenta: el resto se ignora.
  const write = changes.length === 0 ? [] : [
    env.DB.prepare('UPDATE accounts SET rev = rev + 1 WHERE id = ?1 AND EXISTS (SELECT 1 FROM libraries WHERE id = ?2 AND account_id = ?1)')
      .bind(session.id, asked),
    env.DB.prepare(
      `INSERT INTO entries (profile_id, library_id, list, item_key, data, changed_at, rev)
       SELECT p.id, l.id, json_extract(c.value, '$.list'), json_extract(c.value, '$.key'), json_extract(c.value, '$.data'),
         MIN(json_extract(c.value, '$.changedAt'), ?4), a.rev
       FROM json_each(?1) c
         JOIN accounts a ON a.id = ?2
         JOIN libraries l ON l.id = ?3 AND l.account_id = a.id
         JOIN profiles p ON p.id = json_extract(c.value, '$.profile') AND p.account_id = a.id
       WHERE true
       ON CONFLICT (profile_id, library_id, list, item_key)
         DO UPDATE SET data = excluded.data, changed_at = excluded.changed_at, rev = excluded.rev
         WHERE excluded.changed_at > entries.changed_at`,
    ).bind(JSON.stringify(changes), session.id, asked, now),
  ];
  const [accounts, libraries, profiles, entries] = (await env.DB.batch<any>([
    ...write,
    env.DB.prepare('SELECT * FROM accounts WHERE id = ?').bind(session.id),
    env.DB.prepare('SELECT id FROM libraries WHERE id = ? AND account_id = ?').bind(asked, session.id),
    env.DB.prepare('SELECT id, name, avatar FROM profiles WHERE account_id = ? ORDER BY created_at, id').bind(session.id),
    // Sin una biblioteca válida, se responde con la actual y desde el principio.
    env.DB.prepare(
      `SELECT e.profile_id, e.list, e.item_key, e.data, e.changed_at
       FROM accounts a
         LEFT JOIN libraries l ON l.id = ?2 AND l.account_id = a.id
         JOIN entries e ON e.library_id = COALESCE(l.id, a.library_id) AND e.rev > CASE WHEN l.id IS NULL THEN 0 ELSE ?3 END
       WHERE a.id = ?1 ORDER BY e.rev, e.profile_id, e.list, e.item_key`,
    ).bind(session.id, asked, body.since),
  ])).slice(write.length);
  const account = accounts.results[0] as AccountRow | undefined;
  if (!account) throw new ApiError('SESSION_REVOKED');

  const valid = libraries.results.length > 0;
  const since = valid ? body.since : 0;
  const response: SyncResponse = {
    now,
    rev: account.rev,
    email: account.email,
    library: valid ? (asked as string) : account.library_id,
    entries: entries.results.map((e: any): SyncEntry => ({
      profile: e.profile_id, list: e.list, key: e.item_key, data: e.data === null ? null : JSON.parse(e.data), changedAt: e.changed_at,
    })),
  };
  if (account.iptv_rev > since) {
    const iptv = await readIptv(env, account);
    response.iptv = iptv && account.library_id ? ({ ...iptv, library: account.library_id } as AccountIptv) : null;
  }
  if (account.profiles_rev > since) response.profiles = profiles.results as Profile[];
  return json(response);
}
