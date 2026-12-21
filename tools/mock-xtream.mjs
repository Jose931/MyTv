// Servidor Xtream Codes simulado para desarrollo y validación (sin dependencias).
// Uso: node tools/mock-xtream.mjs [--port 8787] [--titles N] [--media <fichero de vídeo>] [--duration <segundos>] [--renew]
// Usuarios (contraseña "demo" salvo indicación): demo, caducada, porcaducar, limite, lento, roto.
// --renew: el proveedor ha renovado la cuenta "caducada" (activa y con fecha futura).
// También responde como TheIntroDB en /v4/media (spec 005): compilar con MYTV_INTRO_URL=http://localhost:8787/v4.
// --duration: duración real del vídeo de --media, en segundos (600 si no se indica), para que los momentos encajen.
//   tmdb_id 1001 (Agentes Especiales): introducción y créditos · 1004 (La Casa del Faro): de un vídeo con otra
//   duración · 1005 (Galaxia Lejana): no responde nunca · los demás (Misterios de Medianoche): 404.
import http from 'node:http';
import { readFileSync, statSync, createReadStream, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const PORT = Number(opt('--port') || 8787);
const TITLES = opt('--titles') ? Number(opt('--titles')) : 0;
const MEDIA = opt('--media');
const RENEW = args.includes('--renew');
const DURATION = Number(opt('--duration') || 600);

const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const now = () => Math.floor(Date.now() / 1000);

/** catalog.json se vuelve a leer en CADA petición (se puede editar a mano con el servidor en marcha). */
function loadCatalog() {
  if (TITLES > 0) return synthetic(TITLES);
  return JSON.parse(readFileSync(join(here, 'mock-data', 'catalog.json'), 'utf8'));
}

let syntheticCache = null;
function synthetic(n) {
  if (syntheticCache && syntheticCache.n === n) return syntheticCache.data;
  const data = { live_categories: [], vod_categories: [], series_categories: [], live: [], vod: [], series: [], series_info: {} };
  for (let c = 1; c <= 20; c++) data.vod_categories.push({ category_id: String(c), category_name: 'Categoría de películas ' + c, parent_id: 0 });
  for (let c = 1; c <= 8; c++) data.series_categories.push({ category_id: String(100 + c), category_name: 'Categoría de series ' + c, parent_id: 0 });
  for (let c = 1; c <= 6; c++) data.live_categories.push({ category_id: String(200 + c), category_name: 'Grupo de canales ' + c, parent_id: 0 });
  const base = now();
  for (let i = 1; i <= n; i++) {
    data.vod.push({ num: i, name: 'Película número ' + i + (i % 7 === 0 ? ' Acción' : i % 11 === 0 ? ' Camión' : ''), stream_id: 1000 + i, stream_icon: '', added: String(base - i * 600), rating: String((i % 10) + 0.5), category_id: String((i % 20) + 1), container_extension: i % 2 ? 'mp4' : 'mkv' });
  }
  const seriesCount = Math.max(1, Math.floor(n / 10));
  for (let i = 1; i <= seriesCount; i++) {
    data.series.push({ num: i, name: 'Serie número ' + i, series_id: 500000 + i, cover: '', last_modified: String(base - i * 900), rating: '7', category_id: String(101 + (i % 8)) });
  }
  for (let i = 1; i <= 300; i++) {
    data.live.push({ num: i, name: 'Canal ' + i, stream_id: 900000 + i, stream_icon: '', epg_channel_id: i % 3 ? 'canal' + i : '', category_id: String(201 + (i % 6)) });
  }
  syntheticCache = { n, data };
  return data;
}

const DAY = 86400;
function userFor(username, password) {
  const ok = (extra) => ({ auth: 1, status: 'Active', exp_date: String(now() + 365 * DAY), max_connections: '2', active_cons: '0', allowed_output_formats: ['m3u8', 'ts'], ...extra });
  if (password !== 'demo') return null;
  switch (username) {
    case 'demo': return ok({});
    case 'caducada': return RENEW ? ok({}) : ok({ status: 'Expired', exp_date: String(Math.floor(Date.UTC(2026, 11, 1, 12) / 1000)) });
    case 'porcaducar': return ok({ exp_date: String(now() + 5 * DAY) });
    case 'limite': return ok({ max_connections: '1', active_cons: '1' });
    case 'lento': return ok({});
    case 'roto': return ok({});
    default: return null;
  }
}

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(body));
}

function epgFor(streamId, cat) {
  const ch = cat.live.find((c) => String(c.stream_id) === String(streamId));
  if (!ch || !ch.epg_channel_id) return { epg_listings: [] };
  const start = Math.floor(now() / 1800) * 1800 - 1800; // empieza hace 30 min a 60 min
  const titles = ['Informativo', 'Magazine de la tarde', 'Cine en casa', 'Documental', 'Concurso', 'Tertulia', 'Serie de sobremesa', 'Telenoticias', 'Deportes', 'Música'];
  const out = [];
  for (let i = 0; i < 10; i++) {
    const s = start + i * 3600;
    out.push({ id: String(i), epg_id: '1', title: b64(titles[i] + ' ñ'), lang: 'es', start: '', end: '', description: b64('Descripción'), channel_id: ch.epg_channel_id, start_timestamp: String(s), stop_timestamp: String(s + 3600) });
  }
  return { epg_listings: out };
}

/** TheIntroDB simulado (contracts/momentos.md): introducción del segundo 30 al 90 y créditos a 90 s del final. */
function handleIntro(url, res) {
  const id = url.searchParams.get('tmdb_id');
  if (id === '1005') return; // no responde nunca
  if (id !== '1001' && id !== '1004') return json(res, 404, { error: 'media_not_found' });
  return json(res, 200, {
    type: 'tv',
    season: Number(url.searchParams.get('season')),
    episode: Number(url.searchParams.get('episode')),
    group_duration_ms: (id === '1004' ? DURATION + 600 : DURATION) * 1000,
    intro: [{ start_ms: 30000, end_ms: 90000 }],
    credits: [{ start_ms: (DURATION - 90) * 1000, end_ms: null }],
  });
}

function handleApi(url, res) {
  const q = url.searchParams;
  const username = q.get('username') || '';
  const password = q.get('password') || '';
  if (username === 'lento') return; // no responde nunca
  const user = userFor(username, password);
  if (!user) return json(res, 200, { user_info: { auth: 0 } });
  const action = q.get('action');
  if (!action) return json(res, 200, { user_info: { username, password, ...user }, server_info: { url: 'localhost', port: String(PORT), server_protocol: 'http' } });
  const cat = loadCatalog();
  switch (action) {
    case 'get_live_categories': return json(res, 200, cat.live_categories);
    case 'get_vod_categories': return json(res, 200, cat.vod_categories);
    case 'get_series_categories': return json(res, 200, cat.series_categories);
    case 'get_live_streams': return json(res, 200, cat.live);
    // Como el proveedor real (spec 007): la lista de películas no trae el año; solo la ficha (get_vod_info) lo da.
    case 'get_vod_streams': return json(res, 200, cat.vod.map(({ releasedate, ...rest }) => rest));
    case 'get_series': return json(res, 200, cat.series);
    case 'get_vod_info': {
      const v = cat.vod.find((x) => String(x.stream_id) === q.get('vod_id'));
      if (!v) return json(res, 200, { info: {} });
      const info = {};
      if (v.plot) info.plot = v.plot;
      if (v.releasedate) info.releasedate = v.releasedate;
      if (v.rating) info.rating = v.rating;
      if (v.genre) info.genre = v.genre;
      if (v.duration_secs) info.duration_secs = v.duration_secs;
      return json(res, 200, { info, movie_data: { stream_id: v.stream_id, name: v.name, container_extension: v.container_extension } });
    }
    case 'get_series_info': {
      const id = q.get('series_id');
      if (cat.series_info && cat.series_info[id]) return json(res, 200, cat.series_info[id]);
      // Series sintéticas: 2 temporadas de 3 episodios.
      const eps = (s) => [1, 2, 3].map((n) => ({ id: String(id) + s + n, episode_num: n, title: 'Episodio ' + n, container_extension: 'mp4', info: { duration_secs: 1800 } }));
      return json(res, 200, { info: { plot: 'Serie de ejemplo.' }, seasons: [{ season_number: 1, name: 'Temporada 1' }, { season_number: 2, name: 'Temporada 2' }], episodes: { 1: eps(1), 2: eps(2) } });
    }
    case 'get_short_epg': return json(res, 200, epgFor(q.get('stream_id'), cat));
    default: return json(res, 200, []);
  }
}

function handleMedia(url, req, res) {
  const m = /^\/(live|movie|series)\/([^/]+)\/([^/]+)\//.exec(url.pathname);
  const user = m ? decodeURIComponent(m[2]) : '';
  const pass = m ? decodeURIComponent(m[3]) : '';
  if (!m || !userFor(user, pass)) { res.writeHead(401); return res.end(); }
  if (user === 'roto') { res.writeHead(404); return res.end(); }
  if (user === 'limite') { res.writeHead(403); return res.end(); }
  if (!MEDIA || !existsSync(MEDIA)) { res.writeHead(404); return res.end(); }
  const size = statSync(MEDIA).size;
  const range = req.headers.range;
  const type = MEDIA.endsWith('.mkv') ? 'video/x-matroska' : 'video/mp4';
  if (range) {
    const r = /bytes=(\d*)-(\d*)/.exec(range);
    const start = r[1] ? Number(r[1]) : 0;
    const end = r[2] ? Number(r[2]) : size - 1;
    res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1, 'Access-Control-Allow-Origin': '*' });
    createReadStream(MEDIA, { start, end }).pipe(res);
  } else {
    res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': size, 'Access-Control-Allow-Origin': '*' });
    createReadStream(MEDIA).pipe(res);
  }
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname === '/player_api.php') return handleApi(url, res);
      if (url.pathname === '/v4/media') return handleIntro(url, res);
      return handleMedia(url, req, res);
    } catch (e) {
      res.writeHead(500);
      res.end();
    }
  })
  .listen(PORT, () => {
    console.log(`Servidor Xtream simulado en http://localhost:${PORT}  (usuario demo / contraseña demo)`);
    if (TITLES) console.log(`Catálogo sintético de ${TITLES} películas.`);
    if (MEDIA) console.log(`Vídeo de prueba: ${MEDIA}`);
  });
