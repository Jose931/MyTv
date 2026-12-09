// Spike temporal (JS sin compilar). No guarda credenciales ni las escribe en el log.
(function () {
  var logEl = document.getElementById('log');
  function log(s) { logEl.textContent += s + '\n'; logEl.scrollTop = logEl.scrollHeight; }
  function val(id) { return document.getElementById(id).value.trim(); }
  function base() {
    var s = val('server');
    if (!/^https?:\/\//.test(s)) s = 'http://' + s;
    return s.replace(/\/+$/, '');
  }

  document.getElementById('btnFetch').onclick = function () {
    var url = base() + '/player_api.php?username=' + encodeURIComponent(val('user')) +
      '&password=' + encodeURIComponent(val('pass')) + '&action=get_vod_streams';
    var t0 = Date.now();
    var chunks = [];
    var bytes = 0;
    log('Pidiendo get_vod_streams…');
    var bridge = new PalmServiceBridge();
    bridge.onservicecallback = function (msg) {
      var r = JSON.parse(msg);
      if (r.returnValue === false) { log('ERROR: ' + r.errorCode + (r.status ? ' ' + r.status : '')); return; }
      if (r.event === 'start') log('HTTP ' + r.status);
      if (r.event === 'chunk') { chunks[r.seq] = r.data; bytes += r.data.length; }
      if (r.event === 'end') {
        var text = chunks.join('');
        try {
          var arr = JSON.parse(text);
          log('OK: ' + arr.length + ' títulos, ' + bytes + ' caracteres, ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
        } catch (e) { log('JSON no válido: ' + e.message); }
      }
    };
    bridge.call('luna://com.mytv.app.service/fetch', JSON.stringify({ url: url, idleTimeoutMs: 30000, subscribe: true }));
  };

  var v = document.getElementById('v');
  function tracks() {
    var a = v.audioTracks ? v.audioTracks.length : 'n/d';
    var t = v.textTracks ? v.textTracks.length : 'n/d';
    log('audioTracks: ' + a + ' · textTracks: ' + t);
    var i;
    if (v.audioTracks) for (i = 0; i < v.audioTracks.length; i++) log('  audio ' + i + ': ' + v.audioTracks[i].language + ' ' + v.audioTracks[i].label);
    if (v.textTracks) for (i = 0; i < v.textTracks.length; i++) log('  texto ' + i + ': ' + v.textTracks[i].language + ' ' + v.textTracks[i].label);
  }
  v.addEventListener('loadedmetadata', tracks);
  v.addEventListener('error', function () { log('ERROR de vídeo: ' + (v.error && v.error.code)); });
  document.getElementById('btnLive').onclick = function () {
    v.src = base() + '/live/' + encodeURIComponent(val('user')) + '/' + encodeURIComponent(val('pass')) + '/' + val('liveId') + '.m3u8';
  };
  document.getElementById('btnVod').onclick = function () {
    v.src = base() + '/movie/' + encodeURIComponent(val('user')) + '/' + encodeURIComponent(val('pass')) + '/' + val('vodId') + '.' + val('vodExt');
  };
})();
