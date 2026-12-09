import { beforeEach, describe, expect, it } from 'vitest';
import { addError, clearErrors, listErrors } from '../../src/core/errorlog';

function installLocalStorage() {
  const data = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe('errorlog', () => {
  beforeEach(installLocalStorage);

  it('máximo 50: la 51.ª elimina la más antigua', () => {
    for (let i = 1; i <= 51; i++) {
      addError({ type: 'not_playable', message: 'error ' + i });
    }
    const list = listErrors();
    expect(list).toHaveLength(50);
    expect(list.some((e) => e.message === 'error 1')).toBe(false);
    expect(list[list.length - 1].message).toBe('error 2');
  });

  it('de la más reciente a la más antigua', () => {
    addError({ type: 'no_connection', message: 'a' });
    addError({ type: 'server_timeout', message: 'b' });
    expect(listErrors().map((e) => e.message)).toEqual(['b', 'a']);
  });

  it('sustituye la contraseña por ***', () => {
    addError({ type: 'not_playable', message: 'fallo con clave s3creta', content: 'Peli s3creta' }, 's3creta');
    const [e] = listErrors();
    expect(e.message).toBe('fallo con clave ***');
    expect(e.content).toBe('Peli ***');
    expect(JSON.stringify(e)).not.toContain('s3creta');
  });

  it('elimina las URLs', () => {
    addError({
      type: 'not_playable',
      message: 'No se puede abrir http://host:8080/movie/user/pass/1.mkv ahora',
      content: 'https://host/x.mp4',
    });
    const [e] = listErrors();
    expect(e.message).not.toMatch(/https?:/);
    expect(e.content).toBeNull();
  });

  it('username y content son opcionales (null)', () => {
    addError({ type: 'no_connection', message: 'sin red' });
    const [e] = listErrors();
    expect(e.username).toBeNull();
    expect(e.content).toBeNull();
    addError({ type: 'bad_credentials', message: 'x', username: 'demo', content: 'Película' });
    const [f] = listErrors();
    expect(f.username).toBe('demo');
    expect(f.content).toBe('Película');
  });

  it('clearErrors vacía el registro', () => {
    addError({ type: 'no_connection', message: 'a' });
    clearErrors();
    expect(listErrors()).toEqual([]);
  });
});
