# mpv para MyTv (Windows)

MyTv reproduce el vídeo en Windows con **mpv**. El binario **no se sube al repositorio**
(licencia GPL/LGPL, ver `specs/001-mytv-iptv-player/research.md`, R-05).

1. Descarga una compilación de `mpv.exe` para **Windows de 64 bits** (por ejemplo, las de
   https://mpv.io/installation/ → "Windows builds").
2. Descomprime el archivo y copia `mpv.exe` (y las `.dll` que lo acompañen, si las hay) en esta
   carpeta: `windows/resources/mpv/mpv.exe`.
3. Comprueba que existe `windows/resources/mpv/mpv.exe` antes de ejecutar `npm run dev:windows`
   o `npm run package:windows`.

Git ignora `*.exe` y `*.dll` de esta carpeta, así que no se subirán por error.
