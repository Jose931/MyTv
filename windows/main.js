// Proceso principal de Electron: tres ventanas con los mismos límites, de abajo arriba: ventana normal
// (marco), ventana transparente con mpv y ventana de interfaz transparente.
'use strict';

const { app, BaseWindow, BrowserWindow, ipcMain, net: electronNet } = require('electron');
const path = require('path');
const { Mpv } = require('./mpv');

const SPIKE = process.env.MYTV_SPIKE === '1';
const DIST = process.env.MYTV_DIST || 'dist-windows';

let videoWin = null; // ventana normal (barra de título, mover, redimensionar, pantalla completa)
let canvasWin = null; // ventana transparente sin marco, encima de la anterior: aquí se incrusta mpv
let uiWin = null; // interfaz web, transparente, encima de las dos
let quitting = false;
const mpv = new Mpv(app);

function uiEntry() {
  if (SPIKE) return path.join(__dirname, '..', 'tools', 'spike', 'windows', 'index.html');
  return path.join(__dirname, '..', DIST, 'index.html');
}

function alive(w) {
  return w && !w.isDestroyed();
}

function syncBounds() {
  if (!alive(videoWin)) return;
  const b = videoWin.getContentBounds();
  if (alive(canvasWin)) canvasWin.setBounds(b);
  if (alive(uiWin)) uiWin.setBounds(b);
}

function createWindows() {
  videoWin = new BaseWindow({
    width: 1280,
    height: 720,
    minWidth: 640,
    minHeight: 360,
    title: 'MyTv',
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    show: false
  });

  // mpv NO puede ir dentro de videoWin: toda ventana de Electron lleva encima una capa Direct3D de
  // Chromium que tapa a mpv (solo se oiría el audio). En una ventana transparente esa capa deja ver
  // lo que hay debajo, así que mpv se incrusta en esta ventana sin marco y transparente.
  canvasWin = new BaseWindow({
    parent: videoWin,
    transparent: true,
    frame: false,
    focusable: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: false,
    show: false,
    backgroundColor: '#00000000'
  });

  uiWin = new BrowserWindow({
    parent: canvasWin,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: false,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  for (const ev of ['move', 'resize', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen', 'restore']) {
    videoWin.on(ev, syncBounds);
  }
  // Si se pulsa la ventana de vídeo (o su icono en la barra de tareas), el foco pasa a la interfaz.
  videoWin.on('focus', () => {
    if (alive(uiWin)) uiWin.focus();
  });

  uiWin.loadFile(uiEntry());
  uiWin.once('ready-to-show', () => {
    videoWin.show();
    syncBounds();
    canvasWin.showInactive();
    uiWin.show();
    uiWin.focus();
  });

  mpv.onEvent((e) => {
    if (alive(uiWin)) uiWin.webContents.send('mpv:event', e);
  });

  const closeAll = () => {
    if (quitting) return;
    quitting = true;
    mpv.stop().finally(() => app.quit());
  };
  videoWin.on('closed', closeAll);
  canvasWin.on('closed', closeAll);
  uiWin.on('closed', closeAll);
}

/** HWND de la ventana transparente de vídeo como cadena decimal (para --wid). */
function videoHwnd() {
  const buf = canvasWin.getNativeWindowHandle();
  return buf.length >= 8 ? buf.readBigUInt64LE(0).toString() : String(buf.readUInt32LE(0));
}

// ---------- HTTP (sin CORS) con tiempo SIN datos ----------
ipcMain.handle('getText', async (_e, url, idleTimeoutMs) => {
  if (!electronNet.isOnline()) return { ok: false, kind: 'offline' };
  const controller = new AbortController();
  let timedOut = false;
  let timer = null;
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, idleTimeoutMs || 30000);
  };
  try {
    arm();
    const res = await fetch(url, { signal: controller.signal, headers: { 'User-Agent': 'MyTv' } });
    if (res.status >= 400) {
      return { ok: false, kind: 'http', status: res.status };
    }
    const decoder = new TextDecoder('utf-8');
    const reader = res.body.getReader();
    let text = '';
    for (;;) {
      arm();
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return { ok: true, text };
  } catch (err) {
    if (timedOut) return { ok: false, kind: 'timeout' };
    return { ok: false, kind: electronNet.isOnline() ? 'unreachable' : 'offline' };
  } finally {
    clearTimeout(timer);
  }
});

// ---------- mpv ----------
ipcMain.handle('mpv:start', () => mpv.start(videoHwnd()));
ipcMain.handle('mpv:command', (_e, args) => mpv.command(args));
ipcMain.handle('mpv:set', (_e, name, value) => mpv.set(name, value));
ipcMain.handle('mpv:get', (_e, name) => mpv.get(name));
ipcMain.on('mpv:observe', (_e, name) => mpv.observe(name));
ipcMain.handle('mpv:stop', () => mpv.stop());

// ---------- Ventana ----------
ipcMain.on('setVideoMode', (_e, on) => {
  if (!uiWin || uiWin.isDestroyed()) return;
  uiWin.setBackgroundColor(on ? '#00000000' : '#FF101018');
  // La página pinta su fondo: la clase "video-mode" lo deja transparente (ver app.css).
  uiWin.webContents
    .executeJavaScript("document.documentElement.classList." + (on ? "add" : "remove") + "('video-mode')")
    .catch(() => {});
});
ipcMain.on('quit', () => app.quit());

app.whenReady().then(createWindows);
app.on('window-all-closed', () => app.quit());
