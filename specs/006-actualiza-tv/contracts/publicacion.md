# Contrato: compilar y publicar

**Feature**: [../spec.md](../spec.md) · Decisiones en [../research.md](../research.md) (D-03, D-09, D-12, D-13)

---

## 1. Dónde queda cada cosa

| Aparato | Sitio | Ficheros |
|---|---|---|
| Windows | *Releases* de `Jose931/MyTv`, versión `v<x.y.z>` | `MyTv-Setup-<x.y.z>.exe`, `.exe.blockmap` y `latest.yml`. **No cambia** |
| TV | Rama `gh-pages`, servida en `https://jose931.github.io/MyTv/` | `.nojekyll`, `tv/version.json` y `tv/<sha256>.js` |

- `.nojekyll` hace que GitHub publique los ficheros tal cual.
- En `gh-pages` se añaden commits; no se borra su historial. Los ficheros de versiones anteriores se quedan: son unos 250 KB cada uno y evitan fallos si un aparato aún ve el `version.json` anterior.

## 2. Comandos

| Comando | Qué hace |
|---|---|
| `npm run package:webos` | Compila y deja el `.ipk` en `out/`, como hoy. Ahora incluye el cargador, y empaqueta con `--no-minify` (research, D-04) |
| `npm run install:webos` | Instala el `.ipk` en la TV. No cambia |
| `npm run package:windows` | No cambia |
| `npm run publish:version` | **Nuevo**. Publica para los dos aparatos. Sustituye a `publish:windows`, que se elimina |

## 3. `publish:version`, paso a paso

| # | Paso | Si no se cumple |
|---|---|---|
| 1 | Comprobar: sin cambios sin guardar, la etiqueta `v<versión>` apunta al commit actual y está en GitHub, `GH_TOKEN` existe, y `MYTV_TV_FEED` y `MYTV_TEST_VERSION` no | Se para y dice qué falta. No se ha publicado nada |
| 2 | Mirar qué hay publicado: `version.json` en la rama `gh-pages` y `latest.yml` en *Releases* | Si la versión es menor que la publicada, o ya está completa en los dos, se para |
| 3 | Compilar la TV, crear el `.ipk` y calcular la huella | Se para |
| 4 | Enseñar el resumen (§4) y pedir confirmación | Con cualquier respuesta que no sea `s`, se para |
| 5 | Windows: compilar y publicar con `electron-builder`. Se salta si su `latest.yml` ya está | Se para. La TV aún no recibe nada |
| 6 | TV: un commit en `gh-pages` con los tres ficheros, y enviarlo. Se salta si ya está esa versión | Se para. Windows ya la tiene |
| 7 | Esperar a que las dos direcciones públicas muestren la versión, 10 minutos como mucho | Avisa de que GitHub aún no la enseña y da las direcciones para mirarlo después |

- **Repetir** es ejecutar el mismo comando, con el mismo número.
- Con las salidas de error, el comando termina con un código distinto de 0 y dice en qué aparato ha quedado publicada.
- El paso 5 define `EP_GH_IGNORE_TIME=true` (research, D-12).
- El paso 6 trabaja en una copia temporal de la rama. No toca la carpeta del proyecto ni la rama actual. Si `gh-pages` no existe, la crea vacía.
- Nunca se escribe el valor de `GH_TOKEN` en la pantalla.

## 4. Resumen antes de publicar

Si el cargador no ha cambiado:

```text
Versión 1.3.0
  Windows: la recibirá sola.
  TV:      la recibirá sola. El cargador es el mismo que en la 1.2.0, la última publicada.

¿Publicar? (s/N)
```

Si ha cambiado, o es la primera publicación para la TV:

```text
Versión 1.4.0
  Windows: la recibirá sola.
  TV:      HAY QUE INSTALARLA A MANO. Ha cambiado algo que la TV no puede actualizar sola.
           La TV avisará y seguirá con la versión que tiene.
           Paquete para instalar: out\com.mytv.app_1.0.0_all.ipk

¿Publicar? (s/N)
```

El nombre del paquete siempre lleva `1.0.0` (research, D-09).

## 5. Herramientas de prueba

No se publican ni van en el paquete.

| Herramienta | Uso |
|---|---|
| `MYTV_TV_FEED=http://<ip del ordenador>:8790/` | Al ejecutar `package:webos`, el cargador usa esa dirección en lugar de GitHub. La compilación lo avisa |
| `MYTV_TEST_VERSION=<x.y.z>` | Solo junto con `MYTV_TV_FEED`: el paquete lleva ese número como versión incluida (quickstart 6.5) |
| `node tools/tv-feed.mjs <carpeta> --version <x.y.z>` | Compila la app con ese número y deja en la carpeta `tv/version.json` y el código |
| … `--break throw` | La versión da un error al ejecutarse |
| … `--break silent` | No da error, pero no pinta nada |
| … `--break hang` | Se bloquea del todo |
| … `--break later` | Arranca bien la primera vez y se bloquea del todo en las siguientes |
| … `--manual` | Dice que necesita otro cargador |
| `node tools/update-server.mjs <carpeta> --lan` | Sirve la carpeta a la red de casa, con permiso de lectura desde páginas |
| … `--slow`, `--cut` | Como hoy, también con las versiones de la TV. `--slow` las envía a unos 10 KB/s: unos 25 s |
| … `--stall` | Envía la mitad y deja de enviar, sin cortar |

Sin `--lan`, el servidor solo responde a este ordenador, como hoy.
