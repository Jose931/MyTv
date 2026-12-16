// Comprobar y descargar versiones (spec 006, contracts/cargador.md §4). Solo se piden dos ficheros públicos, por sus
// direcciones fijas, sin cookies, sin cabeceras propias y sin ningún dato del usuario (FR-026, FR-028).
import { parsePublished } from './state';
import type { Published } from './state';

const CHECK_MS = 10000;
const STALL_MS = 30000;

/** Pide la dirección `url` y acepta solo una respuesta 200 que venga de ella, sin desvíos. */
function request(url: string, onOk: (xhr: XMLHttpRequest) => void, onFail: () => void): XMLHttpRequest {
  const xhr = new XMLHttpRequest();
  xhr.open('GET', url);
  xhr.onload = () => (xhr.status === 200 && xhr.responseURL === url ? onOk(xhr) : onFail());
  xhr.onerror = onFail;
  return xhr;
}

/** Versión publicada, o `null` si no la hay, no vale o no contesta en 10 s. Nunca falla. */
export function check(): Promise<Published | null> {
  if (navigator.onLine === false) return Promise.resolve(null);
  return new Promise<Published | null>((resolve) => {
    // La hora evita que la TV use una copia suya.
    const xhr = request(
      __TV_FEED__ + 'tv/version.json?' + Date.now(),
      (x) => end(parsePublished(x.responseText)),
      () => end(null),
    );
    const timer = setTimeout(() => {
      end(null);
      xhr.abort();
    }, CHECK_MS);
    function end(result: Published | null) {
      clearTimeout(timer);
      resolve(result);
    }
    xhr.send();
  }).catch(() => null);
}

export type DownloadResult = { code: string } | 'skipped' | 'failed';

export interface Download {
  result: Promise<DownloadResult>;
  /** Omitir. Si la descarga ya ha terminado, no hace nada. */
  skip(): void;
}

function sha256(bytes: ArrayBuffer): Promise<string> {
  return Promise.resolve(crypto.subtle.digest('SHA-256', bytes)).then((digest) => {
    let hex = '';
    new Uint8Array(digest).forEach((b) => (hex += (b < 16 ? '0' : '') + b.toString(16)));
    return hex;
  });
}

/** Comprueba que ha llegado íntegra (FR-027) y la pasa a texto. */
async function verify(bytes: ArrayBuffer, published: Published): Promise<DownloadResult> {
  if (bytes.byteLength !== published.size || (await sha256(bytes)) !== published.sha256) return 'failed';
  return { code: new TextDecoder('utf-8').decode(bytes) };
}

/** Descarga una versión. `onProgress` recibe de 0 a 100. El resultado nunca se rechaza. */
export function download(published: Published, onProgress: (percent: number) => void): Download {
  let skip = () => {};
  const result = new Promise<DownloadResult>((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let received = 0;
    let finished = false;
    const end = (r: DownloadResult | Promise<DownloadResult>) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve(r);
    };
    const stop = (r: DownloadResult) => {
      if (finished) return;
      end(r);
      xhr.abort();
    };
    const waitForData = () => {
      clearTimeout(timer);
      timer = setTimeout(() => stop('failed'), STALL_MS);
    };

    const xhr = request(
      __TV_FEED__ + 'tv/' + published.sha256 + '.js',
      (x) => end(verify(x.response as ArrayBuffer, published)),
      () => end('failed'),
    );
    xhr.responseType = 'arraybuffer';
    xhr.onprogress = (e) => {
      if (finished || e.loaded <= received) return;
      received = e.loaded;
      waitForData();
      onProgress(Math.min(100, Math.floor((received * 100) / published.size)));
    };
    skip = () => stop('skipped');
    waitForData();
    xhr.send();
  }).catch((): DownloadResult => 'failed');
  return { result, skip: () => skip() };
}
