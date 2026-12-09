import { HttpError } from '../types';

declare const webOS: { service: { request(uri: string, opts: Record<string, unknown>): { cancel(): void } } } | undefined;
declare const PalmServiceBridge: (new () => {
  onservicecallback: ((msg: string) => void) | null;
  call(uri: string, params: string): void;
  cancel(): void;
}) | undefined;

const SERVICE_URI = 'luna://com.mytv.app.service/fetch';

interface ServiceReply {
  returnValue?: boolean;
  event?: 'start' | 'chunk' | 'end';
  seq?: number;
  data?: string;
  bytes?: number;
  status?: number;
  errorCode?: 'timeout' | 'unreachable' | 'http';
}

export function isOnline(): boolean {
  return navigator.onLine !== false;
}

/** Descarga por el servicio JS de la TV (sin CORS). Concatena los trozos por `seq`. */
export function getText(url: string, onProgress?: (bytes: number) => void): Promise<string> {
  if (!isOnline()) return Promise.reject(new HttpError('offline'));
  return new Promise<string>((resolve, reject) => {
    const parts: string[] = [];
    let received = 0;
    let done = false;
    let cancel: (() => void) | null = null;

    const finish = (fn: () => void) => {
      if (done) return;
      done = true;
      try {
        if (cancel) cancel();
      } catch (e) {
        /* nada */
      }
      fn();
    };

    const onReply = (r: ServiceReply) => {
      if (r.returnValue === false) {
        const kind = r.errorCode === 'timeout' || r.errorCode === 'http' ? r.errorCode : 'unreachable';
        finish(() => reject(new HttpError(kind, r.status)));
        return;
      }
      if (r.event === 'chunk' && typeof r.data === 'string' && typeof r.seq === 'number') {
        parts[r.seq] = r.data;
        received += r.data.length;
        if (onProgress) onProgress(received);
      } else if (r.event === 'end') {
        // Si falta algún trozo, la descarga no es fiable.
        for (let i = 0; i < parts.length; i++) {
          if (parts[i] === undefined) {
            finish(() => reject(new HttpError('unreachable')));
            return;
          }
        }
        finish(() => resolve(parts.join('')));
      }
    };

    const params = { url, idleTimeoutMs: 30000, subscribe: true };
    try {
      if (typeof webOS !== 'undefined' && webOS && webOS.service) {
        const req = webOS.service.request(SERVICE_URI.replace('/fetch', ''), {
          method: 'fetch',
          parameters: params,
          subscribe: true,
          onSuccess: (r: ServiceReply) => onReply(r),
          onFailure: (r: ServiceReply) => onReply({ ...r, returnValue: false }),
        });
        cancel = () => req.cancel();
      } else if (typeof PalmServiceBridge !== 'undefined' && PalmServiceBridge) {
        const bridge = new PalmServiceBridge();
        bridge.onservicecallback = (msg: string) => {
          let r: ServiceReply;
          try {
            r = JSON.parse(msg);
          } catch (e) {
            finish(() => reject(new HttpError('unreachable')));
            return;
          }
          onReply(r);
        };
        bridge.call(SERVICE_URI, JSON.stringify(params));
        cancel = () => bridge.cancel();
      } else {
        reject(new HttpError('unreachable'));
      }
    } catch (e) {
      finish(() => reject(new HttpError('unreachable')));
    }
  });
}
