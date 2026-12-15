// Prueba temporal (spec 004, T006): P-1 (/ping), P-2 (/hash) y P-3 (/mail).
// Secretos: CLAVE (aleatoria), BREVO_API_KEY, MAIL_FROM y MAIL_TO. El destinatario nunca viene de la petición.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function hash(password, iterations) {
  const enc = new TextEncoder();
  // Igual que D-04: PBKDF2-SHA256(HMAC(PEPPER, contraseña), sal, vueltas), con valores inventados.
  const pepper = await crypto.subtle.importKey('raw', enc.encode('pepper-de-prueba'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', pepper, enc.encode(password));
  const key = await crypto.subtle.importKey('raw', mac, 'PBKDF2', false, ['deriveBits']);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return new Uint8Array(bits).length;
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (!env.CLAVE || request.headers.get('Authorization') !== 'Bearer ' + env.CLAVE) return json({ error: 'CLAVE' }, 401);
    const url = new URL(request.url);
    if (url.pathname === '/ping') return json({ ok: true, now: Date.now() });
    if (url.pathname === '/hash') {
      const iterations = url.searchParams.get('vueltas') === '50000' ? 50000 : 100000;
      return json({ ok: (await hash('contraseña de prueba', iterations)) === 32, iterations });
    }
    if (url.pathname === '/mail' && request.method === 'POST') {
      if (!env.BREVO_API_KEY || !env.MAIL_FROM || !env.MAIL_TO) return json({ error: 'FALTAN_SECRETOS' }, 500);
      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender: { name: 'MyTv', email: env.MAIL_FROM },
          to: [{ email: env.MAIL_TO }],
          subject: 'Pon una contraseña nueva en MyTv (prueba)',
          textContent: 'Esto es una prueba de envío de MyTv. No tienes que hacer nada.',
        }),
      });
      // De Brevo solo se devuelve el código de error, sin el mensaje (puede llevar direcciones).
      const body = await r.json().catch(() => ({}));
      return json({ ok: r.ok, status: r.status, code: body.code || null }, r.ok ? 200 : 502);
    }
    return json({ error: 'RUTA' }, 404);
  },
};
