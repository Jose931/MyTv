# Logos de plataformas

Logos que muestra el menú lateral de la pestaña **Series** cuando el nombre de una categoría menciona una plataforma conocida (spec 003, FR-021; research D-09).

- Van **dentro de la app** (`app.js`) al compilar; no se descargan de internet.
- La lista de plataformas y sus alias está en `src/core/side-menu.ts` (`KNOWN_PLATFORMS`); la relación id → fichero, en `src/app/components/platform-logos.ts`.
- Si falta un fichero, `npm run typecheck` y `npm run build` fallan.

## Procedencia y licencia

Todos salen de **Wikimedia Commons** (descargados el 2026-12-14). Commons los clasifica como **dominio público** (logotipos formados solo por texto y formas simples, sin originalidad suficiente para tener derechos de autor), con el aviso de que **son marcas registradas** de sus dueños.

Se usan solo para identificar la plataforma junto al nombre de la categoría del proveedor. MyTv no está asociada ni patrocinada por ninguna de ellas.

| Plataforma | Fichero | Origen | Licencia / aviso |
|------------|---------|--------|------------------|
| Netflix | `netflix.svg` | [File:Netflix 2016 N logo.svg](https://commons.wikimedia.org/wiki/File:Netflix_2016_N_logo.svg) | Dominio público · marca registrada de Netflix, Inc. |
| HBO Max | `hbomax.svg` | [File:HBO Max Logo.svg](https://commons.wikimedia.org/wiki/File:HBO_Max_Logo.svg) | Dominio público · marca registrada de Warner Bros. Discovery |
| Disney+ | `disney.svg` | [File:Disney+ logo.svg](https://commons.wikimedia.org/wiki/File:Disney%2B_logo.svg) | Dominio público · marca registrada de The Walt Disney Company |
| Prime Video | `prime.svg` | [File:Amazon Prime Video logo (2024).svg](https://commons.wikimedia.org/wiki/File:Amazon_Prime_Video_logo_(2024).svg) | Dominio público · marca registrada de Amazon.com, Inc. |
| Apple TV+ | `appletv.svg` | [File:Apple TV Plus Logo.svg](https://commons.wikimedia.org/wiki/File:Apple_TV_Plus_Logo.svg) | Dominio público · marca registrada de Apple Inc. |
| Movistar+ | `movistar.svg` | [File:Movistar+.svg](https://commons.wikimedia.org/wiki/File:Movistar%2B.svg) | Dominio público · marca registrada de Telefónica |
| SkyShowtime | `skyshowtime.svg` | [File:SkyShowtime Logo.svg](https://commons.wikimedia.org/wiki/File:SkyShowtime_Logo.svg) | Dominio público · marca registrada de SkyShowtime |
| Paramount+ | `paramount.svg` | [File:Paramount Plus.svg](https://commons.wikimedia.org/wiki/File:Paramount_Plus.svg) | Dominio público · marca registrada de Paramount Global |
| Filmin | `filmin.png` (1200×630) | [File:Logo Filmin.png](https://commons.wikimedia.org/wiki/File:Logo_Filmin.png) | Dominio público · marca registrada de Filmin |
| Atresplayer | `atresplayer.svg` | [File:Atresplayer 2023 Logo.svg](https://commons.wikimedia.org/wiki/File:Atresplayer_2023_Logo.svg) | Dominio público · marca registrada de Atresmedia |

## Revisión

Cada fichero se abrió y se revisó antes de incluirlo: es el logo de la plataforma indicada y los SVG no contienen scripts, enlaces externos ni imágenes incrustadas.

- Para Netflix y Prime Video se usa la versión **cuadrada** (la "N" y el icono), que se lee mejor en la caja de 72×72.
- Para Filmin se usa el PNG en dominio público; la versión de 2023 de Commons tiene licencia CC BY-SA 4.0 y no se ha incluido.
- Los logos apaisados (Movistar+, SkyShowtime, Atresplayer) se ven pequeños en la caja: comprobarlo en la TV (quickstart §7).
