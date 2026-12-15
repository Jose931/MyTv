// Uso: node tools/spike/cuentas/probar.mjs ping | hash [50000] | mail
import { readFileSync } from 'node:fs';
const cfg = readFileSync(new URL('./tv/config.js', import.meta.url), 'utf8');
const { url, clave } = JSON.parse(cfg.slice(cfg.indexOf('{'), cfg.lastIndexOf('}') + 1));
const call = async (path, method = 'GET') => {
  const t = Date.now();
  const r = await fetch(url + path, { method, headers: { Authorization: 'Bearer ' + clave } });
  return `${r.status} ${(await r.text()).slice(0, 200)} (${Date.now() - t} ms)`;
};
const [what, arg] = process.argv.slice(2);
if (what === 'hash') for (let i = 1; i <= 10; i++) console.log(i, await call('/hash?vueltas=' + (arg || 100000)));
else if (what === 'mail') console.log(await call('/mail', 'POST'));
else console.log(await call('/ping'));
