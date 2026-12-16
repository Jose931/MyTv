// Proceso principal de Electron: control de mpv por JSON IPC (named pipe).
// Privacidad (FR-035): las URLs de reproducción llevan la contraseña; nada de esto las escribe
// en la consola ni en ningún fichero.
'use strict';

const { spawn } = require('child_process');
const net = require('net');
const path = require('path');
const fs = require('fs');

function mpvExecutablePath(electronApp) {
  if (electronApp.isPackaged) {
    return path.join(process.resourcesPath, 'resources', 'mpv', 'mpv.exe');
  }
  return path.join(__dirname, 'resources', 'mpv', 'mpv.exe');
}

class Mpv {
  constructor(electronApp) {
    this._app = electronApp;
    this._proc = null;
    this._sock = null;
    this._buffer = '';
    this._nextRequest = 1;
    this._nextObserve = 1;
    this._pending = new Map();
    this._listener = null;
    this._lastSecond = null;
  }

  /** Callback para los eventos de mpv (property-change, end-file, ...). */
  onEvent(cb) {
    this._listener = cb;
  }

  /** Arranca mpv dentro de la ventana cuyo HWND es `wid` (cadena decimal). */
  async start(wid) {
    await this.stop();
    const exe = mpvExecutablePath(this._app);
    if (!fs.existsSync(exe)) {
      throw new Error('No se encuentra mpv.exe (ver windows/resources/mpv/README.md)');
    }
    const pipe = '\\\\.\\pipe\\mytv-mpv-' + process.pid;
    const args = [
      '--wid=' + wid,
      '--idle=yes',
      '--config=no',
      '--input-ipc-server=' + pipe,
      '--no-input-default-bindings',
      '--input-vo-keyboard=no',
      '--osc=no',
      '--osd-level=0',
      '--hwdec=auto-safe',
      '--keep-open=yes',
      '--network-timeout=30',
      '--ytdl=no'
    ];
    this._proc = spawn(exe, args, { stdio: 'ignore', windowsHide: true });
    const proc = this._proc;
    proc.on('exit', () => {
      if (this._proc === proc) this._cleanup();
    });
    proc.on('error', () => {
      if (this._proc === proc) this._cleanup();
    });
    await this._connect(pipe);
  }

  _connect(pipe) {
    return new Promise((resolve, reject) => {
      const startedAt = Date.now();
      const tryConnect = () => {
        if (!this._proc) {
          reject(new Error('mpv se ha cerrado'));
          return;
        }
        const sock = net.connect(pipe);
        sock.once('connect', () => {
          this._sock = sock;
          sock.setEncoding('utf8');
          sock.on('data', (chunk) => this._onData(chunk));
          sock.on('close', () => {
            if (this._sock === sock) this._sock = null;
          });
          sock.on('error', () => {});
          resolve();
        });
        sock.once('error', () => {
          sock.destroy();
          if (Date.now() - startedAt > 8000) {
            reject(new Error('No se pudo conectar con mpv'));
          } else {
            setTimeout(tryConnect, 100);
          }
        });
      };
      tryConnect();
    });
  }

  _onData(chunk) {
    this._buffer += chunk;
    let idx;
    while ((idx = this._buffer.indexOf('\n')) >= 0) {
      const line = this._buffer.slice(0, idx).trim();
      this._buffer = this._buffer.slice(idx + 1);
      if (!line) continue;
      let msg;
      try {
        msg = JSON.parse(line);
      } catch (e) {
        continue;
      }
      if (msg.request_id !== undefined && this._pending.has(msg.request_id)) {
        const p = this._pending.get(msg.request_id);
        this._pending.delete(msg.request_id);
        if (msg.error === 'success') p.resolve(msg.data);
        else p.reject(new Error('mpv: ' + msg.error));
      } else if (msg.event && this._listener) {
        if (this._isRepeatedPosition(msg)) continue;
        this._listener({ event: msg.event, name: msg.name, data: msg.data, reason: msg.reason, error: msg.file_error });
      }
    }
  }

  /** mpv avisa de la posición en cada imagen: a la interfaz le basta una vez por segundo. */
  _isRepeatedPosition(msg) {
    if (msg.event === 'start-file') this._lastSecond = null;
    if (msg.event !== 'property-change' || msg.name !== 'time-pos' || typeof msg.data !== 'number') return false;
    const second = Math.floor(msg.data);
    if (second === this._lastSecond) return true;
    this._lastSecond = second;
    return false;
  }

  command(args) {
    return new Promise((resolve, reject) => {
      if (!this._sock) {
        reject(new Error('mpv no está en marcha'));
        return;
      }
      const id = this._nextRequest++;
      this._pending.set(id, { resolve, reject });
      this._sock.write(JSON.stringify({ command: args, request_id: id }) + '\n');
    });
  }

  async set(name, value) {
    await this.command(['set_property', name, value]);
  }

  get(name) {
    return this.command(['get_property', name]);
  }

  observe(name) {
    this.command(['observe_property', this._nextObserve++, name]).catch(() => {});
  }

  _cleanup() {
    for (const p of this._pending.values()) p.reject(new Error('mpv se ha cerrado'));
    this._pending.clear();
    if (this._sock) {
      this._sock.destroy();
      this._sock = null;
    }
    this._proc = null;
    this._buffer = '';
  }

  async stop() {
    const proc = this._proc;
    if (!proc) return;
    try {
      if (this._sock) this._sock.write(JSON.stringify({ command: ['quit'] }) + '\n');
    } catch (e) {
      /* se mata el proceso más abajo */
    }
    await new Promise((resolve) => {
      const timer = setTimeout(() => {
        try {
          proc.kill();
        } catch (e) {
          /* ya cerrado */
        }
        resolve();
      }, 1000);
      proc.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
    });
    this._cleanup();
  }
}

module.exports = { Mpv };
