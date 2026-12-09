// Solo lo que falta en Chromium 53 (research R-02). Cada pieza solo si no existe.
/* eslint-disable @typescript-eslint/no-explicit-any */
const O = Object as any;
if (!O.entries) {
  O.entries = (o: any) => Object.keys(o).map((k) => [k, o[k]]);
}
if (!O.values) {
  O.values = (o: any) => Object.keys(o).map((k) => o[k]);
}

const SP = String.prototype as any;
if (!SP.padStart) {
  SP.padStart = function (this: string, target: number, pad?: string) {
    let s = String(this);
    const p = pad === undefined ? ' ' : String(pad);
    if (s.length >= target || p === '') return s;
    let fill = '';
    const need = target - s.length;
    while (fill.length < need) fill += p;
    s = fill.slice(0, need) + s;
    return s;
  };
}

const PP = Promise.prototype as any;
if (!PP.finally) {
  PP.finally = function (this: Promise<unknown>, cb: () => unknown) {
    const P = this.constructor as PromiseConstructor;
    return this.then(
      (v) => P.resolve(cb()).then(() => v),
      (e) => P.resolve(cb()).then(() => {
        throw e;
      }),
    );
  };
}

const AP = Array.prototype as any;
if (!AP.flat) {
  AP.flat = function (this: any[], depth?: number) {
    const d = depth === undefined ? 1 : depth;
    const walk = (arr: any[], level: number): any[] =>
      arr.reduce((acc: any[], x: any) => (Array.isArray(x) && level > 0 ? acc.concat(walk(x, level - 1)) : acc.concat([x])), []);
    return walk(this, d);
  };
}

export {};
