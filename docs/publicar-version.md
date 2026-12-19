# Cómo publicar una versión nueva de MyTv (Windows y TV)

Guía para **el responsable del proyecto**. Explica cómo sacar una versión nueva (por ejemplo la 1.3.0) para **los dos aparatos a la vez**, de modo que quienes ya tienen MyTv la reciban sola al abrir la app.

Cómo funciona: un solo comando, **en tu ordenador**, compila las dos versiones, te enseña un resumen y, si le dices que sí, las publica:

- **Windows**: el instalador va a la página **Releases** de `https://github.com/Jose931/MyTv`, como siempre.
- **TV**: el código de la app va a la rama **`gh-pages`** del mismo repositorio, que GitHub sirve en `https://jose931.github.io/MyTv/`.

Las apps miran esas direcciones cada vez que se abren.

> Las guías para quien **instala** MyTv son otras: [Windows](./instalacion-windows.md) y [TV LG](./instalacion-lg-webos.md).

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

### 3. Comprueba que GitHub publica la página de la TV

La TV recibe sus versiones de GitHub Pages. Se activa una sola vez:

1. En `https://github.com/Jose931/MyTv`, entra en **Settings → Pages**.
2. En **Build and deployment**, **Source** tiene que ser **Deploy from a branch**, con la rama **`gh-pages`** y la carpeta **`/ (root)`**. Si no, ponlo así y pulsa **Save**.
3. Arriba debe decir que la página está en `https://jose931.github.io/MyTv/`.

Si la rama `gh-pages` aún no existe, el comando la crea la primera vez que publica. Después vuelve a este punto y comprueba que Pages está activado.

Para publicar la TV, el comando usa el mismo acceso que ya usas para `git push`. No hace falta ninguna clave más.

### 4. Comprueba que tienes lo necesario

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

### Paso 4 – Publica para los dos aparatos

Abre **una ventana de PowerShell nueva** (así no queda ninguna variable de las pruebas) y ejecuta:

```powershell
npm.cmd run publish:version
```

Primero comprueba que todo está en orden y mira lo que ya hay publicado. Si falta algo, se para, dice qué es y **no publica nada**. Después crea el paquete de la TV y te enseña un resumen.

**Lo normal** es esto:

```text
Versión 1.3.0
  Windows: la recibirá sola.
  TV:      la recibirá sola. El cargador es el mismo que en la 1.2.0, la última publicada.

¿Publicar? (s/N)
```

Escribe **`s`** y pulsa **Intro** para publicar. Con cualquier otra respuesta, incluido Intro solo, se para sin publicar nada.

Tarda unos minutos: publica Windows, después la TV, y espera a que GitHub enseñe las dos. Al final dice *"Publicada. Las dos direcciones ya enseñan la 1.3.0."*.

**Si el resumen dice que en la TV hay que instalarla a mano:**

```text
  TV:      HAY QUE INSTALARLA A MANO. Ha cambiado algo que la TV no puede actualizar sola.
           La TV avisará y seguirá con la versión que tiene.
           Paquete para instalar: out\com.mytv.app_1.0.0_all.ipk
```

Pasa con la primera versión que se publica para la TV, y cuando cambia la parte de MyTv que la TV no puede actualizar sola. Si la publicas igualmente:

- Windows la recibe sola, como siempre.
- Las TV siguen funcionando con la versión que tienen. Al abrir MyTv, avisan de que hay una versión que instalar desde el ordenador, y lo recuerdan en Ajustes.
- Instala en cada TV el paquete que dice el resumen, con el paso 5 de la [guía de la TV](./instalacion-lg-webos.md). Pasa ese fichero a quien tenga MyTv en su TV: la guía le explica qué hacer cuando sale el aviso.

> Si solo quieres **probar** sin publicar nada, usa `npm.cmd run package:windows` o `npm.cmd run package:webos`: dejan el instalador o el paquete en `out/` y no suben nada.

### Paso 5 – Comprueba que se ve

1. **Windows**: en `https://github.com/Jose931/MyTv/releases` debe aparecer **`v1.3.0`** como versión **publicada** (no como *Draft* ni *Pre-release*), con los tres ficheros en **Assets**: `MyTv-Setup-1.3.0.exe`, `MyTv-Setup-1.3.0.exe.blockmap` y `latest.yml`, que es el que lee la app.
2. **TV**: `https://jose931.github.io/MyTv/tv/version.json` debe decir `"version": "1.3.0"`.

GitHub puede tardar **hasta 10 minutos** en enseñarlas. Si el comando termina diciendo que aún no las enseña, no hace falta repetir nada: mira esas direcciones dentro de un rato.

A partir de ese momento, cada MyTv que se abra con internet, en Windows o en la TV, se actualizará sola.

---

## Cosas que conviene saber

- **Si falla a medias, repite el mismo comando, con el mismo número.** Al parar, dice en qué aparato ha quedado publicada. Lo que ya esté completo se salta y solo publica lo que falta. No borres la *Release* ni cambies el número.
- **Nunca queda a medias para las apps**: en Windows, `latest.yml` se sube al final, y en la TV todo va en un solo envío. Mientras no esté completa, las apps siguen con la versión anterior.
- **GitHub puede tardar hasta 10 minutos** en mostrar la versión nueva a las apps. Si abres una MyTv antigua nada más publicar y no se actualiza, espera un poco y vuelve a abrirla.
- **No renombres el repositorio ni tu usuario de GitHub, ni borres la rama `gh-pages`.** La dirección de la TV va fija en lo que se instala a mano: si cambia, las TV dejarían de recibir versiones **sin avisar**, hasta que se instalara a mano otra vez.
- **Los datos guardados en la TV solo se amplían**: no se cambia ni se quita nada de su formato. Si una versión nueva no arranca, la TV vuelve sola a la anterior, y esa tiene que poder leerlos ([data-model](../specs/006-actualiza-tv/data-model.md), §7).
- **No cambies el campo `name` de `package.json`** (`mytv`). De él salen el identificador de la app y la carpeta de datos (`%APPDATA%\mytv`): si cambia, las instalaciones existentes dejarían de reconocerse y los usuarios perderían la sesión.
- **La primera versión publicada (1.0.0) es la base.** Quien tenga instalada una MyTv de antes de esta función (instalada con un solo clic) tiene que instalar **a mano una vez** el instalador de la *Release*; a partir de ahí se actualiza sola. Sus datos se conservan.
- **No se firma el código.** Windows muestra el aviso "Windows protegió su PC" (SmartScreen) al instalar a mano. La guía de instalación explica cómo continuar. Las actualizaciones automáticas no suelen mostrarlo, porque las descarga la propia app y no el navegador.
- **Para probar la actualización sin publicar** (con un servidor local y sin tocar GitHub) mira la sección 3 de `specs/002-desktop-installer-autoupdate/quickstart.md` para Windows y la sección 3 de `specs/006-actualiza-tv/quickstart.md` para la TV. Los paquetes de prueba se hacen con `MYTV_TV_FEED`; con esa variable definida, el comando de publicar se niega.
- **Nunca se borra una *Release* ya usada** salvo que esté rota: las apps instaladas leen `latest.yml` de la última.

---

## Si algo falla

| Qué ves | Qué hacer |
|---------|-----------|
| `npm version` dice *"Git working directory not clean"* | Hay cambios sin guardar. Haz *commit* o descártalos y repite el paso 1. |
| `npm version` dice que la versión ya existe | Esa versión ya tiene etiqueta. Usa un número mayor. |
| Dice **"Falta GH_TOKEN"** o *"GitHub Personal Access Token is not set… env GH_TOKEN"* | La terminal no ve `GH_TOKEN`: no está guardada, tiene otro nombre, o se guardó con la terminal (o VS Code) ya abierta. Guárdala como se explica en "Antes de empezar", cierra VS Code del todo, ábrelo y comprueba con la orden que dice "falta GH_TOKEN". |
| Dice **"GH_TOKEN no puede escribir en Jose931/MyTv"**, o **404 Not Found** en `.../repos/Jose931/MyTv/releases` | El token es válido, pero **no tiene acceso de escritura a `Jose931/MyTv`** (GitHub contesta 404 en vez de 403 para no revelar nada). En GitHub → Settings → Developer settings → Fine-grained tokens, abre el token y comprueba: **Resource owner** = `Jose931` (tu usuario, no una organización), **Repository access** = *Only select repositories* con `Jose931/MyTv` marcado, y **Contents: Read and write**. Guarda los cambios (no hace falta cambiar el valor del token). Para comprobarlo antes de publicar: `(curl.exe -s -H "Authorization: Bearer $env:GH_TOKEN" https://api.github.com/repos/Jose931/MyTv \| ConvertFrom-Json).permissions` debe mostrar `push : True`. |
| La publicación dice **401** o **403** (*Bad credentials*, *Resource not accessible*) | `GH_TOKEN` está mal copiado, ha caducado, o no tiene **Contents: Read and write** sobre `Jose931/MyTv`. Revisa la sección "Antes de empezar" y reinicia VS Code. |
| Dice **"Hay cambios sin guardar en Git"** | Haz *commit* o descarta los cambios y vuelve a empezar desde el paso 1. |
| Dice **"No existe la etiqueta v…"** o que **no apunta al commit actual** | Te has saltado el paso 1, o has hecho otro *commit* después. Sube el número con `npm version` y repite desde el paso 1. |
| Dice que la etiqueta **no está en GitHub** | Haz el paso 2 (`git push --follow-tags`) y repite el paso 4. |
| Dice que **`MYTV_TV_FEED` o `MYTV_TEST_VERSION` está definida** | Esa ventana se usó para pruebas. Ciérrala, abre otra y repite el paso 4. |
| Dice que la versión **es menor que la publicada** | La app no baja de versión. Sube el número con `npm version` y repite desde el paso 1. |
| Dice que **ya está publicada en los dos aparatos** | No hay nada que hacer. Para sacar cambios nuevos, sube el número. |
| La publicación se corta (sin internet, error de red) o se para con un error a medias | Repite el paso 4, **con el mismo número**. Dice en qué aparato había quedado y publica solo lo que falta. No borres la *Release*. |
| Git falla al enviar la TV (*Authentication failed*, *Permission denied*) | El comando usa el mismo acceso que `git push`. Comprueba que un `git push` normal funciona y repite el paso 4. |
| El comando termina, pero `https://jose931.github.io/MyTv/tv/version.json` no se abre o da *404* | Revisa "Comprueba que GitHub publica la página de la TV", en "Antes de empezar". En **Settings → Pages** se ve si la última publicación ha fallado. |
| Publiqué una versión con un fallo | No la borres ni la edites: sube otra **mayor** (por ejemplo, de la 1.3.0 a la 1.3.1) con el arreglo. Las apps se actualizarán a la más reciente. Si en la TV no arranca, vuelve sola a la anterior. |
| Dice **"Falta MYTV_ACCOUNT_URL en .env.local"**, o que no empieza por `https://` | La app no sabe dónde está el servicio de cuentas. Ejecuta `npm.cmd run service:setup`, que escribe la dirección, y repite el paso 4. |
| `package:windows` falla antes de generar el instalador | Comprueba que `windows/resources/mpv/mpv.exe` existe y que `npm install` terminó bien. |
