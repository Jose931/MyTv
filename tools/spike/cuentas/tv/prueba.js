// Prueba temporal (spec 004, T006). JS sin compilar para Chromium 53.
(function () {
  var KEY = 'prueba.log';
  var lines = [];
  try { lines = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { lines = []; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  // Lo más reciente, arriba. Se guarda en disco para verlo aunque la TV cierre la app.
  function log(text) {
    var d = new Date();
    lines.unshift(pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + '  ' + text);
    lines = lines.slice(0, 18);
    localStorage.setItem(KEY, JSON.stringify(lines));
    document.getElementById('log').textContent = lines.join('\n');
  }
  function ping() {
    var out = document.getElementById('ping');
    var t = Date.now();
    out.textContent = 'Conectando…';
    function done(ok, text) {
      out.textContent = (ok ? 'CONEXIÓN CORRECTA' : 'FALLO DE CONEXIÓN') + ' – ' + text;
      out.style.color = ok ? '#5f5' : '#f66';
      log('ping: ' + (ok ? 'correcto' : 'fallo') + ' (' + text + ')');
    }
    var x = new XMLHttpRequest();
    x.open('GET', PRUEBA.url + '/ping');
    x.timeout = 10000;
    x.setRequestHeader('Authorization', 'Bearer ' + PRUEBA.clave);
    x.onload = function () { done(x.status === 200, 'HTTP ' + x.status + ', ' + (Date.now() - t) + ' ms'); };
    x.onerror = function () { done(false, 'sin respuesta: certificado, CORS o red'); };
    x.ontimeout = function () { done(false, 'más de 10 s'); };
    x.send();
  }
  document.addEventListener('visibilitychange', function () { log('visibilitychange: ' + (document.hidden ? 'OCULTA' : 'VISIBLE')); });
  window.addEventListener('blur', function () { log('blur'); });
  window.addEventListener('focus', function () { log('focus'); });
  document.addEventListener('webOSRelaunch', function () { log('webOSRelaunch'); });
  var again = document.getElementById('again');
  var clear = document.getElementById('clear');
  again.onclick = ping;
  clear.onclick = function () { lines = []; log('registro borrado'); };
  document.addEventListener('keydown', function (e) {
    if (e.keyCode === 37) again.focus();
    if (e.keyCode === 39) clear.focus();
  });
  var ua = /Chrome\/(\d+)/.exec(navigator.userAgent);
  log('--- APP ABIERTA DESDE CERO (Chromium ' + (ua ? ua[1] : '?') + ', origen ' + location.protocol + ') ---');
  again.focus();
  ping();
})();
