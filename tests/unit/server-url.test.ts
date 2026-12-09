import { describe, expect, it } from 'vitest';
import { normalizeServer, ValidationError } from '../../src/core/server-url';

describe('normalizeServer', () => {
  it('añade http:// y quita espacios y barras', () => {
    expect(normalizeServer(' proveedor.tv:8080/ ')).toBe('http://proveedor.tv:8080');
  });
  it('conserva https://', () => {
    expect(normalizeServer('https://proveedor.tv')).toBe('https://proveedor.tv');
  });
  it('quita barras finales repetidas', () => {
    expect(normalizeServer('http://proveedor.tv:8080///')).toBe('http://proveedor.tv:8080');
  });
  it('quita player_api.php y get.php pegados, con o sin parámetros', () => {
    expect(normalizeServer('http://h:80/player_api.php')).toBe('http://h:80');
    expect(normalizeServer('http://h:80/player_api.php?username=u&password=p')).toBe('http://h:80');
    expect(normalizeServer('h.tv/get.php?username=u&password=p&type=m3u')).toBe('http://h.tv');
  });
  it('texto sin host → error de servidor', () => {
    for (const bad of ['', '   ', '/', 'http://', 'http:///x', 'ht!tp mal']) {
      let err: unknown = null;
      try {
        normalizeServer(bad);
      } catch (e) {
        err = e;
      }
      expect(err, JSON.stringify(bad)).toBeInstanceOf(ValidationError);
      expect((err as ValidationError).field).toBe('server');
    }
  });
});
