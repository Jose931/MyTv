import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ sync: vi.fn(), verify: vi.fn(), showError: vi.fn(), confirm: vi.fn(), logout: vi.fn() }));
vi.mock('../../src/core/sync', () => ({ syncNow: m.sync, syncWithin: m.sync }));
vi.mock('../../src/core/session', async (original) => ({ ...(await original<object>()), verifyIptv: m.verify }));
vi.mock('../../src/core/catalog', () => ({ clearCatalog: () => Promise.resolve() }));
vi.mock('../../src/core/account-api', async (original) => ({ ...(await original<object>()), logout: m.logout }));
vi.mock('../../src/app/components/ErrorDialog', () => ({ showError: m.showError }));
vi.mock('../../src/app/components/Dialog', () => ({ confirm: m.confirm, showDialog: vi.fn() }));
vi.mock('../../src/platform', () => ({ getPlatform: () => ({}) }));

import { handleAccountInvalid, signOut } from '../../src/app/nav/account';
import { iptvDraft } from '../../src/app/nav/drafts';
import { router } from '../../src/app/nav/router';
import { getMain, saveMain, setCurrentProfile, signOutLocal } from '../../src/core/account-store';
import { AppError } from '../../src/core/errors';
import { t } from '../../src/core/i18n';
import { pendingChanges, setEntry } from '../../src/core/lists';
import { getSession, makeAccountId, saveSession } from '../../src/core/session';
import type { Session } from '../../src/core/session';

const old = { server: 'http://a', username: 'u', password: 'p' };
const fresh = { server: 'http://b', username: 'v', password: 'q' };
const session = (d: typeof old): Session => ({
  ...d, accountId: makeAccountId(d.server, d.username), expiresAt: null, status: 'active', maxConnections: 1, liveFormat: 'ts',
});
const screen = () => router.current()!.name;
const link = (d: typeof old) => saveMain({ ...getMain()!, iptv: { ...d, library: 'L1' } });
const settle = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  const data = new Map<string, string>();
  (globalThis as any).window = globalThis;
  (globalThis as any).localStorage = {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    key: (i: number) => Array.from(data.keys())[i] ?? null,
    get length() {
      return data.size;
    },
  };
  Object.values(m).forEach((f) => f.mockReset());
  m.sync.mockResolvedValue('ok');
  m.logout.mockResolvedValue(undefined);
  saveMain({ email: 'ana@casa.test', token: 't', clockOffset: 0, rev: 5, library: 'L1', iptv: { ...old, library: 'L1' }, profiles: [{ id: 'p1', name: 'Ana', avatar: null }] });
  saveSession(session(old));
  setCurrentProfile('p1');
  router.resetTo('Home');
});

/** Cierra el aviso, para que el siguiente caso empiece libre. */
const accept = () => m.showError.mock.calls[m.showError.mock.calls.length - 1][0].onAccept();

describe('IPTV caducada o rechazada (FR-015)', () => {
  it('la cuenta tiene los mismos datos → motivo y acceso con servidor y usuario escritos', async () => {
    const exp = new Date(2026, 11, 1, 12).getTime();
    handleAccountInvalid('expired', exp);
    await settle();
    expect(m.verify).not.toHaveBeenCalled();
    expect(m.showError.mock.calls[0][0]).toMatchObject({ type: 'account_expired', params: { fecha: '01/12/2026' }, onRetry: undefined });
    expect(screen()).toBe('Home');
    accept();
    expect(screen()).toBe('IptvLogin');
    expect(iptvDraft).toEqual({ server: 'http://a', username: 'u', password: '' });
    expect(getSession()).not.toBeNull(); // sigue enlazada: si se renueva, vuelve a funcionar
  });

  it('la cuenta tiene otros datos y valen → se usan sin preguntar y se recarga el contenido', async () => {
    m.sync.mockImplementationOnce(async () => (link(fresh), 'ok'));
    m.verify.mockResolvedValue(session(fresh));
    handleAccountInvalid('rejected');
    await settle();
    expect(m.verify).toHaveBeenCalledWith({}, 'http://b', 'v', 'q');
    expect(m.showError).not.toHaveBeenCalled();
    expect(getSession()).toMatchObject(fresh);
    expect(screen()).toBe('Loading');
  });

  it('solo cambió la contraseña → también se usa', async () => {
    m.sync.mockImplementationOnce(async () => (link({ ...old, password: 'nueva' }), 'ok'));
    m.verify.mockResolvedValue(session({ ...old, password: 'nueva' }));
    handleAccountInvalid('rejected');
    await settle();
    expect(getSession()!.password).toBe('nueva');
    expect(screen()).toBe('Loading');
  });

  it('los datos nuevos tampoco valen → su motivo, y el acceso con ellos escritos', async () => {
    link(fresh);
    m.sync.mockResolvedValue('offline'); // basta con la última copia
    m.verify.mockRejectedValue(new AppError('bad_credentials'));
    handleAccountInvalid('expired', null);
    await settle();
    expect(m.showError.mock.calls[0][0]).toMatchObject({ type: 'account_rejected', onRetry: undefined });
    accept();
    expect(iptvDraft).toMatchObject({ server: 'http://b', username: 'v' });
    expect(getSession()).toMatchObject(old);
  });

  it('no se pueden comprobar los datos nuevos → Reintentar', async () => {
    link(fresh);
    m.verify.mockRejectedValueOnce(new AppError('server_timeout')).mockResolvedValueOnce(session(fresh));
    handleAccountInvalid('rejected');
    await settle();
    expect(m.showError.mock.calls[0][0].type).toBe('server_timeout');
    m.showError.mock.calls[0][0].onRetry();
    await settle();
    expect(screen()).toBe('Loading');
  });

  it('varios avisos a la vez se tratan una sola vez', async () => {
    handleAccountInvalid('rejected');
    handleAccountInvalid('rejected');
    await settle();
    handleAccountInvalid('rejected');
    await settle();
    expect(m.showError).toHaveBeenCalledTimes(1);
    accept();
  });

  it('si mientras tanto se cierra la sesión o se conecta otra IPTV, no hace nada, y el siguiente aviso sí', async () => {
    m.sync.mockImplementationOnce(async () => (void signOutLocal(), 'revoked'));
    const saved = getMain()!;
    handleAccountInvalid('rejected');
    await settle();
    expect(m.showError).not.toHaveBeenCalled();
    saveMain(saved);
    saveSession(session(old));
    m.sync.mockImplementationOnce(async () => (saveSession(session(fresh)), 'ok'));
    handleAccountInvalid('rejected');
    await settle();
    expect(m.showError).not.toHaveBeenCalled();
    expect(screen()).toBe('Home');
    handleAccountInvalid('rejected');
    await settle();
    expect(m.showError).toHaveBeenCalledTimes(1);
    accept();
  });
});

describe('cerrar sesión (FR-009 y FR-010)', () => {
  const message = () => m.confirm.mock.calls[0][0];

  it('sin cambios pendientes pregunta al momento', async () => {
    await signOut();
    expect(m.sync).not.toHaveBeenCalled();
    expect(message()).toBe(t('settings.logoutConfirm'));
    m.confirm.mock.calls[0][2]();
    expect(m.logout).toHaveBeenCalledWith('t');
    expect([getMain(), getSession(), screen()]).toEqual([null, null, 'MainLogin']);
  });

  it('con cambios pendientes los envía antes; si no puede, avisa de que se perderán', async () => {
    setEntry('p1', 'fav', 'movie:1', {});
    m.sync.mockResolvedValue('offline');
    await signOut();
    expect(m.sync).toHaveBeenCalledWith(5000);
    expect(message()).toBe(t('settings.logoutPending'));
    expect(pendingChanges()).toHaveLength(1); // sin confirmar no se pierde nada
  });

  it('si mientras tanto se sale de la pantalla, no pregunta', async () => {
    setEntry('p1', 'fav', 'movie:1', {});
    m.sync.mockImplementationOnce(async () => (router.push('Player'), 'ok'));
    await signOut();
    expect(m.confirm).not.toHaveBeenCalled();
  });
});
