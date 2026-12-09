// Puente seguro: expone SOLO window.mytvNative (contracts/platform-adapter.md §3.1).
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mytvNative', {
  getText(url, idleTimeoutMs) {
    return ipcRenderer.invoke('getText', url, idleTimeoutMs).then((r) => {
      if (r && r.ok) return r.text;
      // Formato del mensaje: "mytv:<kind>:<status>" (lo interpreta src/platform/windows/http.ts).
      throw new Error('mytv:' + (r && r.kind ? r.kind : 'unreachable') + ':' + (r && r.status ? r.status : ''));
    });
  },
  mpv: {
    start() {
      return ipcRenderer.invoke('mpv:start');
    },
    command(args) {
      return ipcRenderer.invoke('mpv:command', args);
    },
    set(name, value) {
      return ipcRenderer.invoke('mpv:set', name, value);
    },
    get(name) {
      return ipcRenderer.invoke('mpv:get', name);
    },
    observe(name) {
      ipcRenderer.send('mpv:observe', name);
    },
    onEvent(cb) {
      const handler = (_e, payload) => cb(payload);
      ipcRenderer.on('mpv:event', handler);
      return () => ipcRenderer.removeListener('mpv:event', handler);
    },
    stop() {
      return ipcRenderer.invoke('mpv:stop');
    }
  },
  setVideoMode(on) {
    ipcRenderer.send('setVideoMode', !!on);
  },
  quit() {
    ipcRenderer.send('quit');
  }
});
