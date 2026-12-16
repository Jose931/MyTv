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
  var done = {};
  var summaryTimer = null;

  function log(s) { logEl.textContent += s + '\n'; logEl.scrollTop = logEl.scrollHeight; }
  function since() { return ((Date.now() - t0) / 1000).toFixed(1) + ' s'; }

  function read(key) {
    try { return JSON.parse(localStorage.getItem('mytv.v1.' + key)); } catch (e) { return null; }
  }

  // ---------- P-2 ----------

  function isText(t) { return t.kind === 'subtitles' || t.kind === 'captions'; }

  function describe() {
    var a = v.audioTracks;
    var t = v.textTracks;
    var i;
    if (!a) log('  audio: la TV no da la lista');
    else for (i = 0; i < a.length; i++) log('  audio ' + (i + 1) + ': ' + (a[i].language || '?') + (a[i].enabled ? '  << activo' : ''));
    var n = 0;
    if (t) for (i = 0; i < t.length; i++) {
      if (isText(t[i])) log('  subtítulos ' + (++n) + ': ' + (t[i].language || '?') + (t[i].mode === 'showing' ? '  << activos' : ''));
    }
    if (!n) log('  subtítulos: ninguno');
  }

  /** Igual que hará la app: activar cada pista una vez, en cuanto la TV la anuncie. */
  function choose() {
    var a = v.audioTracks;
    var t = v.textTracks;
    var i;
    if (!done.audio && a && a.length > 1) {
      done.audio = true;
      for (i = 0; i < a.length; i++) a[i].enabled = i === 1;
      log(since() + ': pido el 2.º audio');
    }
    if (!done.text && t) {
      for (i = 0; i < t.length && !done.text; i++) {
        if (isText(t[i])) {
          done.text = true;
          t[i].mode = 'showing';
          log(since() + ': pido los primeros subtítulos');
        }
      }
    }
  }

  v.addEventListener('loadedmetadata', function () {
    log(since() + ': pistas conocidas');
    if (startSec > 0) v.currentTime = startSec;
    describe();
    choose();
  });
  ['audioTracks', 'textTracks'].forEach(function (name) {
    if (v[name] && v[name].addEventListener) v[name].addEventListener('addtrack', function () { if (t0) choose(); });
  });
  v.addEventListener('playing', function () {
    log(since() + ': se ve');
    if (started) return;
    started = true;
    summaryTimer = window.setTimeout(function () {
      log('--- A los 30 s ---');
      describe();
      log('Esperas después de empezar: ' + waits + (done.audio ? '' : ' · (no había 2.º audio)') + (done.text ? '' : ' · (no había subtítulos)'));
    }, 30000);
  });
  v.addEventListener('waiting', function () {
    if (!started) return;
    waits++;
    log(since() + ': ESPERANDO datos');
  });
  v.addEventListener('error', function () { log('ERROR de vídeo: ' + (v.error && v.error.code)); });

  function play(session, item) {
    var kind = item.kind === 'movie' ? 'movie' : 'series';
    window.clearTimeout(summaryTimer);
    logEl.textContent = '';
    t0 = Date.now();
    startSec = item.positionSec || 0;
    started = false;
    waits = 0;
    done = {};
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
    entries.slice(0, 8).forEach(function (e) {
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
