import { describe, expect, it, vi } from 'vitest';
import { checkForUpdate, outcomeFor } from '../../src/core/update';
import type { UpdateCheck, UpdateResult, Updater } from '../../src/platform/types';

/** Puente simulado: solo `check` importa en estas pruebas. */
function fakeUpdater(check: () => Promise<UpdateCheck>): Updater & { check: ReturnType<typeof vi.fn> } {
  return {
    check: vi.fn(check),
    download: vi.fn(async () => 'installing' as UpdateResult),
    cancel: vi.fn(),
    onInstallFailed: vi.fn(() => () => {}),
  };
}

describe('checkForUpdate (decisión del arranque, contracts/update-bridge.md §4)', () => {
  it('sin puente de actualización (webOS / navegador) → none, sin llamar a nada', async () => {
    expect(await checkForUpdate(undefined)).toEqual({ status: 'none' });
  });

  it('el puente dice none → none', async () => {
    const u = fakeUpdater(async () => ({ status: 'none' }));
    expect(await checkForUpdate(u)).toEqual({ status: 'none' });
    expect(u.check).toHaveBeenCalledTimes(1);
  });

  it('hay versión nueva → available con la versión, para mostrar la pantalla Updating', async () => {
    const u = fakeUpdater(async () => ({ status: 'available', version: '1.1.0' }));
    expect(await checkForUpdate(u)).toEqual({ status: 'available', version: '1.1.0' });
    expect(u.download).not.toHaveBeenCalled(); // solo comprueba: descargar es cosa de la pantalla
  });

  it('un check que rechaza (el contrato dice que nunca falla) → none, sin propagar el error', async () => {
    const u = fakeUpdater(() => Promise.reject(new Error('boom')));
    await expect(checkForUpdate(u)).resolves.toEqual({ status: 'none' });
  });

  it('un check que lanza de forma síncrona → none', async () => {
    const u = fakeUpdater(() => {
      throw new Error('sync boom');
    });
    await expect(checkForUpdate(u)).resolves.toEqual({ status: 'none' });
  });

  it('un puente que devuelve algo raro → none (no se muestra Updating sin versión)', async () => {
    const u = fakeUpdater(async () => ({ status: 'available' }) as unknown as UpdateCheck);
    expect(await checkForUpdate(u)).toEqual({ status: 'none' });
    const u2 = fakeUpdater(async () => null as unknown as UpdateCheck);
    expect(await checkForUpdate(u2)).toEqual({ status: 'none' });
  });
});

describe('outcomeFor (qué hacer con el resultado de la descarga)', () => {
  it("'installing' → no seguir: la app se va a cerrar", () => {
    expect(outcomeFor('installing')).toEqual({ kind: 'installing' });
  });

  it("'cancelled' (Omitir) → seguir en silencio, sin aviso (FR-024)", () => {
    expect(outcomeFor('cancelled')).toEqual({ kind: 'continue' });
  });

  it("'failed' → seguir con el aviso \"No se ha podido actualizar…\" (FR-017)", () => {
    expect(outcomeFor('failed')).toEqual({ kind: 'continue-with-notice' });
  });

  it('un resultado desconocido se trata como fallo: se sigue con la versión actual y se avisa', () => {
    expect(outcomeFor('lo-que-sea' as unknown as UpdateResult)).toEqual({ kind: 'continue-with-notice' });
  });
});
