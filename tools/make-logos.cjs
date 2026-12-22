// Genera las imágenes de marca de la spec 009 a partir de los ficheros del usuario en assets/logo/.
//
// Uso (se ejecuta a mano, con Electron; no forma parte de `npm run build`, como tools/make-ico.mjs):
//   npx.cmd electron tools/make-logos.cjs            variante A del icono de la TV (por defecto)
//   npx.cmd electron tools/make-logos.cjs --glyph    variante B: solo el televisor, sin el cuadrado de fondo
//
// Entradas: assets/logo/mytv-icon.svg y assets/logo/mytv-logo-dark.png (no se tocan).
// Salidas:
//   webos/icon.png                                 80×80   icono de la TV
//   webos/largeIcon.png                            130×130 icono grande de la TV
//   assets/logo/mytv-logo-dark-transparent.png     logotipo para fondo oscuro, sin su recuadro azul
//
// El dibujo se hace en una ventana oculta con un canvas 2D. Sin dependencias nuevas.
'use strict';

const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const svgPath = path.join(root, 'assets', 'logo', 'mytv-icon.svg');
const logoPath = path.join(root, 'assets', 'logo', 'mytv-logo-dark.png');
const outIcon = path.join(root, 'webos', 'icon.png');
const outLarge = path.join(root, 'webos', 'largeIcon.png');
const outLogo = path.join(root, 'assets', 'logo', 'mytv-logo-dark-transparent.png');
const glyph = process.argv.indexOf('--glyph') >= 0;

function fail(message) {
  console.error(message);
  app.exit(1);
}

for (const file of [svgPath, logoPath]) {
  if (!fs.existsSync(file)) {
    fail('Falta el fichero de entrada: ' + file);
  }
}

// Variante B: se quita el primer <rect>, el cuadrado de fondo con el degradado.
let svg = fs.readFileSync(svgPath, 'utf8');
if (glyph) {
  svg = svg.replace(/<rect\b[^>]*?(\/>|>\s*<\/rect>)/, '');
}
const svgUrl = 'data:image/svg+xml;base64,' + Buffer.from(svg, 'utf8').toString('base64');
const logoUrl = 'data:image/png;base64,' + fs.readFileSync(logoPath).toString('base64');

// Se ejecuta dentro de la página: devuelve las imágenes como data: URL de PNG.
const pageScript = `(async () => {
  const load = async (url) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  };
  const toPng = (canvas) => canvas.toDataURL('image/png');

  // 1. Iconos de la TV: el SVG se dibuja como vector al tamaño final.
  const svgImg = await load(${JSON.stringify(svgUrl)});
  const icon = (n) => {
    const c = document.createElement('canvas');
    c.width = n; c.height = n;
    c.getContext('2d').drawImage(svgImg, 0, 0, n, n);
    return toPng(c);
  };

  // 2. Logotipo sin el recuadro de fondo.
  const img = await load(${JSON.stringify(logoUrl)});
  const w = img.naturalWidth, h = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;

  // Los píxeles a medio transparentar son el suavizado de las esquinas del recuadro viejo
  // (alfa 3 y colores sin sentido): se quitan, o el recorte los tomaría por dibujo.
  for (let p = 0; p < w * h; p++) {
    const a = px[p * 4 + 3];
    if (a > 0 && a < 255) px[p * 4 + 3] = 0;
  }

  const bx = 40, by = Math.floor(h / 2);
  const bi = (by * w + bx) * 4;
  const b = [px[bi], px[bi + 1], px[bi + 2]];

  // Fondo exterior: relleno por inundación (4 vecinos, con pila) desde el píxel de fondo.
  const marked = new Uint8Array(w * h);
  const near = (i) => {
    if (px[i + 3] === 0) return false;
    return Math.max(Math.abs(px[i] - b[0]), Math.abs(px[i + 1] - b[1]), Math.abs(px[i + 2] - b[2])) <= 24;
  };
  const stack = [by * w + bx];
  marked[by * w + bx] = 1;
  while (stack.length) {
    const p = stack.pop();
    const x = p % w, y = (p - x) / w;
    const ns = [];
    if (x > 0) ns.push(p - 1);
    if (x < w - 1) ns.push(p + 1);
    if (y > 0) ns.push(p - w);
    if (y < h - 1) ns.push(p + w);
    for (const q of ns) {
      if (!marked[q] && near(q * 4)) { marked[q] = 1; stack.push(q); }
    }
  }

  // Bordes: se desmezcla cada píxel no marcado, opaco, con algún vecino marcado.
  const edits = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (marked[p] || px[p * 4 + 3] !== 255) continue;
      const touches = (x > 0 && marked[p - 1]) || (x < w - 1 && marked[p + 1]) ||
                      (y > 0 && marked[p - w]) || (y < h - 1 && marked[p + w]);
      if (!touches) continue;
      let alpha = 0;
      for (let k = 0; k < 3; k++) {
        const c = px[p * 4 + k];
        let a = 0;
        if (c > b[k]) a = (c - b[k]) / (255 - b[k]);
        else if (c < b[k]) a = (b[k] - c) / b[k];
        if (a > alpha) alpha = a;
      }
      edits.push([p, alpha]);
    }
  }
  // Primero se calculan todos y luego se aplican, para que unos bordes no afecten a otros.
  for (const [p, alpha] of edits) {
    const i = p * 4;
    if (alpha <= 0) { px[i + 3] = 0; continue; }
    for (let k = 0; k < 3; k++) {
      const v = Math.round((px[i + k] - (1 - alpha) * b[k]) / alpha);
      px[i + k] = Math.max(0, Math.min(255, v));
    }
    px[i + 3] = Math.round(alpha * 255);
  }
  // Los marcados pasan a transparentes (las esquinas, que ya lo eran, no se tocan).
  for (let p = 0; p < w * h; p++) {
    if (marked[p]) px[p * 4 + 3] = 0;
  }

  // Recorte al rectángulo mínimo con alfa > 0, más 4 px por cada lado.
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (px[(y * w + x) * 4 + 3] > 0) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  x0 = Math.max(0, x0 - 4); y0 = Math.max(0, y0 - 4);
  x1 = Math.min(w - 1, x1 + 4); y1 = Math.min(h - 1, y1 + 4);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  ctx.putImageData(data, 0, 0);
  const out = document.createElement('canvas');
  out.width = cw; out.height = ch;
  out.getContext('2d').putImageData(ctx.getImageData(x0, y0, cw, ch), 0, 0);

  return { icon80: icon(80), icon130: icon(130), logo: toPng(out), logoW: cw, logoH: ch };
})()`;

function writePng(file, dataUrl) {
  fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: false } });
  await win.loadURL('about:blank');
  const r = await win.webContents.executeJavaScript(pageScript);

  writePng(outIcon, r.icon80);
  console.log('Escrito webos/icon.png (80×80)' + (glyph ? ' · variante B, sin el cuadrado' : ''));
  writePng(outLarge, r.icon130);
  console.log('Escrito webos/largeIcon.png (130×130)' + (glyph ? ' · variante B, sin el cuadrado' : ''));
  writePng(outLogo, r.logo);
  console.log('Escrito assets/logo/mytv-logo-dark-transparent.png (' + r.logoW + '×' + r.logoH + ')');
  const wide = (height) => Math.round((height * r.logoW) / r.logoH);
  console.log('Ancho para 112 px de alto: ' + wide(112) + ' px · para 44 px de alto: ' + wide(44) + ' px');
  app.quit();
}).catch((err) => {
  console.error(err);
  app.exit(1);
});
