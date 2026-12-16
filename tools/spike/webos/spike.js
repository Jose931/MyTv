// Spike temporal (JS sin compilar) para la spec 005: P-2 (cambiar de pistas al empezar) y P-5 (TheIntroDB).
// Se instala con el identificador de MyTv, así que lee (solo lee) la cuenta y Seguir viendo que MyTv
// tiene guardados en la TV. No escribe nada ni pone direcciones o datos de la IPTV en el log.
(function () {
  var logEl = document.getElementById('log');
  var listEl = document.getElementById('list');
  var v = document.getElementById('v');
  var t0 = 0;
  var startSec = 0;
  var started = false;
  var waits = 0;

  function log(s) { logEl.textContent += s + '\n'; logEl.scrollTop = logEl.scrollHeight; }
  function since() { return ((Date.now() - t0) / 1000).toFixed(1) + ' s'; }

  function read(key) {
    try { return JSON.parse(localStorage.getItem('mytv.v1.' + key)); } catch (e) { return null; }
  }

  // ---------- P-2: audio y subtítulos ----------
  // La TV pinta los subtítulos incrustados sin anunciarlos en textTracks. Aquí se prueba el servicio
  // multimedia de webOS (sin documentar) para volver a ponerlos tras cambiar de audio.

  var calls = [];
  function media(method, params, done) {
    if (!v.mediaId) { log('La TV no da mediaId: no se puede llamar a ' + method); return; }
    params.mediaId = v.mediaId;
    var bridge = new PalmServiceBridge();
    calls.push(bridge);
    bridge.onservicecallback = function (msg) { done(JSON.parse(msg)); };
    bridge.call('luna://com.webos.media/' + method, JSON.stringify(params));
  }
  function ask(method, params, then) {
    var label = method + ' ' + JSON.stringify(params);
    media(method, params, function (r) {
      log(label + ': ' + (r.returnValue === false ? 'NO (' + (r.errorText || r.errorCode) + ')' : 'aceptado'));
      if (then && r.returnValue !== false) then();
    });
  }

  function describe() {
    var a = v.audioTracks;
    var i;
    var n = 0;
    if (!a) log('  audio: la TV no da la lista');
    else for (i = 0; i < a.length; i++) log('  audio ' + (i + 1) + ': ' + (a[i].language || '?') + (a[i].enabled ? '  << activo' : ''));
    for (i = 0; v.textTracks && i < v.textTracks.length; i++) n++;
    log('  subtítulos anunciados a la app: ' + n + ' · mediaId: ' + (v.mediaId ? 'sí' : 'no'));
  }

  /** Por si la TV cuenta a la app qué subtítulos tiene (se cree que no). */
  function askSource() {
    media('subscribe', { subscribe: true }, function (r) {
      if (r.returnValue === false) { log('Lista de pistas de la TV: NO (' + (r.errorText || r.errorCode) + ')'); return; }
      if (r.sourceInfo) {
        var p = (r.sourceInfo.programInfo || [])[0] || {};
        var subs = p.subtitleTrackInfo || r.sourceInfo.subtitleTrackInfo || [];
        log('Lista de pistas de la TV: ' + subs.length + ' subtítulos ' + subs.map(function (x) { return x.language || '?'; }).join(', '));
      }
    });
  }

  function control(label, fn) {
    var b = document.createElement('button');
    b.textContent = label;
    b.onclick = fn;
    document.getElementById('controls').appendChild(b);
  }
  control('A) Cambiar de audio', function () {
    var a = v.audioTracks;
    var i;
    var on = 0;
    if (!a || a.length < 2) { log('Este vídeo no tiene otro audio.'); return; }
    for (i = 0; i < a.length; i++) if (a[i].enabled) on = i;
    var next = (on + 1) % a.length;
    for (i = 0; i < a.length; i++) a[i].enabled = i === next;
    log(since() + ': pido el audio ' + (next + 1) + ' (' + (a[next].language || '?') + ')');
  });
  control('B) Activar subtítulos', function () { ask('setSubtitleEnable', { enable: true }); });
  [1, 2, 3].forEach(function (n) {
    control('C' + n + ') Elegir subtítulos ' + n, function () {
      ask('setSubtitleEnable', { enable: true }, function () {
        window.setTimeout(function () { ask('selectTrack', { type: 'text', index: n - 1 }); }, 500);
      });
    });
  });
  control('D) Quitar subtítulos', function () { ask('setSubtitleEnable', { enable: false }); });

  v.addEventListener('loadedmetadata', function () {
    log(since() + ': pistas conocidas');
    if (startSec > 0) v.currentTime = startSec;
    describe();
    askSource();
  });
  v.addEventListener('playing', function () {
    log(since() + ': se ve');
    started = true;
  });
  v.addEventListener('waiting', function () {
    if (!started) return;
    waits++;
    log(since() + ': ESPERANDO datos (van ' + waits + ')');
  });
  v.addEventListener('error', function () { log('ERROR de vídeo: ' + (v.error && v.error.code)); });

  function play(session, item) {
    var kind = item.kind === 'movie' ? 'movie' : 'series';
    logEl.textContent = '';
    t0 = Date.now();
    startSec = item.positionSec || 0;
    started = false;
    waits = 0;
    log('Cargando…');
    v.src = session.server + '/' + kind + '/' + encodeURIComponent(session.username) + '/' +
      encodeURIComponent(session.password) + '/' + item.itemId + '.' + (item.ext || 'mp4');
    v.load();
    v.play();
  }

  function addTitles() {
    var session = read('iptv');
    if (!session || !session.password) { log('No encuentro la cuenta de MyTv en esta TV.'); return; }
    var entries = [];
    var i;
    var j;
    for (i = 0; i < localStorage.length; i++) {
      var key = localStorage.key(i);
      if (key.indexOf('mytv.v1.lists.') !== 0) continue;
      var list = read(key.slice('mytv.v1.'.length)) || [];
      for (j = 0; j < list.length; j++) if (list[j].list === 'progress' && list[j].data) entries.push(list[j]);
    }
    entries.sort(function (a, b) { return b.changedAt - a.changedAt; });
    if (!entries.length) log('Seguir viendo está vacío: ve un poco de una película en MyTv y vuelve a instalar la prueba.');
    entries.slice(0, 5).forEach(function (e) {
      var item = e.data;
      var b = document.createElement('button');
      b.textContent = item.title + (item.kind === 'episode' ? ' · T' + item.season + ' E' + item.episode : '');
      b.onclick = function () { play(session, item); };
      listEl.appendChild(b);
    });
  }

  // ---------- P-5 ----------

  var bridge = null;
  document.getElementById('btnIntro').onclick = function () {
    var url = 'https://api.theintrodb.org/v4/media?tmdb_id=1396&season=1&episode=2&details=true';
    log('Pidiendo a TheIntroDB…');
    bridge = new PalmServiceBridge();
    bridge.onservicecallback = function (msg) {
      var r = JSON.parse(msg);
      if (r.returnValue === false) log('P-5 ERROR: ' + (r.errorCode || r.errorText) + (r.status ? ' ' + r.status : ''));
      else if (r.event === 'start') log('P-5: HTTP ' + r.status);
      else if (r.event === 'end') log('P-5: respuesta completa (' + r.bytes + ' bytes)');
    };
    bridge.call('luna://com.mytv.app.service/fetch', JSON.stringify({ url: url, idleTimeoutMs: 30000, subscribe: true }));
  };

  // ---------- mando: arriba y abajo recorren los botones; OK pulsa ----------

  document.addEventListener('keydown', function (ev) {
    if (ev.keyCode !== 38 && ev.keyCode !== 40) return;
    var buttons = [].slice.call(document.querySelectorAll('button'));
    var i = buttons.indexOf(document.activeElement);
    var next = i < 0 ? 0 : (i + (ev.keyCode === 40 ? 1 : buttons.length - 1)) % buttons.length;
    buttons[next].focus();
    ev.preventDefault();
  });

  addTitles();
  document.querySelector('button').focus();
})();
