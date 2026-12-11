// Genera windows/build/icon.ico a partir del logo del usuario en assets/logo/.
// Uso: node tools/make-ico.mjs   (se ejecuta a mano una vez; el .ico resultante se sube al repositorio)
//
// Junta mytv-icon-{16,32,48,64,128,256}.png en un solo .ico, metiendo cada PNG tal cual como una
// entrada. Así cada tamaño usa el dibujo hecho para ese tamaño en vez de reducir el grande (FR-029).
// Si existe assets/logo/mytv-icon.ico (un .ico propio del usuario), se copia ese en su lugar.
// Sin dependencias.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const logoDir = join(root, 'assets', 'logo');
const outFile = join(root, 'windows', 'build', 'icon.ico');
const sizes = [16, 32, 48, 64, 128, 256];

mkdirSync(dirname(outFile), { recursive: true });

const own = join(logoDir, 'mytv-icon.ico');
if (existsSync(own)) {
  copyFileSync(own, outFile);
  console.log(`Se usa el .ico propio: assets/logo/mytv-icon.ico → windows/build/icon.ico`);
  process.exit(0);
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// Lee las dimensiones de la cabecera IHDR (bytes 16–23 de un PNG).
const images = sizes.map((size) => {
  const file = join(logoDir, `mytv-icon-${size}.png`);
  if (!existsSync(file)) {
    console.error(`Falta ${file}`);
    process.exit(1);
  }
  const data = readFileSync(file);
  if (!data.subarray(0, 8).equals(PNG_SIGNATURE)) {
    console.error(`${file} no es un PNG válido`);
    process.exit(1);
  }
  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  if (width > 256 || height > 256) {
    console.error(`${file}: un .ico admite como mucho 256×256 (tiene ${width}×${height})`);
    process.exit(1);
  }
  return { data, width, height };
});

// ICONDIR (6 bytes) + una ICONDIRENTRY (16 bytes) por imagen + los bytes de cada PNG.
const header = Buffer.alloc(6 + 16 * images.length);
header.writeUInt16LE(0, 0); // reservado
header.writeUInt16LE(1, 2); // tipo 1 = icono
header.writeUInt16LE(images.length, 4);

let offset = header.length;
images.forEach((img, i) => {
  const e = 6 + 16 * i;
  header.writeUInt8(img.width === 256 ? 0 : img.width, e); // 256 se escribe como 0
  header.writeUInt8(img.height === 256 ? 0 : img.height, e + 1);
  header.writeUInt8(0, e + 2); // sin paleta
  header.writeUInt8(0, e + 3); // reservado
  header.writeUInt16LE(1, e + 4); // planos
  header.writeUInt16LE(32, e + 6); // bits por píxel
  header.writeUInt32LE(img.data.length, e + 8);
  header.writeUInt32LE(offset, e + 12);
  offset += img.data.length;
});

writeFileSync(outFile, Buffer.concat([header, ...images.map((i) => i.data)]));
console.log(`Generado windows/build/icon.ico con ${images.length} tamaños: ${images.map((i) => i.width).join(', ')} px`);
