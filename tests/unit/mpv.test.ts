import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const { Mpv } = createRequire(import.meta.url)('../../windows/mpv.js');

/** Lo que mpv.js reenvía a la interfaz cuando mpv manda estos mensajes. */
function forwarded(messages: object[]): Array<[string, unknown]> {
  const mpv = new Mpv(null);
  const out: Array<[string, unknown]> = [];
  mpv.onEvent((e: { event: string; data?: unknown }) => out.push([e.event, e.data]));
  mpv._onData(messages.map((m) => JSON.stringify(m) + '\n').join(''));
  return out;
}
const pos = (data?: number) => ({ event: 'property-change', name: 'time-pos', data });

describe('mpv: avisos de posición', () => {
  it('reenvía time-pos solo cuando cambia el segundo', () => {
    expect(forwarded([pos(10.01), pos(10.05), pos(10.99), pos(11.02), pos(11.5), pos(400.2), pos(10.3)])).toEqual([
      ['property-change', 10.01],
      ['property-change', 11.02],
      ['property-change', 400.2],
      ['property-change', 10.3],
    ]);
  });

  it('con un vídeo nuevo avisa desde el principio', () => {
    const out = forwarded([pos(0.1), { event: 'start-file' }, pos(0.2)]);
    expect(out.map((e) => e[1])).toEqual([0.1, undefined, 0.2]);
  });

  it('el resto de avisos no cambia', () => {
    const pause = { event: 'property-change', name: 'pause', data: false };
    expect(forwarded([pause, pause, pos(undefined), pos(undefined)])).toHaveLength(4);
  });
});
