import { HttpError } from './types';
import type { Platform } from './types';
import * as webosHttp from './webos/http';
import * as webosKeys from './webos/keys';
import { getLoader } from './webos/loader';
import { createWebosPlayer } from './webos/player';
import * as winHttp from './windows/http';
import * as winKeys from './windows/keys';
import { createWindowsPlayer } from './windows/player';
import { createWindowsUpdater } from './windows/updates';

let cached: Platform | null = null;

function webosPlatform(): Platform {
  return {
    id: 'webos',
    getText: webosHttp.getText,
    isOnline: webosHttp.isOnline,
    createPlayer: createWebosPlayer,
    mapKey: webosKeys.mapKey,
    exit: webosKeys.exit,
    loader: getLoader(),
  };
}

function windowsPlatform(): Platform {
  winKeys.installMouseBack();
  return {
    id: 'windows',
    getText: winHttp.getText,
    isOnline: winHttp.isOnline,
    createPlayer: createWindowsPlayer,
    mapKey: winKeys.mapKey,
    exit: () => {
      if (window.mytvNative) window.mytvNative.quit();
    },
    updates: createWindowsUpdater(),
    leaveFullScreen: () => {
      if (window.mytvNative) window.mytvNative.leaveFullScreen();
    },
  };
}

/** Plataforma de desarrollo en el navegador de escritorio: fetch directo y teclas de Windows.
 *  Solo sirve para trabajar con el servidor simulado (que envía cabeceras CORS). */
function browserDevPlatform(): Platform {
  return {
    id: 'windows',
    getText: (url) =>
      fetch(url).then((r) => {
        if (r.status >= 400) {
          throw new HttpError('http', r.status);
        }
        return r.text();
      }),
    isOnline: () => navigator.onLine !== false,
    createPlayer: createWebosPlayer,
    mapKey: winKeys.mapKey,
    exit: () => {},
  };
}

/** Elige la plataforma una vez: window.mytvNative → Windows; window.PalmSystem → webOS. */
export function getPlatform(): Platform {
  if (cached) return cached;
  const w = window as any;
  if (w.mytvNative) cached = windowsPlatform();
  else if (w.PalmSystem) cached = webosPlatform();
  else cached = browserDevPlatform();
  return cached;
}
