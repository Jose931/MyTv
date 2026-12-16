# Cómo publicar una versión nueva de MyTv para Windows

Guía para **el responsable del proyecto**. Explica cómo sacar una versión nueva (por ejemplo la 1.1.0) de modo que quienes ya tienen MyTv instalado la reciban sola al abrir la app, y quienes lo instalan por primera vez la descarguen de la página de versiones.

Cómo funciona, en una línea: tú generas el instalador **en tu ordenador** y un solo comando lo sube a la página **Releases** de `https://github.com/Jose931/MyTv`. La app instalada mira esa página cada vez que se abre.

> La guía para quien **instala** MyTv es otra: [docs/instalacion-windows.md](./instalacion-windows.md).

---

## Antes de empezar (solo la primera vez)

### 1. Crea un token de GitHub

El token es la llave que permite a tu ordenador subir ficheros al repositorio. **Se queda solo en tu ordenador** y no se guarda nunca en el código ni en el repositorio.

1. Entra en GitHub → tu foto → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. Ponle un nombre (por ejemplo `MyTv publicar`) y una caducidad que te venga bien.
3. En **Resource owner** deja tu usuario (`Jose931`). En **Repository access** elige **Only select repositories** y marca solo **`Jose931/MyTv`**. Si no marcas el repositorio, GitHub contestará *404 Not Found* al publicar.
4. En **Permissions → Repository permissions** pon **Contents: Read and write**. No hace falta nada más.
5. Pulsa **Generate token** y copia el texto que empieza por `github_pat_…`. GitHub solo lo enseña una vez.

### 2. Guárdalo como variable de entorno de Windows

**Forma recomendada (desde Windows):** pulsa la tecla **Windows**, escribe **variables de entorno** y abre **Editar las variables de entorno de esta cuenta**. Pulsa **Nueva…**, pon como nombre exactamente `GH_TOKEN`, pega el token como valor y pulsa **Aceptar** en todas las ventanas.

*Alternativa con PowerShell* (deja el token escrito en el historial de la terminal, así que es menos recomendable; sustituye el texto por tu token):

```powershell
setx GH_TOKEN "github_pat_xxxxxxxx"
```

**Importante: reinicia el programa desde el que vas a publicar.** Las variables nuevas solo llegan a los programas que se abren **después** de guardarlas. Si publicas desde la terminal de VS Code, no basta con abrir una terminal nueva: hay que **cerrar VS Code del todo y volver a abrirlo**. Si no, la publicación falla con *"GitHub Personal Access Token is not set, neither programmatically, nor using env GH_TOKEN"*.

Para comprobar que la terminal la ve, sin enseñar el token:

```powershell
# PowerShell
if ($env:GH_TOKEN) { "GH_TOKEN configurado" } else { "falta GH_TOKEN" }
```

```bash
# Git Bash
[ -n "$GH_TOKEN" ] && echo "GH_TOKEN configurado" || echo "falta GH_TOKEN"
```

Y para comprobar que el token puede escribir en el repositorio (debe salir `push` en verdadero):

```powershell
# PowerShell
(curl.exe -s -H "Authorization: Bearer $env:GH_TOKEN" https://api.github.com/repos/Jose931/MyTv | ConvertFrom-Json).permissions
```

```bash
# Git Bash
curl -s -H "Authorization: Bearer $GH_TOKEN" https://api.github.com/repos/Jose931/MyTv | grep -A6 '"permissions"'
```

**Nunca** pongas el token en un fichero del proyecto, ni en `.env` ni en `.env.*` (aunque Git los ignora), ni en el código, ni lo pegues en un mensaje o en un *issue*. Si crees que se ha filtrado, bórralo en GitHub (Settings → Developer settings) y crea otro.

### 3. Comprueba que tienes lo necesario

- Node.js y las dependencias instaladas (`npm install`).
- `mpv.exe` en `windows/resources/mpv/` (mira el `README.md` de esa carpeta). El instalador lo lleva dentro.
- El **servicio de cuentas** publicado y su dirección guardada en `.env.local`, en la línea `MYTV_ACCOUNT_URL`. La escribe el asistente de [servicio-de-cuentas.md](./servicio-de-cuentas.md); no hay que ponerla a mano. Va dentro de la app, así que sin ella el instalador no se genera.
- El trabajo que quieres publicar, ya guardado en Git y subido (`git status` limpio).

---

## Publicar una versión

Cada vez que quieras sacar una versión:

### Paso 1 – Sube el número de versión

La versión nueva tiene que ser **mayor** que la última publicada (la app no baja de versión nunca). Con el repositorio limpio, ejecuta:

```powershell
npm version 1.1.0
```

(Pon el número que toque: `1.0.1` para arreglos pequeños, `1.1.0` para novedades, `2.0.0` para cambios grandes.)

Esto cambia la versión en `package.json` y `package-lock.json`, crea un *commit* y una etiqueta `v1.1.0`. Si da el error *"Git working directory not clean"*, guarda o descarta primero los cambios pendientes.

### Paso 2 – Sube el código y la etiqueta a GitHub

```powershell
git push --follow-tags
```

### Paso 3 – Publica antes el servicio de cuentas

Si ha cambiado algo en la carpeta `service`, o no estás seguro, publícalo **antes que la app**. Si no, la app nueva podría pedirle cosas que el servicio todavía no sabe hacer. Repetirlo no estropea nada, ni cambia las claves ni los correos autorizados:

```powershell
npm.cmd run service:deploy
```

### Paso 4 – Genera y publica el instalador

```powershell
npm run publish:windows
```

Tarda uno o dos minutos: compila la app, crea el instalador y lo sube a GitHub. Al terminar verás líneas que dicen que ha subido (`publishing`) los ficheros.

> Si solo quieres **probar** el instalador sin publicar nada, usa `npm run package:windows`: genera `out/MyTv-Setup-<versión>.exe` y no sube nada.

### Paso 5 – Comprueba la *Release*

1. Abre `https://github.com/Jose931/MyTv/releases`.
2. Debe aparecer **`v1.1.0`** como versión **publicada** (no como *Draft* ni *Pre-release*).
3. En **Assets** tienen que estar los tres ficheros:
   - `MyTv-Setup-1.1.0.exe` (el instalador),
   - `MyTv-Setup-1.1.0.exe.blockmap`,
   - `latest.yml` (el fichero que la app lee para saber si hay versión nueva).

A partir de ese momento, cada MyTv instalado que se abra con internet se actualizará solo.

---

## Cosas que conviene saber

- **GitHub puede tardar unos minutos** en mostrar la versión nueva a las apps. Si abres una MyTv antigua nada más publicar y no se actualiza, espera un poco y vuelve a abrirla.
- **No cambies el campo `name` de `package.json`** (`mytv`). De él salen el identificador de la app y la carpeta de datos (`%APPDATA%\mytv`): si cambia, las instalaciones existentes dejarían de reconocerse y los usuarios perderían la sesión.
- **La primera versión publicada (1.0.0) es la base.** Quien tenga instalada una MyTv de antes de esta función (instalada con un solo clic) tiene que instalar **a mano una vez** el instalador de la *Release*; a partir de ahí se actualiza sola. Sus datos se conservan.
- **No se firma el código.** Windows muestra el aviso "Windows protegió su PC" (SmartScreen) al instalar a mano. La guía de instalación explica cómo continuar. Las actualizaciones automáticas no suelen mostrarlo, porque las descarga la propia app y no el navegador.
- **Para probar la actualización sin publicar** (con un servidor local y sin tocar GitHub) mira la sección 3 de `specs/002-desktop-installer-autoupdate/quickstart.md`.
- **Nunca se borra una *Release* ya usada** salvo que esté rota: las apps instaladas leen `latest.yml` de la última.

---

## Si algo falla

| Qué ves | Qué hacer |
|---------|-----------|
| `npm version` dice *"Git working directory not clean"* | Hay cambios sin guardar. Haz *commit* o descártalos y repite el paso 1. |
| `npm version` dice que la versión ya existe | Esa versión ya tiene etiqueta. Usa un número mayor. |
| Dice *"GitHub Personal Access Token is not set… env GH_TOKEN"* | La terminal no ve `GH_TOKEN`: no está guardada, tiene otro nombre, o se guardó con la terminal (o VS Code) ya abierta. Guárdala como se explica en "Antes de empezar", cierra VS Code del todo, ábrelo y comprueba con la orden que dice "falta GH_TOKEN". |
| La publicación dice **404 Not Found** en `.../repos/Jose931/MyTv/releases` | El token es válido, pero **no tiene acceso de escritura a `Jose931/MyTv`** (GitHub contesta 404 en vez de 403 para no revelar nada). En GitHub → Settings → Developer settings → Fine-grained tokens, abre el token y comprueba: **Resource owner** = `Jose931` (tu usuario, no una organización), **Repository access** = *Only select repositories* con `Jose931/MyTv` marcado, y **Contents: Read and write**. Guarda los cambios (no hace falta cambiar el valor del token). Para comprobarlo antes de publicar: `(curl.exe -s -H "Authorization: Bearer $env:GH_TOKEN" https://api.github.com/repos/Jose931/MyTv \| ConvertFrom-Json).permissions` debe mostrar `push : True`. |
| La publicación dice **401** o **403** (*Bad credentials*, *Resource not accessible*) | `GH_TOKEN` está mal copiado, ha caducado, o no tiene **Contents: Read and write** sobre `Jose931/MyTv`. Revisa la sección "Antes de empezar" y reinicia VS Code. |
| La publicación se corta (sin internet, error de red) | Mira en *Releases* si ha quedado una versión a medias. Bórrala (y su etiqueta en *Tags*, solo si hace falta) y repite el paso 4. |
| Dice que un fichero **ya existe** | Hay una *Release* anterior de ese número. Bórrala en la página *Releases* y repite el paso 4. |
| La *Release* sale como *Draft* o falta `latest.yml` | Las apps no la verán. Bórrala y repite el paso 4 (no hace falta cambiar la versión). |
| Publiqué una versión con un fallo | No la borres ni la edites: sube otra **mayor** (por ejemplo, de la 1.1.0 a la 1.1.1) con el arreglo. Las apps se actualizarán a la más reciente. |
| Dice **"Falta MYTV_ACCOUNT_URL en .env.local"**, o que no empieza por `https://` | La app no sabe dónde está el servicio de cuentas. Ejecuta `npm.cmd run service:setup`, que escribe la dirección, y repite el paso 4. |
| `package:windows` falla antes de generar el instalador | Comprueba que `windows/resources/mpv/mpv.exe` existe y que `npm install` terminó bien. |
