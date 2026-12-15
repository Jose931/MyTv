// Única operación de sincronización (research D-13).
import type { Profile, SyncResponse } from '../../src/core/account-types';
import { requireSession } from './auth';
import type { AccountRow } from './auth';
import { ApiError, json, readJson } from './common';
import type { Env } from './common';
import { readIptv } from './iptv';

export async function sync(request: Request, env: Env): Promise<Response> {
  const session = await requireSession(request, env);
  const body = await readJson(request);
  const asked = body.library;
  if (asked !== null && typeof asked !== 'string') throw new ApiError('INVALID', { field: 'library' });
  if (typeof body.since !== 'number' || !(body.since >= 0)) throw new ApiError('INVALID', { field: 'since' });

  // `rev` y los datos se leen juntos: si no, se podría saltar un cambio hecho entre dos lecturas.
  const [accounts, libraries, profiles] = await env.DB.batch<any>([
    env.DB.prepare('SELECT * FROM accounts WHERE id = ?').bind(session.id),
    env.DB.prepare('SELECT id FROM libraries WHERE id = ? AND account_id = ?').bind(asked, session.id),
    env.DB.prepare('SELECT id, name, avatar FROM profiles WHERE account_id = ? ORDER BY created_at, id').bind(session.id),
  ]);
  const account = accounts.results[0] as AccountRow | undefined;
  if (!account) throw new ApiError('SESSION_REVOKED');

  // Sin una biblioteca válida, se responde con la actual y desde el principio.
  const valid = libraries.results.length > 0;
  const since = valid ? body.since : 0;
  const response: SyncResponse = {
    now: Date.now(),
    rev: account.rev,
    email: account.email,
    library: valid ? (asked as string) : account.library_id,
    entries: [],
  };
  if (account.iptv_rev > since) {
    const iptv = await readIptv(env, account);
    response.iptv = iptv && account.library_id ? { ...iptv, library: account.library_id } : null;
  }
  if (account.profiles_rev > since) response.profiles = profiles.results as Profile[];
  return json(response);
}
