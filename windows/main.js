// Proceso principal de Electron: tres ventanas con los mismos límites, de abajo arriba: ventana normal
// (marco), ventana transparente con mpv y ventana de interfaz transparente.
'use strict';

const { app, BaseWindow, BrowserWindow, ipcMain, net: electronNet, screen } = require('electron');
const path = require('path');
const { autoUpdater, CancellationToken } = require('electron-updater');
const { Mpv } = require('./mpv');
const { readState, writeState, pickDisplay } = require('./window-state');

const SPIKE = process.env.MYTV_SPIKE === '1';
const DIST = process.env.MYTV_DIST || 'dist-windows';

let videoWin = null; // ventana normal (barra de título, mover, redimensionar); maximizar = pantalla completa, spec 008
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
  // Si se cerró a pantalla completa, se abre igual, en el mismo monitor o, si ya no está, en el principal
  // (spec 008, FR-021). Al quitarla, la ventana normal queda centrada en ese monitor con el tamaño de siempre.
  const STATE_FILE = path.join(app.getPath('userData'), 'window-state.json');
  const saved = readState(STATE_FILE);
  let place = {};
  if (saved.fullscreen) {
    const d = pickDisplay(saved.display, screen.getAllDisplays(), screen.getPrimaryDisplay()).bounds;
    place = { x: Math.round(d.x + (d.width - 1280) / 2), y: Math.round(d.y + (d.height - 720) / 2) };
  }

  videoWin = new BaseWindow({
    width: 1280,
    height: 720,
    ...place,
    minWidth: 640,
    minHeight: 360,
    title: 'MyTv',
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    show: false,
    // En la app empaquetada el icono sale de MyTv.exe (tools/after-pack.cjs); en desarrollo se pasa a mano.
    ...(app.isPackaged ? {} : { icon: path.join(__dirname, '..', 'assets', 'logo', 'mytv-icon-256.png') })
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

  // Maximizar es pantalla completa (spec 008, research D-07): con el botón, con doble clic en la barra de
  // título y arrastrando la ventana arriba. Electron no deja cancelar el maximizado: se deshace y se pone la
  // pantalla completa. Al quitarla, Electron devuelve la ventana a su tamaño y posición de antes. La marca
  // evita volver a entrar mientras dura el cambio.
  let switching = false;
  videoWin.on('maximize', () => {
    if (switching) return;
    switching = true;
    videoWin.unmaximize();
    videoWin.setFullScreen(true);
  });
  // Se guarda al entrar y al salir: si se cierra con Alt+F4, se actualiza o se cuelga, queda lo último.
  videoWin.on('enter-full-screen', () => {
    switching = false;
    writeState(STATE_FILE, { fullscreen: true, display: screen.getDisplayMatching(videoWin.getBounds()).bounds });
  });
  videoWin.on('leave-full-screen', () => {
    switching = false;
    writeState(STATE_FILE, { fullscreen: false });
  });
  if (saved.fullscreen) videoWin.setFullScreen(true);

  // Windows + ↓ y Windows + ↑ (spec 008, research D-08): Windows no las aplica a estas ventanas, pero la
  // interfaz recibe, al soltar la flecha, un keyUp con meta (el keyDown de la flecha no llega, así que la
  // interfaz no se mueve). ↓ quita la pantalla completa desde cualquier pantalla, sin avisar a la interfaz
  // (FR-019a); ↑ la pone (FR-017).
  uiWin.webContents.on('before-input-event', (_e, input) => {
    if (input.type !== 'keyUp' || !input.meta || !alive(videoWin)) return;
    if (input.key === 'ArrowDown' && videoWin.isFullScreen()) videoWin.setFullScreen(false);
    else if (input.key === 'ArrowUp' && !videoWin.isFullScreen()) videoWin.setFullScreen(true);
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
    // Cerrar la ventana a mitad de una descarga (o justo antes de instalar) la abandona: no queda nada
    // instalado a medias y la versión actual sigue funcionando. La próxima vez se vuelve a ofrecer.
    cancelPendingUpdate();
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
// Esc en la primera pantalla o el botón "atrás" del ratón (spec 008, research D-06): en ventana normal, nada.
ipcMain.on('window:leaveFullScreen', () => {
  if (alive(videoWin) && videoWin.isFullScreen()) videoWin.setFullScreen(false);
});

// ---------- Actualización automática (spec 002, contracts/update-bridge.md §3) ----------
// La interfaz (pantalla Updating) pide comprobar, descargar y cancelar; aquí se decide todo lo demás.
autoUpdater.autoDownload = false; // la app decide cuándo descargar (pantalla con progreso y "Omitir")
autoUpdater.autoInstallOnAppQuit = false; // nunca instala sola al cerrar
autoUpdater.allowDowngrade = false; // nunca se vuelve a una versión anterior
autoUpdater.allowPrerelease = false; // se ignoran borradores y versiones de prueba
autoUpdater.disableDifferentialDownload = true; // siempre el instalador completo: el progreso es fiable
autoUpdater.logger = null;

/** Feed de pruebas (MYTV_UPDATE_FEED): solo se acepta si apunta a este mismo ordenador (FR-014). */
function localUpdateFeed() {
  const raw = process.env.MYTV_UPDATE_FEED;
  if (!raw) return null;
  try {
    const u = new URL(raw);
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
    return local && (u.protocol === 'http:' || u.protocol === 'https:') ? raw : null;
  } catch (_e) {
    return null;
  }
}
const UPDATE_FEED = localUpdateFeed();
if (UPDATE_FEED) {
  autoUpdater.setFeedURL({ provider: 'generic', url: UPDATE_FEED });
  if (!app.isPackaged) autoUpdater.forceDevUpdateConfig = true; // solo pruebas (U-11)
}
// Sin feed de pruebas, el proveedor (GitHub) sale del app-update.yml que genera electron-builder (publish).

const NO_UPDATE = { status: 'none' };
const UPDATE_CHECK_TIMEOUT_MS = 10000; // FR-016: sin respuesta en 10 s, se arranca con la versión instalada
let updateToken = null; // CancellationToken de la descarga en curso
let installTimer = null; // espera de ~1 s para que se vea "Instalando…" antes de lanzar el instalador
let installing = false; // quitAndInstall en marcha: un error de electron-updater ahora es un fallo de instalación

/** Cancela la descarga en curso y la instalación pendiente (cierre de la ventana). */
function cancelPendingUpdate() {
  if (updateToken) updateToken.cancel();
  if (installTimer) {
    clearTimeout(installTimer);
    installTimer = null;
  }
}

function notifyInstallFailed() {
  installing = false;
  if (alive(uiWin)) uiWin.webContents.send('update:failed');
}

// quitAndInstall no lanza excepciones: si no puede lanzar el instalador, avisa con el evento "error".
autoUpdater.on('error', () => {
  if (installing) notifyInstallFailed();
});

function installNow() {
  installTimer = null;
  installing = true;
  try {
    autoUpdater.quitAndInstall(true, true);
  } catch (_e) {
    notifyInstallFailed();
  }
}

ipcMain.handle('update:check', async () => {
  let timer = null;
  try {
    if (!app.isPackaged && !UPDATE_FEED) return NO_UPDATE; // desarrollo
    if (!electronNet.isOnline()) return NO_UPDATE; // sin red: al momento
    // La consulta compite con un temporizador. Si gana el temporizador, la consulta sigue por su
    // cuenta (su error, si lo hay, se descarta) y la app arranca con la versión instalada.
    const check = autoUpdater.checkForUpdates().catch(() => null);
    const timeout = new Promise((resolve) => {
      timer = setTimeout(() => resolve(null), UPDATE_CHECK_TIMEOUT_MS);
    });
    const result = await Promise.race([check, timeout]);
    if (result && result.isUpdateAvailable && result.updateInfo && result.updateInfo.version) {
      return { status: 'available', version: String(result.updateInfo.version) };
    }
    return NO_UPDATE;
  } catch (_e) {
    return NO_UPDATE; // sin red, feed caído, Release sin latest.yml…: se sigue sin avisar (FR-009)
  } finally {
    clearTimeout(timer);
  }
});

function isCancellation(token, err) {
  return token.cancelled || !!(err && err.constructor && err.constructor.name === 'CancellationError');
}

ipcMain.handle('update:download', async () => {
  const token = new CancellationToken();
  updateToken = token;
  const onProgress = (p) => {
    if (alive(uiWin)) uiWin.webContents.send('update:progress', Math.round(p.percent));
  };
  autoUpdater.on('download-progress', onProgress);
  try {
    // electron-updater comprueba el tamaño y el SHA-512 de latest.yml: una descarga cortada o alterada
    // rechaza aquí y NUNCA llega a instalarse (FR-013).
    await autoUpdater.downloadUpdate(token);
  } catch (err) {
    return isCancellation(token, err) ? 'cancelled' : 'failed';
  } finally {
    autoUpdater.removeListener('download-progress', onProgress);
    if (updateToken === token) updateToken = null;
  }
  if (quitting) return 'cancelled'; // la ventana se cerró justo al terminar la descarga
  // Descarga completa y verificada: se deja ver "Instalando…" un momento y se instala en silencio
  // (sin ventanas) y se reabre la app sola (FR-012). Se instala en la carpeta de siempre (FR-026).
  installTimer = setTimeout(installNow, 1000);
  return 'installing';
});

ipcMain.on('update:cancel', () => {
  if (updateToken) updateToken.cancel();
});

// ---------- Una sola instancia (FR-019) ----------
// Una segunda apertura nunca crea ventanas ni lanza otra actualización: trae al frente la primera.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (alive(videoWin)) {
      if (videoWin.isMinimized()) videoWin.restore();
      videoWin.show();
      videoWin.focus();
    }
    if (alive(uiWin)) uiWin.focus();
  });
  app.whenReady().then(createWindows);
}
app.on('window-all-closed', () => app.quit());
