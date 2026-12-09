// Servicio webOS de MyTv (JavaScript CommonJS sin compilar, compatible con Node.js 8).
// Método "fetch": descarga una URL y devuelve el cuerpo en trozos de texto UTF-8 (<= 256 KB).
// Privacidad (FR-035): la URL lleva usuario y contraseña, así que NUNCA se escribe en disco ni en
// el log del sistema (no hay console.* con la URL ni con el contenido).
'use strict';

var http = require('http');
var https = require('https');
var urlLib = require('url');
var StringDecoder = require('string_decoder').StringDecoder;
var Service = require('webos-service');

var service = new Service('com.mytv.app.service');

var MAX_REDIRECTS = 5;
// 80 000 caracteres como mucho = 240 000 bytes en UTF-8 (3 bytes por carácter en el peor caso
// del plano básico; los pares sustitutos son 4 bytes por 2 caracteres) → siempre <= 256 KB.
var CHUNK_CHARS = 80000;

function classify(err) {
  if (err && err.mytvKind) return err.mytvKind;
  var code = err && err.code;
  if (code === 'ETIMEDOUT' || code === 'ESOCKETTIMEDOUT') return 'timeout';
  return 'unreachable';
}

function download(url, idleTimeoutMs, handlers, redirectsLeft) {
  var parsed;
  try {
    parsed = urlLib.parse(url);
  } catch (e) {
    handlers.onError('unreachable');
    return;
  }
  var lib = parsed.protocol === 'https:' ? https : parsed.protocol === 'http:' ? http : null;
  if (!lib) {
    handlers.onError('unreachable');
    return;
  }

  var finished = false;
  function fail(kind, status) {
    if (finished) return;
    finished = true;
    handlers.onError(kind, status);
  }

  var req = lib.get(
    {
      protocol: parsed.protocol,
      hostname: parsed.hostname,
      port: parsed.port,
      path: parsed.path,
      headers: { 'User-Agent': 'MyTv', Accept: 'application/json, */*' }
    },
    function (res) {
      var status = res.statusCode;
      if ([301, 302, 303, 307, 308].indexOf(status) >= 0 && res.headers.location) {
        res.resume();
        finished = true;
        if (redirectsLeft <= 0) {
          handlers.onError('unreachable');
          return;
        }
        download(urlLib.resolve(url, res.headers.location), idleTimeoutMs, handlers, redirectsLeft - 1);
        return;
      }
      if (status >= 400) {
        res.resume();
        fail('http', status);
        return;
      }
      handlers.onStart(status);
      var decoder = new StringDecoder('utf8');
      var pending = '';
      var total = 0;

      function flush(all) {
        while (pending.length >= CHUNK_CHARS || (all && pending.length > 0)) {
          var cut = Math.min(CHUNK_CHARS, pending.length);
          // No partir un par sustituto.
          if (cut < pending.length) {
            var c = pending.charCodeAt(cut - 1);
            if (c >= 0xd800 && c <= 0xdbff) cut -= 1;
          }
          handlers.onChunk(pending.slice(0, cut));
          pending = pending.slice(cut);
        }
      }

      res.on('data', function (buf) {
        total += buf.length;
        pending += decoder.write(buf);
        flush(false);
      });
      res.on('end', function () {
        if (finished) return;
        pending += decoder.end();
        flush(true);
        finished = true;
        handlers.onEnd(total);
      });
      res.on('error', function () {
        fail('unreachable');
      });
      res.on('aborted', function () {
        fail('unreachable');
      });
    }
  );

  // Tiempo SIN recibir datos (no total): el timeout del socket se reinicia con cada actividad.
  req.setTimeout(idleTimeoutMs, function () {
    var e = new Error('timeout');
    e.mytvKind = 'timeout';
    req.abort();
    fail('timeout');
  });
  req.on('error', function (err) {
    fail(classify(err));
  });
}

service.register('fetch', function (message) {
  var payload = message.payload || {};
  var url = payload.url;
  var idleTimeoutMs = payload.idleTimeoutMs || 30000;
  var seq = 0;

  if (typeof url !== 'string' || url.length === 0) {
    message.respond({ returnValue: false, errorCode: 'unreachable' });
    return;
  }

  download(
    url,
    idleTimeoutMs,
    {
      onStart: function (status) {
        message.respond({ returnValue: true, subscribed: !!message.isSubscription, event: 'start', status: status });
      },
      onChunk: function (data) {
        message.respond({ returnValue: true, event: 'chunk', seq: seq++, data: data });
      },
      onEnd: function (bytes) {
        message.respond({ returnValue: true, event: 'end', bytes: bytes });
      },
      onError: function (kind, status) {
        var r = { returnValue: false, errorCode: kind };
        if (status) r.status = status;
        message.respond(r);
      }
    },
    MAX_REDIRECTS
  );
});
