import { describe, expect, it } from 'vitest';
import { AWAY_MS, createAway, shouldAskProfile } from '../../src/app/nav/background';

const MIN = 60000;

describe('segundo plano (contracts/pantallas.md §8)', () => {
  it('menos de 30 minutos → sigue donde estaba', () => {
    expect(shouldAskProfile(AWAY_MS - 1000, false, true)).toBe(false);
    expect(shouldAskProfile(5 * MIN, true, true)).toBe(false);
  });
  it('30 minutos justos sin reproducir → elección de perfil', () => {
    expect(AWAY_MS).toBe(30 * MIN);
    expect(shouldAskProfile(AWAY_MS, false, true)).toBe(true);
  });
  it('30 minutos reproduciendo → sigue donde estaba', () => {
    expect(shouldAskProfile(AWAY_MS, true, true)).toBe(false);
  });
  it('sin perfil elegido → no cambia de pantalla', () => {
    expect(shouldAskProfile(10 * AWAY_MS, false, false)).toBe(false);
  });
});

describe('tiempo fuera', () => {
  it('blur seguido de visibilitychange: cuenta la primera hora', () => {
    const away = createAway();
    away.leave(1000);
    away.leave(9000);
    expect(away.back(11000)).toBe(10000);
  });
  it('al volver solo avisa el primero de los dos, y la siguiente salida empieza de cero', () => {
    const away = createAway();
    away.leave(1000);
    expect(away.back(2000)).toBe(1000);
    expect(away.back(2001)).toBeNull();
    away.leave(50000);
    expect(away.back(50500)).toBe(500);
  });
  it('volver sin haber salido → nada', () => {
    expect(createAway().back(1000)).toBeNull();
  });
  it('si el reloj se atrasa mientras tanto, no cuenta tiempo negativo', () => {
    const away = createAway();
    away.leave(5000);
    expect(away.back(1000)).toBe(0);
  });
});
