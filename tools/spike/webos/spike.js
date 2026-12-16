// Prototipo temporal (JS sin compilar) para la spec 006: ¿funciona en la TV el código descargado?
// P-7 (descargar de GitHub Pages), P-8 (piezas del cargador), P-9 (User-Agent) y P-1 (arrancar MyTv).
// Se instala con el identificador de MyTv para ver sus datos, pero no toca ninguna clave mytv.v1.* ni
// la base "mytv": solo usa la base "mytv-spike" y una marca en sessionStorage.
(function () {
  var FEED = 'https://jose931.github.io/MyTv/prueba/';
  // SHA-256 y bytes de out/spike/v1.1.0/app.js: lo que tiene que llegar de GitHub Pages.
  var EXPECTED_SHA = '72a292b1d7edc46c5745ec02b8584d343e3c35b2945d14cab475b13260215e11';
  var EXPECTED_SIZE = 233167;
  var DB = 'mytv-spike';
  var MARK = 'mytv-spike';

  var launched = false;
  var xhr = null;

  // ---------- pantalla ----------

  var rows = {};
  /** Escribe una línea. ok: true (verde), false (rojo) o undefined (en marcha o solo informativa). */
  function show(id, title, text, ok) {
    if (launched) return;
    if (!rows[id]) {
      rows[id] = document.createElement('div');
      document.getElementById('rows').appendChild(rows[id]);
    }
    rows[id].className = 'row' + (ok === true ? ' ok' : ok === false ? ' bad' : '');
    rows[id].textContent = text;
    var b = document.createElement('b');
    b.textContent = title;
    rows[id].insertBefore(b, rows[id].firstChild);
  }
  function say(text) { if (!launched) document.getElementById('msg').textContent = text; }
  function why(e) { return (e && (e.message || e.name)) || String(e); }

  // ---------- P-7: descargar ----------

  /** Devuelve { status, bytes, seconds, sameUrl, buffer }. Solo falla si no hay respuesta. */
  function download(name) {
    var url = FEED + name + '?' + Date.now();
    return new Promise(function (resolve, reject) {
      var t0 = performance.now();
      xhr = new XMLHttpRequest();
      var r = xhr;
      r.open('GET', url);
      r.responseType = 'arraybuffer';
      r.timeout = 60000;
      r.onload = function () {
        resolve({
          status: r.status,
          bytes: r.response ? r.response.byteLength : 0,
          seconds: (performance.now() - t0) / 1000,
          sameUrl: r.responseURL === url,
          buffer: r.response,
        });
      };
      r.onerror = function () { reject(new Error('sin respuesta, o la TV la ha rechazado (certificado o permiso)')); };
      r.ontimeout = function () { reject(new Error('más de 60 segundos sin terminar')); };
      r.send();
    });
  }
  function describe(r) {
    return 'HTTP ' + r.status + ' · ' + r.bytes + ' bytes · ' + r.seconds.toFixed(2) + ' s · ' +
      (r.sameUrl ? 'sin redirección' : 'REDIRIGIDA a otra dirección');
  }

  // ---------- P-8: SHA-256 e IndexedDB ----------

  function sha256(buffer) {
    if (!window.crypto || !crypto.subtle) return Promise.reject(new Error('la TV no ofrece crypto.subtle'));
    return crypto.subtle.digest('SHA-256', buffer).then(function (d) {
      return [].map.call(new Uint8Array(d), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    });
  }

  /** Abre la base, hace una operación y la cierra. */
  function withStore(mode, op) {
    return new Promise(function (resolve, reject) {
      var open = indexedDB.open(DB, 1);
      open.onupgradeneeded = function () { open.result.createObjectStore('code', { keyPath: 'version' }); };
      open.onerror = function () { reject(open.error); };
      open.onsuccess = function () {
        var db = open.result;
        var tx = db.transaction('code', mode);
        var req = op(tx.objectStore('code'));
        tx.oncomplete = function () { db.close(); resolve(req.result); };
        tx.onerror = tx.onabort = function () { db.close(); reject(tx.error); };
      };
    });
  }
  function readCode() { return withStore('readonly', function (s) { return s.get('1.1.0'); }); }
  function saveCode(code) {
    return withStore('readwrite', function (s) { return s.put({ version: '1.1.0', code: code, savedAt: Date.now() }); });
  }
  function isGood(saved) {
    return sha256(new TextEncoder().encode(saved.code).buffer).then(function (h) { return h === EXPECTED_SHA; });
  }
  function ago(ms) {
    var s = Math.round((Date.now() - ms) / 1000);
    return s < 120 ? 'hace ' + s + ' s' : 'hace ' + Math.round(s / 60) + ' min';
  }

  /** Lo que se guardó la vez anterior, antes de volver a guardar nada. */
  function checkSaved() {
    var title = 'P-8 · Código guardado la vez anterior (IndexedDB)';
    return readCode().then(function (saved) {
      if (!saved) { show('saved', title, 'No hay nada: es la primera vez, o se ha borrado.'); return; }
      return isGood(saved).then(function (good) {
        show('saved', title, (good ? 'Sigue ahí y está bien' : 'Sigue ahí, pero ESTÁ MAL') + ' · guardado ' + ago(saved.savedAt), good);
      });
    }).catch(function (e) { show('saved', title, 'FALLO: ' + why(e), false); });
  }

  /** La marca tiene que seguir tras "Recargar" y desaparecer al cerrar la app. */
  function checkMark() {
    var title = 'P-8 · Marca en sessionStorage';
    var reloaded = performance.navigation && performance.navigation.type === 1;
    var mark = null;
    try { mark = sessionStorage.getItem(MARK); } catch (e) { show('mark', title, 'FALLO: ' + why(e), false); return; }
    if (reloaded) show('mark', title, mark ? 'Página recargada y la marca sigue' : 'Página recargada y la marca SE HA PERDIDO', !!mark);
    else if (mark) show('mark', title, 'OJO: MyTv se ha abierto de nuevo y la marca sigue (puesta ' + ago(Number(mark)) + ')', false);
    else show('mark', title, 'Recién abierta, sin marca, como debe ser. Pulsa "Recargar" para probarla.');
  }

  // ---------- P-1: arrancar la versión guardada, en esta misma página ----------

  function run() {
    say('Leyendo el código guardado…');
    readCode().then(function (saved) {
      if (launched) return;
      if (!saved) { say('Todavía no hay código guardado: espera a que termine la descarga.'); return; }
      launched = true;
      if (xhr) xhr.abort();
      document.removeEventListener('keydown', onKey);
      document.head.removeChild(document.getElementById('spikeStyle'));
      document.body.innerHTML = '<div id="app"></div>';
      var css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'app.css';
      css.onload = css.onerror = function () { execute(saved.code); };
      document.head.appendChild(css);
    }).catch(function (e) { say('No se ha podido leer el código: ' + why(e)); });
  }
  function execute(code) {
    // Si el código da un error al ejecutarse, se ve en pantalla en lugar de quedarse en negro.
    function onError(ev) { document.body.textContent = 'P-1 FALLO al ejecutar: ' + (ev.message || 'error'); }
    window.addEventListener('error', onError);
    var s = document.createElement('script');
    s.textContent = code;
    document.body.appendChild(s);
    window.removeEventListener('error', onError);
  }

  // ---------- botones y mando: flechas recorren los botones, OK pulsa, Atrás cierra ----------

  document.getElementById('btnRun').onclick = run;
  document.getElementById('btnReload').onclick = function () {
    sessionStorage.setItem(MARK, String(Date.now()));
    location.reload();
  };
  document.getElementById('btnClear').onclick = function () {
    if (xhr) xhr.abort();
    sessionStorage.removeItem(MARK);
    var del = indexedDB.deleteDatabase(DB);
    del.onsuccess = function () { say('Datos de la prueba borrados. Ya puedes cerrar con Atrás.'); };
    del.onerror = function () { say('No se han podido borrar: ' + why(del.error)); };
  };
  function onKey(ev) {
    if (ev.keyCode === 461) { ev.preventDefault(); window.close(); return; }
    var step = ev.keyCode === 39 || ev.keyCode === 40 ? 1 : ev.keyCode === 37 || ev.keyCode === 38 ? -1 : 0;
    if (!step) return;
    var buttons = [].slice.call(document.querySelectorAll('button'));
    var i = buttons.indexOf(document.activeElement);
    buttons[(i + step + buttons.length) % buttons.length].focus();
    ev.preventDefault();
  }
  document.addEventListener('keydown', onKey);

  // ---------- secuencia al abrir ----------

  var T_SMALL = 'P-7 · Fichero pequeño (la comprobación; 3 s como mucho)';
  var T_CODE = 'P-7 · Código (la descarga)';
  var T_SHA = 'P-8 · SHA-256, guardar y volver a leer';

  // El pequeño va primero y solo, como la comprobación real: sus segundos incluyen conectar con GitHub.
  var first = download('version.json');
  document.getElementById('btnRun').focus();
  show('small', T_SMALL, 'Descargando…');
  show('code', T_CODE, 'Esperando…');
  show('sha', T_SHA, 'Esperando…');
  show('saved', 'P-8 · Código guardado la vez anterior (IndexedDB)', 'Esperando…');
  checkMark();
  show('ua', 'P-9 · User-Agent', navigator.userAgent);

  first.then(function (r) {
    show('small', T_SMALL, describe(r), r.status === 200 && r.sameUrl && r.seconds <= 3);
  }, function (e) { show('small', T_SMALL, 'FALLO: ' + why(e), false); })
    .then(checkSaved)
    .then(function () {
      show('code', T_CODE, 'Descargando…');
      return download('app.js');
    })
    .then(function (r) {
      var ok = r.status === 200 && r.sameUrl;
      show('code', T_CODE, describe(r), ok && r.bytes === EXPECTED_SIZE);
      if (!ok) { show('sha', T_SHA, 'No se comprueba: la descarga no ha ido bien.', false); return; }
      var t0 = performance.now();
      return sha256(r.buffer).then(function (h) {
        if (h !== EXPECTED_SHA) throw new Error('el SHA-256 no coincide');
        return saveCode(new TextDecoder('utf-8').decode(r.buffer));
      }).then(readCode).then(isGood).then(function (good) {
        show('sha', T_SHA, good
          ? 'SHA-256 correcto · guardado y leído igual · ' + (performance.now() - t0).toFixed(0) + ' ms'
          : 'FALLO: lo leído no es igual que lo guardado', good);
      }).catch(function (e) { show('sha', T_SHA, 'FALLO: ' + why(e), false); });
    })
    .catch(function (e) {
      show('code', T_CODE, 'FALLO: ' + why(e), false);
      show('sha', T_SHA, 'No se comprueba: no hay código.', false);
    });
})();
