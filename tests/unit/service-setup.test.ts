import { describe, expect, it } from 'vitest';
// @ts-expect-error: herramienta en JavaScript, sin tipos
import { parseEmails, setDatabaseId, setEnvLine } from '../../tools/service-setup.mjs';

describe('asistente del servicio', () => {
  it('setEnvLine cambia solo su línea, o la añade', () => {
    expect(setEnvLine('', 'X', '1')).toBe('X=1\n');
    expect(setEnvLine('A=1', 'X', '1')).toBe('A=1\nX=1\n');
    expect(setEnvLine('A=1\r\nX=viejo\r\nB=$&\r\n', 'X', 'https://a.b')).toBe('A=1\r\nX=https://a.b\r\nB=$&\r\n');
    expect(setEnvLine('OTRA_X=1\n', 'X', '2')).toBe('OTRA_X=1\nX=2\n');
  });

  it('setDatabaseId conserva los comentarios', () => {
    expect(setDatabaseId('{ // nota\n "database_id": "000" }', 'abc')).toBe('{ // nota\n "database_id": "abc" }');
    expect(() => setDatabaseId('{}', 'abc')).toThrow();
  });

  it('parseEmails limpia la lista y rechaza lo que no es un correo', () => {
    expect(parseEmails(' Ana@Casa.test , luis@casa.test,ana@casa.test,')).toEqual(['ana@casa.test', 'luis@casa.test']);
    for (const bad of ['', ' , ', 'ana', 'ana@casa', 'ana@casa.test luis@casa.test']) expect(parseEmails(bad), bad).toBeNull();
  });
});
