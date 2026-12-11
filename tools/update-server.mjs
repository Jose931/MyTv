// Feed local de actualizaciones para PROBAR la actualización automática sin publicar en GitHub.
// Herramienta de desarrollo, como tools/mock-xtream.mjs: no forma parte de la app.
//
// Uso:  node tools/update-server.mjs <carpeta> [--slow] [--cut]
//   <carpeta>  la que contiene latest.yml y MyTv-Setup-<versión>.exe (p. ej. una copia de out/)
//   --slow     envía los ficheros a ~200 KB/s, para tener tiempo de pulsar "Omitir"
//   --cut      envía la mitad de los bytes del instalador y corta la conexión (descarga cortada)
//
// Sirve la carpeta en http://localhost:8790/ (solo en este ordenador). La app instalada la usa si se
// arranca con la variable de entorno MYTV_UPDATE_FEED=http://localhost:8790
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const PORT = 8790;
const args = process.argv.slice(2);
const slow = args.includes('--slow');
const cut = args.includes('--cut');
const folderArg = args.find((a) => !a.startsWith('--'));

if (!folderArg) {
  console.error('Uso: node tools/update-server.mjs <carpeta> [--slow] [--cut]');
  console.error('  La carpeta debe contener latest.yml y el instalador MyTv-Setup-<versión>.exe.');
  process.exit(1);
}
const root = resolve(folderArg);
if (!existsSync(root) || !statSync(root).isDirectory()) {
  console.error(`No existe la carpeta: ${root}`);
  process.exit(1);
}

const TYPES = { '.yml': 'text/yaml; charset=utf-8', '.exe': 'application/octet-stream', '.blockmap': 'application/octet-stream' };
const CHUNK = 20 * 1024; // con --slow: 20 KB cada 100 ms ≈ 200 KB/s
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
  const isInstaller = extname(file).toLowerCase() === '.exe';
  res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': size });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  const limit = cut && isInstaller ? Math.floor(size / 2) : size; // --cut: solo la mitad del instalador
  const throttled = slow && isInstaller;
  const stream = createReadStream(file, { highWaterMark: throttled ? CHUNK : 64 * 1024, end: Math.max(limit - 1, 0) });
  let sent = 0;
  console.log(`200 ${req.method} ${url.pathname} (${size} bytes${throttled ? ', lento' : ''}${cut && isInstaller ? ', se cortará a la mitad' : ''})`);

  stream.on('data', (chunk) => {
    sent += chunk.length;
    res.write(chunk);
    if (throttled) {
      stream.pause();
      setTimeout(() => stream.resume(), TICK_MS);
    }
  });
  stream.on('end', () => {
    if (limit < size) {
      console.log(`   cortada la conexión tras ${sent} de ${size} bytes`);
      res.destroy(); // sin terminar la respuesta: el cliente ve una descarga incompleta
    } else {
      res.end();
    }
  });
  stream.on('error', () => res.destroy());
  res.on('close', () => stream.destroy()); // el cliente canceló ("Omitir") o cerró
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Feed de actualizaciones en http://localhost:${PORT}/  (carpeta: ${root})`);
  console.log(`Modo: ${slow ? 'lento (~200 KB/s)' : 'normal'}${cut ? ', con corte a la mitad' : ''}`);
  console.log('Arranca MyTv con MYTV_UPDATE_FEED=http://localhost:' + PORT + ' para usarlo. Ctrl+C para parar.');
});
