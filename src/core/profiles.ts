// Crear, editar y eliminar perfiles. Necesitan conexión: si el servicio no responde no se aplica nada (FR-030).
import { createProfile, deleteProfile, updateProfile } from './account-api';
import { getCurrentProfile, getMain, saveMain, setCurrentProfile } from './account-store';
import type { Profile, ProfileChange } from './account-types';
import { remove } from './storage';
import { syncWithin, withSession } from './sync';

const SYNC_MS = 5000;

/** Refleja en la copia local lo que el servicio ya ha guardado, por si la sincronización de después no llega. */
async function apply(change: (profiles: Profile[]) => Profile[]): Promise<void> {
  const main = getMain();
  if (main) saveMain({ ...main, profiles: change(main.profiles) });
  await syncWithin(SYNC_MS);
}

/** Devuelve el identificador del perfil nuevo. */
export async function addProfile(name: string, avatar: string | null = null): Promise<string> {
  const { id } = await withSession((token) => createProfile(token, { name, avatar }));
  await apply((list) => list.filter((p) => p.id !== id).concat([{ id, name, avatar }]));
  return id;
}

export async function editProfile(id: string, change: ProfileChange): Promise<void> {
  await withSession((token) => updateProfile(token, id, change));
  await apply((list) => list.map((p) => (p.id === id ? { ...p, ...change } : p)));
}

/** Si era el perfil en uso, deja de haber ninguno elegido. */
export async function removeProfile(id: string): Promise<void> {
  await withSession((token) => deleteProfile(token, id));
  remove('sort.' + id);
  if (getCurrentProfile() === id) setCurrentProfile(null);
  await apply((list) => list.filter((p) => p.id !== id));
}
