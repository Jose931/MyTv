// Perfiles de la cuenta (contracts/servicio-cuentas.md §4). El máximo de 5 y el mínimo de 1 van dentro de
// cada instrucción: así dos dispositivos a la vez no pueden saltárselos.
import { isAvatar, MAX_PROFILES, profileName } from '../../src/core/account-types';
import { requireSession } from './auth';
import { ApiError, json, noContent, readJson } from './common';
import type { D1Statement, Env } from './common';

function readName(body: Record<string, unknown>): string {
  const name = profileName(body.name);
  if (name === null) throw new ApiError('INVALID', { field: 'name' });
  return name;
}

/** `undefined` si no se envía: entonces no cambia. */
function readAvatar(body: Record<string, unknown>): string | null | undefined {
  const { avatar } = body;
  if (avatar === undefined || avatar === null || isAvatar(avatar)) return avatar;
  throw new ApiError('INVALID', { field: 'avatar' });
}

/** Anota el cambio para los demás dispositivos, solo si se cumple `condition`. */
function touch(env: Env, accountId: string, condition: string, ...values: unknown[]): D1Statement {
  return env.DB.prepare('UPDATE accounts SET rev = rev + 1, profiles_rev = rev + 1 WHERE id = ?1 AND ' + condition).bind(accountId, ...values);
}

async function exists(env: Env, accountId: string, id: string): Promise<boolean> {
  return !!(await env.DB.prepare('SELECT 1 AS n FROM profiles WHERE id = ? AND account_id = ?').bind(id, accountId).first());
}

export async function createProfile(request: Request, env: Env): Promise<Response> {
  const account = await requireSession(request, env);
  const body = await readJson(request);
  const name = readName(body);
  const avatar = readAvatar(body) || null;
  const key = name.toLowerCase();
  const id = crypto.randomUUID();
  const [created] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO profiles (id, account_id, name, name_key, created_at, avatar)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE (SELECT COUNT(*) FROM profiles WHERE account_id = ?2) < ${MAX_PROFILES}
       ON CONFLICT (account_id, name_key) DO NOTHING`,
    ).bind(id, account.id, name, key, Date.now(), avatar),
    touch(env, account.id, 'EXISTS (SELECT 1 FROM profiles WHERE id = ?2)', id),
  ]);
  if (created.meta.changes > 0) return json({ id }, 201);
  const same = await env.DB.prepare('SELECT 1 AS n FROM profiles WHERE account_id = ? AND name_key = ?').bind(account.id, key).first();
  throw new ApiError(same ? 'NAME_TAKEN' : 'MAX_PROFILES');
}

export async function updateProfile(request: Request, env: Env, [id]: string[]): Promise<Response> {
  const account = await requireSession(request, env);
  const body = await readJson(request);
  const avatar = readAvatar(body);
  // El nombre solo puede faltar si se cambia el avatar.
  const name = body.name === undefined && avatar !== undefined ? null : readName(body);
  const [updated] = await env.DB.batch([
    // OR IGNORE: si otro perfil ya usa el nombre, no cambia nada.
    env.DB.prepare(
      `UPDATE OR IGNORE profiles
       SET name = COALESCE(?1, name), name_key = COALESCE(?2, name_key), avatar = CASE WHEN ?3 THEN ?4 ELSE avatar END
       WHERE id = ?5 AND account_id = ?6`,
    ).bind(name, name && name.toLowerCase(), avatar === undefined ? 0 : 1, avatar || null, id, account.id),
    touch(env, account.id, 'EXISTS (SELECT 1 FROM profiles WHERE id = ?2 AND account_id = ?1 AND name = COALESCE(?3, name))', id, name),
  ]);
  if (updated.meta.changes > 0) return noContent();
  throw new ApiError((await exists(env, account.id, id)) ? 'NAME_TAKEN' : 'PROFILE_GONE');
}

/** Al borrar el perfil, la base borra también sus listas de todas las bibliotecas (ON DELETE CASCADE). */
export async function deleteProfile(request: Request, env: Env, [id]: string[]): Promise<Response> {
  const account = await requireSession(request, env);
  const others = 'EXISTS (SELECT 1 FROM profiles WHERE account_id = ?1 AND id <> ?2)';
  const [, deleted] = await env.DB.batch([
    touch(env, account.id, 'EXISTS (SELECT 1 FROM profiles WHERE id = ?2 AND account_id = ?1) AND ' + others, id),
    env.DB.prepare('DELETE FROM profiles WHERE account_id = ?1 AND id = ?2 AND ' + others).bind(account.id, id),
  ]);
  if (deleted.meta.changes > 0) return noContent();
  throw new ApiError((await exists(env, account.id, id)) ? 'LAST_PROFILE' : 'PROFILE_GONE');
}
