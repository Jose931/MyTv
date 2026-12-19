// Feed local de actualizaciones para PROBAR la actualización automática sin publicar en GitHub.
// Herramienta de desarrollo, como tools/mock-xtream.mjs: no forma parte de la app.
//
// Uso:  node tools/update-server.mjs <carpeta> [--lan] [--slow] [--cut] [--stall]
//   <carpeta>  Windows: la que contiene latest.yml y MyTv-Setup-<versión>.exe (p. ej. una copia de out/)
//              TV: la que prepara tools/tv-feed.mjs, con tv/version.json y tv/<sha256>.js
//   --lan      la sirve también a la red de casa, para que llegue la TV. Sin esto, solo a este ordenador
//   --slow     envía las versiones despacio, para tener tiempo de omitirlas: el instalador de Windows a
//              ~200 KB/s y las de la TV a ~10 KB/s (unos 25 s). version.json nunca va lento
//   --cut      envía la mitad de los bytes de la versión y corta la conexión (descarga cortada)
//   --stall    envía la mitad de los bytes de la versión y deja de enviar, sin cortar (descarga parada)
//
// Sirve la carpeta en http://localhost:8790/
//   Windows: la app instalada la usa si se arranca con MYTV_UPDATE_FEED=http://localhost:8790
//   TV: la usan los paquetes compilados con MYTV_TV_FEED=http://<ip de este ordenador>:8790/
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { basename, dirname, extname, join, normalize, resolve, sep } from 'node:path';

const PORT = 8790;
const args = process.argv.slice(2);
const lan = args.includes('--lan');
const slow = args.includes('--slow');
const cut = args.includes('--cut');
const stall = args.includes('--stall');
const folderArg = args.find((a) => !a.startsWith('--'));

if (!folderArg) {
  console.error('Uso: node tools/update-server.mjs <carpeta> [--lan] [--slow] [--cut] [--stall]');
  console.error('  Windows: la carpeta debe contener latest.yml y el instalador MyTv-Setup-<versión>.exe.');
  console.error('  TV: la carpeta que prepara tools/tv-feed.mjs.');
  process.exit(1);
}
const root = resolve(folderArg);
if (!existsSync(root) || !statSync(root).isDirectory()) {
  console.error(`No existe la carpeta: ${root}`);
  process.exit(1);
}

const TYPES = {
  '.yml': 'text/yaml; charset=utf-8',
  '.exe': 'application/octet-stream',
  '.blockmap': 'application/octet-stream',
  '.json': 'application/json; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
};
// Con --slow, un trozo cada 100 ms: 20 KB del instalador (≈ 200 KB/s) o 1 KB de una versión de la TV (≈ 10 KB/s).
const INSTALLER_CHUNK = 20 * 1024;
const TV_CHUNK = 1024;
const TICK_MS = 100;

const server = createServer((req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const rel = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
  const file = join(root, rel);
  // Solo ficheros de dentro de la carpeta indicada.
  if (file !== root && !file.startsWith(root + sep)) {
    res.writeHead(403).end();
    console.log(`403 ${req.method} ${url.pathname}`);
    return;
  }
  if (!existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end();
    console.log(`404 ${req.method} ${url.pathname}`);
    return;
  }
  const size = statSync(file).size;
  const ext = extname(file).toLowerCase();
  const isInstaller = ext === '.exe';
  const isTvVersion = ext === '.js' && basename(dirname(file)) === 'tv';
  res.writeHead(200, {
    'Content-Type': TYPES[ext] || 'application/octet-stream',
    'Content-Length': size,
    'Access-Control-Allow-Origin': '*', // como GitHub Pages: el cargador de la TV lo lee desde su página
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  const isVersion = isInstaller || isTvVersion;
  const halved = (cut || stall) && isVersion;
  const limit = halved ? Math.floor(size / 2) : size; // --cut y --stall: solo la mitad
  const throttled = slow && isVersion;
  const chunkSize = !throttled ? 64 * 1024 : isTvVersion ? TV_CHUNK : INSTALLER_CHUNK;
  const stream = createReadStream(file, { highWaterMark: chunkSize, end: Math.max(limit - 1, 0) });
  let sent = 0;
  const note = halved ? (cut ? ', se cortará a la mitad' : ', se parará a la mitad') : '';
  console.log(`200 ${req.method} ${url.pathname} (${size} bytes${throttled ? ', lento' : ''}${note})`);

  stream.on('data', (chunk) => {
    sent += chunk.length;
    res.write(chunk);
    if (throttled) {
      stream.pause();
      setTimeout(() => stream.resume(), TICK_MS);
    }
  });
  stream.on('end', () => {
    if (limit < size && !cut) {
      console.log(`   parada tras ${sent} de ${size} bytes, sin cortar la conexión`);
    } else if (limit < size) {
      console.log(`   cortada la conexión tras ${sent} de ${size} bytes`);
      res.destroy(); // sin terminar la respuesta: el cliente ve una descarga incompleta
    } else {
      res.end();
      if (throttled) console.log(`   enviado entero: ${url.pathname}`);
    }
  });
  stream.on('error', () => res.destroy());
  res.on('close', () => stream.destroy()); // el cliente canceló ("Omitir") o cerró
});

server.listen(PORT, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`Feed de actualizaciones en http://localhost:${PORT}/  (carpeta: ${root})`);
  console.log(`Modo: ${slow ? 'lento' : 'normal'}${cut ? ', con corte a la mitad' : ''}${stall ? ', parada a la mitad' : ''}`);
  console.log(`Windows: arranca MyTv con MYTV_UPDATE_FEED=http://localhost:${PORT}`);
  if (lan) {
    const addresses = Object.values(networkInterfaces()).flat().filter((a) => a.family === 'IPv4' && !a.internal);
    for (const { address } of addresses) console.log(`TV: compila el paquete de prueba con MYTV_TV_FEED=http://${address}:${PORT}/`);
    if (addresses.length > 1) console.log('    (si salen varias, la de la red de casa; suele empezar por 192.168.)');
  }
  console.log('Ctrl+C para parar.');
});
