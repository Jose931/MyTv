// Logo de cada plataforma conocida (spec 003, research D-09). Los ficheros van dentro de app.js
// (tools/build.mjs, loader dataurl); su procedencia está en assets/platforms/LEEME.md.
// Record<PlatformId, string>: si falta el logo de algún id, `npm run typecheck` falla; si falta un
// fichero, `npm run build` falla.
import type { PlatformId } from '../../core/side-menu';
import appletv from '../../../assets/platforms/appletv.svg';
import atresplayer from '../../../assets/platforms/atresplayer.svg';
import disney from '../../../assets/platforms/disney.svg';
import filmin from '../../../assets/platforms/filmin.png';
import hbomax from '../../../assets/platforms/hbomax.svg';
import movistar from '../../../assets/platforms/movistar.svg';
import netflix from '../../../assets/platforms/netflix.svg';
import paramount from '../../../assets/platforms/paramount.svg';
import prime from '../../../assets/platforms/prime.svg';
import skyshowtime from '../../../assets/platforms/skyshowtime.svg';

export const PLATFORM_LOGOS: Record<PlatformId, string> = {
  netflix,
  hbomax,
  disney,
  prime,
  appletv,
  movistar,
  skyshowtime,
  paramount,
  filmin,
  atresplayer,
};
