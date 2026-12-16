import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
// @ts-expect-error: herramienta en JavaScript, sin tipos
import { fingerprint, loaderFingerprint } from '../../tools/fingerprint.mjs';

const file = (path: string, text: string) => ({ path, bytes: Buffer.from(text, 'latin1') });

describe('huella del cargador (contracts/cargador.md §1)', () => {
  const files = [file('index.html', '<a>\n</a>\n'), file('loader.js', 'x()'), file('service/index.js', 'y()\n')];

  it('son 64 caracteres hexadecimales y no depende del orden de los ficheros', () => {
    expect(fingerprint(files)).toMatch(/^[0-9a-f]{64}$/);
    expect(fingerprint(files.slice().reverse())).toBe(fingerprint(files));
  });

  it('cambia si cambia solo la ruta de un fichero', () => {
    expect(fingerprint([files[0], files[1], file('service/otro.js', 'y()\n')])).not.toBe(fingerprint(files));
  });

  it('la ruta y el contenido no se pueden confundir', () => {
    expect(fingerprint([file('a', 'bc')])).not.toBe(fingerprint([file('ab', 'c')]));
    expect(fingerprint([file('a', 'b'), file('c', 'd')])).not.toBe(fingerprint([file('a', 'b' + 'c' + 'd')]));
  });

  it('L-32: CRLF y LF dan la misma en los textos, pero no en los iconos', () => {
    expect(fingerprint([file('index.html', '<a>\r\n</a>\r\n'), files[1], files[2]])).toBe(fingerprint(files));
    expect(fingerprint([file('icon.png', 'a\r\nb')])).not.toBe(fingerprint([file('icon.png', 'a\nb')]));
  });
});

describe('huella de un paquete compilado', () => {
  let root = '';
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'mytv-huella-'));
    write('dist-webos/index.html', '<div id="app"></div>\n');
    write('dist-webos/loader.js', 'cargador()');
    write('dist-webos/appinfo.json', '{\n  "version": "1.0.0"\n}\n');
    write('dist-webos/icon.png', 'icono');
    write('dist-webos/largeIcon.png', 'icono grande');
    write('dist-webos/app.js', 'version("1.2.0")');
    write('dist-webos/installed.js', 'window.mytvInstalled = { version: "1.2.0" };');
    write('webos/service/index.js', 'servicio()\n');
    write('webos/service/package.json', '{}\n');
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('L-32: la versión incluida no cuenta', () => {
    const before = loaderFingerprint(root);
    write('dist-webos/app.js', 'version("1.3.0")');
    write('dist-webos/installed.js', 'window.mytvInstalled = { version: "1.3.0" };');
    expect(loaderFingerprint(root)).toBe(before);
  });

  it('L-33: cambia con el servicio, la ficha, un icono, la página o el cargador', () => {
    const before = loaderFingerprint(root);
    const seen = [before];
    for (const path of ['webos/service/index.js', 'dist-webos/appinfo.json', 'dist-webos/icon.png', 'dist-webos/index.html', 'dist-webos/loader.js']) {
      write(path, 'otro contenido');
      const now = loaderFingerprint(root);
      expect(seen, path).not.toContain(now);
      seen.push(now);
    }
  });

  it('L-33: cambia si el servicio lleva un fichero más', () => {
    const before = loaderFingerprint(root);
    write('webos/service/lib/nuevo.js', '');
    expect(loaderFingerprint(root)).not.toBe(before);
  });

  it('da un error si falta un fichero', () => {
    rmSync(join(root, 'dist-webos/loader.js'));
    expect(() => loaderFingerprint(root)).toThrow();
  });
});
