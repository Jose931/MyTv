import { describe, expect, it } from 'vitest';
// @ts-expect-error: herramienta en JavaScript, sin tipos
import { confirmed, parseLatestYml, planPublish, preflight, redact, summary, whereItIs } from '../../tools/publish.mjs';

// Decisiones de `npm run publish:version` (contracts/publicacion.md §3 y §4), sin Git ni red.

const TOKEN = 'github_pat_SECRETO_DE_PRUEBA';
const A = 'a'.repeat(64);
const B = 'b'.repeat(64);
const tvAt = (version: string, loader = A) => ({ version, loader, sha256: 'c'.repeat(64), size: 1 });

describe('qué falta por publicar', () => {
  it('sin nada publicado, publica los dos', () => {
    expect(planPublish({ version: '1.2.0', tv: null, windowsThis: false, windowsLatest: null })).toEqual({ windows: true, tv: true });
  });

  it('primera publicación para la TV, con Windows ya en versiones anteriores', () => {
    expect(planPublish({ version: '1.2.0', tv: null, windowsThis: false, windowsLatest: '1.1.0' })).toEqual({ windows: true, tv: true });
  });

  it('solo Windows completo: publica la TV', () => {
    expect(planPublish({ version: '1.2.0', tv: tvAt('1.1.5'), windowsThis: true, windowsLatest: '1.2.0' })).toEqual({ windows: false, tv: true });
  });

  it('solo la TV completa: publica Windows', () => {
    expect(planPublish({ version: '1.2.0', tv: tvAt('1.2.0'), windowsThis: false, windowsLatest: '1.1.0' })).toEqual({ windows: true, tv: false });
  });

  it('Windows a medias, sin latest.yml: se vuelve a publicar', () => {
    expect(planPublish({ version: '1.2.0', tv: null, windowsThis: false, windowsLatest: '1.2.0' })).toEqual({ windows: true, tv: true });
  });

  it('los dos completos: se para', () => {
    const plan = planPublish({ version: '1.2.0', tv: tvAt('1.2.0'), windowsThis: true, windowsLatest: '1.2.0' });
    expect(plan.stop).toMatch(/ya está publicada en los dos/);
  });

  it('menor que la publicada en la TV o en Windows: se para', () => {
    expect(planPublish({ version: '1.2.0', tv: tvAt('1.3.0'), windowsThis: false, windowsLatest: '1.1.0' }).stop).toMatch(/menor que la 1\.3\.0.*TV/);
    expect(planPublish({ version: '1.2.0', tv: null, windowsThis: false, windowsLatest: '1.10.0' }).stop).toMatch(/menor que la 1\.10\.0.*Windows/);
  });
});

describe('comprobaciones previas', () => {
  const ok = { version: '1.2.0', clean: true, head: 'h1', tag: 'h1', remoteTag: 'h1', token: TOKEN, env: {} };

  it('todo en orden: ninguna queja', () => {
    expect(preflight(ok)).toEqual([]);
  });

  it('cada una que falla, con su mensaje', () => {
    expect(preflight({ ...ok, clean: false })).toEqual([expect.stringMatching(/cambios sin guardar/)]);
    expect(preflight({ ...ok, tag: null, remoteTag: null })).toEqual([expect.stringMatching(/No existe la etiqueta v1\.2\.0.*npm version 1\.2\.0/)]);
    expect(preflight({ ...ok, tag: 'h0', remoteTag: 'h0' })).toEqual([expect.stringMatching(/v1\.2\.0 no apunta al commit actual/)]);
    expect(preflight({ ...ok, remoteTag: null })).toEqual([expect.stringMatching(/no está en GitHub.*git push --follow-tags/)]);
    expect(preflight({ ...ok, remoteTag: 'h9' })).toEqual([expect.stringMatching(/en GitHub apunta a otro commit/)]);
    expect(preflight({ ...ok, token: '' })).toEqual([expect.stringMatching(/Falta GH_TOKEN/)]);
  });

  it('con MYTV_TV_FEED o MYTV_TEST_VERSION definidas, se para', () => {
    expect(preflight({ ...ok, env: { MYTV_TV_FEED: 'http://192.168.0.2:8790/' } })).toEqual([expect.stringMatching(/MYTV_TV_FEED.*prueba/)]);
    expect(preflight({ ...ok, env: { MYTV_TEST_VERSION: '9.0.1' } })).toEqual([expect.stringMatching(/MYTV_TEST_VERSION.*prueba/)]);
  });

  it('las dice todas a la vez', () => {
    expect(preflight({ ...ok, clean: false, token: '', env: { MYTV_TV_FEED: 'x', MYTV_TEST_VERSION: 'y' } })).toHaveLength(4);
  });
});

describe('resumen antes de publicar', () => {
  it('mismo cargador', () => {
    expect(summary({ version: '1.3.0', loader: A, previous: tvAt('1.2.0', A), windows: true, tv: true })).toBe(
      [
        'Versión 1.3.0',
        '  Windows: la recibirá sola.',
        '  TV:      la recibirá sola. El cargador es el mismo que en la 1.2.0, la última publicada.',
      ].join('\n'),
    );
  });

  const manual = (version: string) =>
    [
      `Versión ${version}`,
      '  Windows: la recibirá sola.',
      '  TV:      HAY QUE INSTALARLA A MANO. Ha cambiado algo que la TV no puede actualizar sola.',
      '           La TV avisará y seguirá con la versión que tiene.',
      '           Paquete para instalar: out\\com.mytv.app_1.0.0_all.ipk',
    ].join('\n');

  it('cargador distinto', () => {
    expect(summary({ version: '1.4.0', loader: B, previous: tvAt('1.3.0', A), windows: true, tv: true })).toBe(manual('1.4.0'));
  });

  it('primera publicación para la TV', () => {
    expect(summary({ version: '1.2.0', loader: A, previous: null, windows: true, tv: true })).toBe(manual('1.2.0'));
  });

  it('al repetir, dice lo que ya estaba', () => {
    const text = summary({ version: '1.3.0', loader: A, previous: tvAt('1.2.0', A), windows: false, tv: true });
    expect(text).toContain('  Windows: ya estaba publicada.');
    expect(summary({ version: '1.3.0', loader: A, previous: tvAt('1.3.0', A), windows: true, tv: false })).toContain('  TV:      ya estaba publicada.');
  });
});

describe('respuesta', () => {
  it('solo s publica', () => {
    expect(confirmed('s')).toBe(true);
    expect(confirmed('S')).toBe(true);
    expect(confirmed(' s ')).toBe(true);
  });

  it('ni Intro ni ninguna otra cosa', () => {
    for (const answer of ['', '\n', 'n', 'N', 'si', 'sí', 'y', 'yes', 'ss', null, undefined]) expect(confirmed(answer), String(answer)).toBe(false);
  });
});

describe('otros', () => {
  it('lee la versión de latest.yml', () => {
    expect(parseLatestYml('version: 1.2.0\nfiles:\n  - url: MyTv-Setup-1.2.0.exe\n')).toBe('1.2.0');
    expect(parseLatestYml("version: '1.2.0'\r\n")).toBe('1.2.0');
    expect(parseLatestYml('<html>')).toBeNull();
  });

  it('dice en qué aparato ha quedado publicada', () => {
    expect(whereItIs({ windows: true, tv: false })).toBe('Ha quedado publicada en Windows; en la TV, no. Repite el mismo comando, con el mismo número.');
    expect(whereItIs({ windows: false, tv: false })).toBe('No ha quedado publicada en ningún aparato. Repite el mismo comando, con el mismo número.');
    expect(whereItIs({ windows: true, tv: true })).toBe('Ha quedado publicada en los dos aparatos.');
  });

  it('ningún mensaje contiene el valor de GH_TOKEN', () => {
    const messages = [
      ...preflight({ version: '1.2.0', clean: false, head: 'h1', tag: null, remoteTag: null, token: TOKEN, env: { MYTV_TV_FEED: 'x' } }),
      summary({ version: '1.2.0', loader: A, previous: null, windows: true, tv: true }),
      planPublish({ version: '1.2.0', tv: tvAt('1.2.0'), windowsThis: true, windowsLatest: '1.2.0' }).stop,
      whereItIs({ windows: true, tv: false }),
    ];
    for (const m of messages) expect(m).not.toContain(TOKEN);
    expect(redact(`fallo con Bearer ${TOKEN} y otra vez ${TOKEN}`, TOKEN)).toBe('fallo con Bearer *** y otra vez ***');
    expect(redact('sin nada', '')).toBe('sin nada');
  });
});
