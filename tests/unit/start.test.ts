import { describe, expect, it } from 'vitest';
import type { MainAccount } from '../../src/core/account-store';
import type { Session } from '../../src/core/session';
import { makeAccountId } from '../../src/core/session';
import { iptvChange, nextStep } from '../../src/app/nav/start';

const iptv = { server: 'http://a', username: 'u', password: 'p', library: 'L1' };
const ana = { id: 'p1', name: 'Ana', avatar: null };
const main = (over?: Partial<MainAccount>): MainAccount => ({
  email: 'ana@casa.test', token: 't', clockOffset: 0, rev: 5, library: 'L1', iptv, profiles: [ana], ...over,
});
const session = (over?: Partial<Session>): Session => {
  const s = { server: 'http://a', username: 'u', password: 'p', ...over };
  return { accountId: makeAccountId(s.server, s.username), expiresAt: null, status: 'active', maxConnections: 1, liveFormat: 'ts', ...s };
};

describe('nextStep (data-model §4)', () => {
  it('sin cuenta → acceso de MAIN', () => {
    expect(nextStep(null, null, false, null)).toBe('MainLogin');
    expect(nextStep(null, session(), true, 'p1')).toBe('MainLogin');
  });
  it('cuenta que nunca llegó a sincronizar → acceso de MAIN: no se sabe si tiene IPTV', () => {
    expect(nextStep(main({ rev: 0, iptv: null }), null, false, null)).toBe('MainLogin');
  });
  it('sin IPTV enlazada → acceso de la IPTV, aunque quede una sesión local', () => {
    expect(nextStep(main({ iptv: null, profiles: [] }), null, false, null)).toBe('IptvLogin');
    expect(nextStep(main({ iptv: null }), session(), true, 'p1')).toBe('IptvLogin');
  });
  it('sin perfiles → crear el primero', () => {
    expect(nextStep(main({ profiles: [] }), session(), true, null)).toBe('ProfileEdit');
    expect(nextStep(main({ profiles: [] }), null, false, null)).toBe('ProfileEdit');
  });
  it('con perfiles y ninguno elegido → elección, aunque solo haya uno', () => {
    expect(nextStep(main(), session(), true, null)).toBe('Profiles');
    expect(nextStep(main(), null, false, null)).toBe('Profiles');
  });
  it('el perfil elegido ya no existe → elección', () => {
    expect(nextStep(main(), session(), true, 'otro')).toBe('Profiles');
  });
  it('perfil elegido, pero sin sesión de la IPTV o sin catálogo → Carga', () => {
    expect(nextStep(main(), null, false, 'p1')).toBe('Loading');
    expect(nextStep(main(), session(), false, 'p1')).toBe('Loading');
  });
  it('perfil elegido y todo listo → Inicio', () => {
    expect(nextStep(main(), session(), true, 'p1')).toBe('Home');
  });
});

describe('iptvChange (D-15)', () => {
  it('sin cuenta, sin IPTV o con los mismos datos → nada', () => {
    expect(iptvChange(null, session(), true)).toBe('none');
    expect(iptvChange(main({ iptv: null }), session(), true)).toBe('none');
    expect(iptvChange(main(), session(), true)).toBe('none');
  });
  it('mismo servidor y usuario, otra contraseña → solo la contraseña', () => {
    expect(iptvChange(main({ iptv: { ...iptv, password: 'nueva' } }), session(), true)).toBe('password');
  });
  it('otro servidor o usuario, o sin sesión local → sustituir', () => {
    expect(iptvChange(main({ iptv: { ...iptv, server: 'http://b' } }), session(), true)).toBe('replace');
    expect(iptvChange(main({ iptv: { ...iptv, username: 'v' } }), session(), false)).toBe('replace');
    expect(iptvChange(main(), null, false)).toBe('replace');
  });
  it('otra biblioteca sin conexión con el servicio → se sigue con la anterior', () => {
    const changed = main({ iptv: { ...iptv, server: 'http://b', library: 'L2' } });
    expect(iptvChange(changed, session(), false)).toBe('none');
    expect(iptvChange(changed, session(), true)).toBe('replace');
    expect(iptvChange(changed, null, false)).toBe('replace');
  });
});
