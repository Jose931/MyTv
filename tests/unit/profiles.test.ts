import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ sync: vi.fn(), createProfile: vi.fn(), updateProfile: vi.fn(), deleteProfile: vi.fn() }));
vi.mock('../../src/core/account-api', async (original) => ({ ...(await original<object>()), ...api }));
const dialogs = vi.hoisted(() => ({ showDialog: vi.fn(), confirm: vi.fn() }));
vi.mock('../../src/app/components/Dialog', () => dialogs);

import { checkProfile } from '../../src/app/nav/account';
import { router } from '../../src/app/nav/router';
import { AccountError } from '../../src/core/account-api';
import { getCurrentProfile, getMain, saveMain, setCurrentProfile } from '../../src/core/account-store';
import { profileName } from '../../src/core/account-types';
import { addProfile, editProfile, removeProfile } from '../../src/core/profiles';
import { getSortOrder, setSortOrder } from '../../src/core/sort';

const PHOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const ana = { id: 'p1', name: 'Ana', avatar: null };
const luis = { id: 'p2', name: 'Luis', avatar: null };
const setProfiles = (profiles: Array<typeof ana>) =>
  saveMain({ email: 'a@b.c', token: 't', clockOffset: 0, rev: 5, library: 'L1', iptv: null, profiles });
const names = () => getMain()!.profiles.map((p) => p.name);

beforeEach(() => {
  const data = new Map<string, string>();
  (globalThis as any).window = globalThis;
  (globalThis as any).localStorage = {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
  };
  Object.values(api).forEach((f) => f.mockReset());
  api.sync.mockRejectedValue(new AccountError('OFFLINE')); // la sincronización de después no llega
  api.updateProfile.mockResolvedValue(undefined);
  api.deleteProfile.mockResolvedValue(undefined);
  dialogs.showDialog.mockReset();
  setProfiles([ana, luis]);
  setCurrentProfile('p1');
  router.resetTo('Home');
});

describe('profileName (FR-019)', () => {
  it('quita los espacios de alrededor y admite de 1 a 20 caracteres', () => {
    expect(profileName('  Ana ')).toBe('Ana');
    expect(profileName('a'.repeat(20))).toBe('a'.repeat(20));
    expect(profileName('👪'.repeat(20))).toBe('👪'.repeat(20));
    for (const bad of ['', '   ', 'a'.repeat(21), null, undefined, 7]) expect(profileName(bad)).toBeNull();
  });
});

describe('cambios en los perfiles', () => {
  it('guardado en el servicio: la copia local lo refleja aunque no se pueda sincronizar después', async () => {
    api.createProfile.mockResolvedValue({ id: 'p3' });
    expect(await addProfile('Eva')).toBe('p3');
    await editProfile('p2', { name: 'Luisa' });
    expect(names()).toEqual(['Ana', 'Luisa', 'Eva']);
    await removeProfile('p2');
    expect(names()).toEqual(['Ana', 'Eva']);
    expect(getCurrentProfile()).toBe('p1');
  });

  it('avatar: se envía solo lo que cambia y la copia local lo refleja', async () => {
    const avatars = () => getMain()!.profiles.map((p) => p.avatar);
    api.createProfile.mockResolvedValue({ id: 'p3' });
    await addProfile('Eva', PHOTO);
    expect(api.createProfile).toHaveBeenLastCalledWith('t', { name: 'Eva', avatar: PHOTO });
    await editProfile('p1', { avatar: PHOTO });
    expect(api.updateProfile).toHaveBeenLastCalledWith('t', 'p1', { avatar: PHOTO });
    await editProfile('p1', { name: 'Ana María' });
    expect(avatars()).toEqual([PHOTO, null, PHOTO]);
    await editProfile('p1', { avatar: null });
    expect(avatars()).toEqual([null, null, PHOTO]);
    expect(names()).toEqual(['Ana María', 'Luis', 'Eva']);
  });

  it('eliminar un perfil borra su orden elegido y deja el de los demás (spec 007)', async () => {
    setSortOrder('p1', 'rating');
    setSortOrder('p2', 'name');
    await removeProfile('p1');
    expect(getSortOrder('p1')).toBe('default');
    expect(getSortOrder('p2')).toBe('name');
  });

  it('si el servicio no responde, el orden del perfil se queda', async () => {
    setSortOrder('p1', 'rating');
    api.deleteProfile.mockRejectedValue(new AccountError('OFFLINE'));
    await expect(removeProfile('p1')).rejects.toBeInstanceOf(AccountError);
    expect(getSortOrder('p1')).toBe('rating');
  });

  it('eliminar el perfil en uso deja sin perfil elegido', async () => {
    await removeProfile('p1');
    expect(getCurrentProfile()).toBeNull();
  });

  it('FR-030: sin conexión no se aplica nada', async () => {
    const offline = new AccountError('OFFLINE');
    for (const f of [api.createProfile, api.updateProfile, api.deleteProfile]) f.mockRejectedValue(offline);
    for (const change of [() => addProfile('Eva'), () => editProfile('p1', { name: 'Eva', avatar: PHOTO }), () => removeProfile('p1')]) {
      await expect(change()).rejects.toBe(offline);
    }
    expect(getMain()!.profiles).toEqual([ana, luis]);
    expect(getCurrentProfile()).toBe('p1');
  });
});

describe('checkProfile: el perfil en uso se elimina desde otro dispositivo', () => {
  it('si sigue existiendo, o no hay ninguno elegido, no hace nada', () => {
    checkProfile();
    setCurrentProfile(null);
    setProfiles([luis]);
    checkProfile();
    expect(router.current()!.name).toBe('Home');
    expect(dialogs.showDialog).not.toHaveBeenCalled();
  });

  it('avisa y vuelve a la elección de perfil', () => {
    setProfiles([luis]);
    checkProfile();
    expect(getCurrentProfile()).toBeNull();
    expect([router.current()!.name, router.depth()]).toEqual(['Profiles', 1]);
    expect(dialogs.showDialog).toHaveBeenCalledTimes(1);
  });

  it('durante una reproducción espera a salir de ella, y avisa una sola vez', () => {
    router.push('Player');
    setProfiles([luis]);
    checkProfile();
    checkProfile();
    expect(router.current()!.name).toBe('Player');
    expect(dialogs.showDialog).not.toHaveBeenCalled();
    router.back();
    expect([router.current()!.name, router.depth()]).toEqual(['Profiles', 1]);
    expect(dialogs.showDialog).toHaveBeenCalledTimes(1);
  });
});
