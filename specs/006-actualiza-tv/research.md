# Investigación: actualización automática en la TV LG

**Feature**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md)

Decisiones D-01 a D-15. Las comprobaciones en la TV (P-1 a P-9) están en D-02 y son la puerta de la historia 1.

---

## Lo que se ha comprobado para este plan (2026-12-16)

### En el código

- La app de la TV es un fichero JavaScript (`app.js`, 233 KB) y uno de estilos (`app.css`, 14 KB). No carga nada más: los logos van dentro del JavaScript. Las dos piezas juntas ocupan 247 KB, 101 KB comprimidas.
- La sesión, los perfiles, las listas y el idioma están en `localStorage`, con el prefijo `mytv.v1.`. El catálogo está en IndexedDB, en la base `mytv`.
- El perfil en uso solo está en memoria. Volver a cargar la página lleva a la elección de perfil, igual que abrir la app.
- El servicio JS de la TV sigue hasta 5 redirecciones, a cualquier dirección y también a `http://`. Tal como está, no cumple FR-026.
- Electron recibe `latest.yml` al final: `electron-builder` lo sube cuando ya ha subido el instalador. Una publicación cortada queda sin `latest.yml`, y Windows la trata como "no hay versión nueva".
- Si se repite una publicación de Windows **más de 2 horas después**, `electron-builder` no sube nada, muestra un aviso y termina como si hubiera ido bien. Se evita con `EP_GH_IGNORE_TIME=true`.

### En los sitios de GitHub

Medido desde el ordenador con repositorios ajenos al proyecto:

| | *Releases* | Pages |
|---|---|---|
| Redirecciones | 2, y la última cambia de dominio (`github.com` → `release-assets.githubusercontent.com`) | 0 |
| Permite leerlo desde una página (CORS) | No | Sí (`Access-Control-Allow-Origin: *`) |
| Tiempo de una petición pequeña | 0,17 s (una vez, 3,3 s) | 0,04 s (la primera, 0,19 s) |
| Caché | Ninguna | 10 minutos (`max-age=600`) |
| Certificado | Sectigo y Let's Encrypt | Let's Encrypt (raíz ISRG Root X1) |

### En la documentación de LG

- webOS TV 22 usa **Chromium 87** ([LG](https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine)) y Node.js 12.21 en los servicios ([LG](https://webostv.developer.lge.com/develop/guides/js-service-basics)). La spec 004 ya comprobó Chromium 87 en la TV del usuario.
- **Contradicción**: el [ejemplo oficial de almacenamiento](https://github.com/webOS-TV-app-samples/WebStorage) dice que, en las apps instaladas, los datos "se borran cuando el usuario actualiza o elimina la app". En la TV del usuario no ha ocurrido: en la spec 005 se instaló una app de prueba encima de MyTv y leyó su sesión y sus listas. Como FR-010 depende de ello, se comprueba otra vez de forma expresa (P-6).
- El mismo ejemplo dice que `sessionStorage` se borra al cerrar la app. Es lo que necesita D-08.

---

## D-01 · El código descargado se ejecuta en la página de la app instalada

- **Decisión**: la app instalada abre su propia página (`index.html`) con el cargador. Este obtiene el JavaScript de la versión que toca y lo ejecuta **en esa misma página**, con un elemento `<script>`.
- **Motivo**: para la TV sigue siendo la misma app, con el mismo identificador y el mismo origen. Por eso el código descargado ve los mismos datos, el mismo servicio JS, el mismo reproductor y el mismo mando.
- **Alternativas descartadas**:
  - *Que la página salte a una dirección de internet (app alojada)*: cambia el origen, así que se perderían la sesión y las listas. Además, una página `https://` no puede reproducir una IPTV `http://`, y sin internet no abriría.
  - *Que el servicio JS escriba los ficheros en la carpeta de la app*: depende de permisos que LG no documenta.
  - *Instalar el paquete nuevo desde la TV*: exige rootearla. Descartado por el usuario.

## D-02 · Comprobación previa en la TV (historia 1, puerta)

Se hace con un prototipo en `tools/spike/webos/`, que no forma parte del producto. Lleva el identificador de MyTv, porque solo así ve sus datos. Descarga el `app.js` **real** de la versión actual y lo ejecuta según D-01.

| # | Qué se comprueba | Requisito | Si falla, opciones que se llevan al usuario |
|---|---|---|---|
| P-1 | El código descargado arranca y llega a las mismas pantallas | FR-001, US1-1 | Dejar la actualización a mano; estudiar la app alojada |
| P-2 | El mando responde igual: flechas, OK, Atrás y teclas de reproducción | US1-1 | Según la tecla |
| P-3 | Las peticiones a la IPTV funcionan (Ajustes → Actualizar contenido) | US1-2 | Según el error |
| P-4 | Se ven y se oyen un canal, una película y un capítulo | US1-2 | Sin alternativa conocida |
| P-5 | Cambiar de audio y de subtítulos funciona | US1-3 | Decidir si se acepta la diferencia |
| P-6 | Los datos siguen: tras instalar encima, tras cerrar, tras apagar y encender, y tras volver a instalar la app original | FR-002, US1-4 | Si se pierden solo al instalar encima, la cuenta los recupera al entrar; el usuario decide si lo acepta |
| P-7 | La TV recibe ficheros de GitHub Pages: certificado, sin redirección, y cuánto tarda un fichero pequeño (la comprobación) y el código (la descarga) | FR-001, FR-026, SC-003 | *Releases* a través del servicio JS (D-03). Si solo falla el tiempo, decidir si se acepta esperar más de 3 s al abrir |
| P-8 | Funcionan las piezas del cargador: calcular SHA-256, guardar 250 KB en IndexedDB y leerlos tras cerrar la app, y volver a cargar la página conservando `sessionStorage` | FR-014, FR-027 | SHA-256 escrito en el cargador; el resto se estudia |
| P-9 | Qué identificación envía la TV en sus peticiones (`User-Agent`) | FR-028 | Si incluye algo propio de esa TV, pedir los ficheros con el servicio JS, que solo dice `MyTv` |

- **Antes de instalar el prototipo** se guarda el `.ipk` actual y se miden 5 aperturas con la app de hoy. Después ya no se podría comparar (SC-003).
- **También antes**, se avisa al usuario de que LG dice que instalar encima borra los datos, y se comprueba que lo suyo está en su cuenta. Si se borraran, solo habría que volver a entrar y elegir el idioma.
- **Resultados**: se apuntan en [quickstart.md](./quickstart.md) §1. Si algo falla, el trabajo se para y decide el usuario (FR-003).
- **Resultado del 2026-12-16** (detalle en [quickstart.md](./quickstart.md) §1.3): P-1 a P-5, P-6a, P-6b y P-7 a P-9, correctas. Ninguna ha fallado.
  - **Tiempo (P-7, SC-003)**: la comprobación tardó 2,09 s en la primera apertura medida y entre 0,25 y 0,55 s en las otras cuatro. La media, 0,73 s, cabe en el límite de 3 s; el peor caso, también. El total se mide en 4.10.
  - **Plazo de arranque (D-08)**: la primera pantalla tarda 4 s como mucho. Los 30 s se mantienen.
  - **Datos**: instalar encima no los ha borrado, en contra de lo que dice LG.

## D-03 · Sitio de versiones: GitHub Pages del propio repositorio

- **Decisión**: los ficheros de la TV se publican en la rama `gh-pages` de `Jose931/MyTv` y se sirven en `https://jose931.github.io/MyTv/tv/`. Windows sigue usando *Releases*.
- **Motivo**:
  - Cumple FR-026 al pie de la letra: una dirección fija, propia del proyecto, por HTTPS y sin redirecciones. Cualquier redirección se rechaza.
  - La página puede leerlo directamente. El servicio JS no se toca.
  - Es gratuito y no pide claves. Sus límites (100 GB al mes, 10 publicaciones por hora) quedan muy lejos.
- **Alternativas descartadas**:

  | Alternativa | Por qué no |
  |---|---|
  | *Releases*, junto al instalador de Windows | Sería un solo sitio, pero **siempre redirige a otro dominio**. Habría que aceptar el desvío que FR-026 prohíbe y ampliar el servicio JS. GitHub ya ha cambiado ese dominio alguna vez; si lo repite, el cargador, que no puede actualizarse solo, dejaría de recibir versiones sin avisar |
  | El servicio de cuentas (Cloudflare) | Los bloqueos del fútbol lo afectan más (spec 004, D-01), y mezclaría el código de la app con las cuentas |
  | `raw.githubusercontent.com` | GitHub limita las peticiones sin identificar y no lo ofrece como sitio de descargas |

- **Riesgo aceptado**: los bloqueos del fútbol también alcanzan a GitHub. Según los resultados de búsqueda sobre [Banda Ancha](https://bandaancha.eu/articulos/esta-verdadera-dimension-bloqueos-futbol-11323), en las listas aparecen direcciones de los dos servicios (no se ha podido abrir la página para confirmarlo). En esos ratos MyTv se abre con la versión guardada (FR-006).
- **Hay que hacerlo una vez**: activar Pages en el repositorio. Lo hace el responsable y lo explica la guía de publicación.

## D-04 · Una versión para la TV es un solo fichero

- **Decisión**: al compilar para webOS, los estilos se incluyen dentro de `app.js`. Ese fichero es la versión: el mismo que va en el `.ipk` como versión incluida y el mismo que se publica.
- **Motivo**: hay una sola descarga, una sola comprobación de integridad y un solo dato que guardar. Una versión no puede quedar mitad nueva y mitad vieja.
- **Comprobado el 2026-12-16**: `ares-package` reescribe por defecto los `.js` que empaqueta (`app.js` pasa de 233 167 a 231 931 bytes), y la versión incluida dejaría de ser idéntica a la publicada. Con `--no-minify` queda igual, byte a byte.
- **Alternativa descartada**: descargar `app.js` y `app.css` por separado obliga a comprobar y guardar dos piezas a la vez.

## D-05 · El cargador es un programa aparte y no comparte código con la app

- **Decisión**: el cargador vive en `src/loader/` y no importa nada de `src/app/`, `src/core/` ni `src/platform/`. Pinta él mismo la pantalla "Actualizando…" y lleva dentro sus textos en los dos idiomas.
- **Motivo**:
  - Comprueba y descarga **antes** de ejecutar ninguna versión. Así, una versión rota no impide recibir la siguiente (FR-017).
  - Si compartiera los textos o alguna función, cualquier retoque en la app cambiaría el cargador y obligaría a instalar a mano (D-09).
- **Alternativa descartada**: reutilizar la pantalla `Updating` y el puente `Platform.updates` de Windows. La comprobación dependería de la versión instalada, justo lo que la spec quiere evitar.
- **Coste**: se repiten dos textos y unas pocas líneas de estilos.

## D-06 · Comprobar y descargar

- **Comprobar**: se pide `version.json` con un máximo de 10 segundos. Si `navigator.onLine` es falso, ni se intenta. Cualquier error, respuesta rara o redirección equivale a "no hay versión nueva", sin aviso.
- **Caché**: se añade la hora a la dirección para que la TV no use una copia suya. Aun así, GitHub puede tardar hasta 10 minutos en enseñar una versión recién publicada.
- **Descargar**: `XMLHttpRequest`, como en el servicio de cuentas. Da el progreso, se puede cancelar y funciona en Chromium 53. Si pasan 30 segundos sin recibir nada, se cancela y cuenta como fallo.
- **Comprobar que llegó bien**: tamaño y SHA-256 (`crypto.subtle`) **antes** de guardarla. Si no coinciden, se descarta.
- **Nombre del fichero**: es su propio SHA-256. Así, repetir una publicación con el mismo número no puede mezclar ficheros de la caché.
- **Duración prevista**: son 101 KB, unos pocos segundos como mucho. Para probar Omitir o un corte hace falta un servidor lento (D-13).

## D-07 · Dónde se guarda lo descargado

- **Decisión**: el código va en una base de IndexedDB propia, `mytv-loader`. El estado (unas 5 líneas de JSON) va en `localStorage`, en la clave `mytv.loader`.
- **Motivo**:
  - Separado de los datos del usuario: cerrar sesión, cambiar de cuenta o limpiar el catálogo no lo toca, y el código no ocupa el espacio de sus listas.
  - El estado tiene que quedar escrito **antes** de ejecutar una versión que quizá se bloquee, y `localStorage` lo hace al momento.
- **Si no hay sitio**, guardar falla y se trata como una descarga fallida.
- **Si IndexedDB no contesta en 5 segundos**, cuenta como un error. Sin ese límite, una base bloqueada dejaría MyTv sin abrir, y el cargador no se puede corregir sin instalar a mano.

## D-08 · Cómo se sabe que una versión ha arrancado, y cómo se vuelve atrás

- **Señal**: la app llama a `window.mytvLoader.ready()` cuando ya ha pintado su primera pantalla.
- **Fallo**: la versión descargada da un error **mientras se ejecuta**, o pasan 30 segundos sin esa señal. El cargador la descarta, vuelve a cargar la página y abre la anterior con el aviso. Un error posterior no basta: puede no impedir que la versión funcione, y para eso están los 30 segundos.
- **Por qué se vuelve a cargar la página**: la versión rota puede haber dejado temporizadores y manejadores de teclas. Empezar de cero es lo único fiable.
- **Cómo se recuerda el aviso entre las dos cargas**: con `sessionStorage`. Esa segunda carga no vuelve a comprobar si hay versiones, para no sumar otros 10 segundos (SC-006).
- **Se vigilan todas las versiones descargadas en cada apertura**, no solo la primera vez. La incluida no se vigila: no hay nada detrás.
- **Los datos al volver atrás**: la anterior y la incluida tienen que poder leer lo que haya guardado la versión que falló. La regla está en [data-model.md](./data-model.md) §7.

### Si la versión se bloquea del todo

Un bloqueo total también para el temporizador del cargador. Al volver a abrir solo se sabe que la versión empezó y no terminó, y lo mismo se ve tras un corte de luz. La spec pide cosas distintas para cada caso: descartar la primera y no descartar la segunda.

- **Decisión**:
  1. Antes de ejecutar una versión nueva se anota "arrancando".
  2. Si el usuario sale o apaga, la TV avisa (`visibilitychange`, comprobado en la spec 004) y la anotación se borra. No cuenta como intento.
  3. Si al abrir sigue puesta, esa vez se abre la anterior. La siguiente vez se le da una segunda oportunidad.
  4. Si tampoco termina la segunda, queda descartada, con el aviso.
- **Alternativas descartadas**: descartarla a la primera incumple el caso del corte de luz. No descartarla nunca haría que la app se bloqueara una de cada dos veces.

### Si falla una versión que ya funcionaba

- **Decisión del usuario (2026-12-16)**: dos intentos seguidos, sea cual sea el fallo (un error, 30 segundos o un bloqueo). Al primero se reintenta la misma; al segundo se descarta y se abre la incluida, con el aviso. Usa las mismas anotaciones que una versión nueva.
- **Motivo**: detrás solo está la incluida, que puede ser muy antigua, y una versión descartada no vuelve a descargarse. Un solo arranque lento o un corte de luz no justifican ese salto. Y un bloqueo repetido no puede dejar la TV sin MyTv hasta que salga otra versión.
- **Coste**: si no pinta nada, volver a la incluida tarda más de un minuto, porque se esperan dos veces 30 segundos. SC-006 se refiere a una versión recién publicada, que se descarta al primer fallo.
- **Alternativas descartadas**: descartarla al primer fallo, por lo dicho. No anotar sus arranques, porque un bloqueo se repetiría siempre.

## D-09 · Cuándo hay que instalar a mano: la huella del cargador

- **Decisión**: al compilar se calcula una **huella** (SHA-256) de todo lo que va en el `.ipk` y el cargador no puede cambiar: el cargador ya compilado, `index.html`, `appinfo.json`, los iconos y el servicio JS. La huella va dentro del `.ipk` y también en `version.json`.
- **En la TV**: si las dos huellas son iguales, la versión se puede descargar. Si no, hay que instalarla a mano.
- **Al publicar**: el comando compara la huella con la de la versión publicada, lo dice claramente y pide confirmación antes de subir nada (FR-024).
- **Motivo**: nadie tiene que acordarse de nada, ni hay un número que subir a mano. También resuelve US5-4: si la 1.5.0 lleva el mismo cargador que la 1.4.0, la TV antigua ve que sigue sin ser el suyo.
- **Detalles comprobados**:
  - Se usa el cargador compilado, no el código fuente: cambiar un comentario no altera la huella.
  - Git guarda los textos con un final de línea y los entrega con otro. Hay que unificarlo antes de calcular o saldrían avisos falsos.
  - La versión incluida y su número quedan **fuera** de la huella, en `installed.js`. Si no, cambiaría siempre.
  - `appinfo.json` sigue en la versión 1.0.0, como hasta ahora.
- **Alternativa descartada**: un número de nivel que sube el responsable. Depende de su memoria, y FR-024 lo prohíbe.

## D-10 · Al instalar otro cargador se olvida lo descargado

- **Decisión**: el estado guarda la huella con la que se creó. Si al abrir no coincide con la instalada, se borran el estado y las versiones descargadas, y se abre la incluida.
- **Motivo**: una versión descargada para otro cargador podría necesitar algo que este no tiene (FR-018). Además, limpia solo los restos de las pruebas (D-13).
- **Si se instala a mano una versión más antigua que la descargada**, se abre la más reciente solo cuando las dos comparten cargador (FR-020). Si no, se abre la incluida. Esto último solo ocurre si el responsable instala a propósito un paquete antiguo.

## D-11 · Volver tras 30 minutos

- **Decisión**: lo hace el cargador. Anota cuándo se oculta la app y, si al volver han pasado 30 minutos o más, vuelve a cargar la página. Es exactamente como abrirla: comprueba, actualiza si toca y sale la elección de perfil.
- **Motivo**: si lo hiciera la app, una versión con ese fallo dejaría de actualizarse. En Windows no cambia nada.
- **Lo pendiente de sincronizar no se pierde**: está guardado en la TV y se envía al abrir (spec 004).
- **Sin perfil elegido también se recarga**: hoy, en ese caso, sigue la misma pantalla. Se pierde lo que se estuviera escribiendo, por ejemplo el correo. Se acepta: es lo mismo que abrir la app, y distinguirlo obligaría al cargador a saber en qué pantalla está.
- **Mientras MyTv está por detrás no se arranca ninguna versión nueva**: se espera a que vuelva, para que los 30 segundos cuenten solo con la app a la vista.

## D-12 · Publicar las dos a la vez

- **Decisión**: `npm run publish:version` sustituye a `publish:windows`. Orden: comprobar, compilar todo, enseñar el resumen y confirmar, publicar Windows como hoy, publicar la TV y comprobar las dos direcciones públicas.
- **Nunca a medias**: en Windows, `latest.yml` sube al final. En la TV, `version.json` y el código van en un solo envío de Git, y GitHub publica el conjunto.
- **Repetir es ejecutar lo mismo**: lo que ya esté completo se salta. Se usa `EP_GH_IGNORE_TIME=true` para que Windows se pueda completar aunque hayan pasado más de 2 horas, y solo si falta `latest.yml`: una versión ya completa no se sobrescribe.
- **Claves**: `GH_TOKEN` para Windows, como hoy, y el acceso de Git que el responsable ya usa para `git push`. Ninguna clave nueva ni en el repositorio (FR-025).
- **Se retira `publish:windows`** para que no se pueda publicar solo para un aparato por descuido.
- **Alternativa descartada**: GitHub Actions. Obligaría a guardar secretos y `mpv` en otro sitio, y ya se descartó en la spec 002.

## D-13 · Pruebas

- **Vitest** para las reglas: qué versión se abre, qué se descarga, los intentos, el estado dañado y la huella.
- **Servidor de pruebas en la red de casa**: se amplía `tools/update-server.mjs`, que ya sirve lento o corta. Los fallos no se pueden provocar a mano con GitHub, porque la descarga dura muy poco.
- **`tools/tv-feed.mjs`** prepara una versión de prueba con el número que se le pida: buena, que da error, que no llega a pintar, que se bloquea al arrancar, que se bloquea a partir de la segunda vez o que necesita otro cargador.
- **`MYTV_TV_FEED`** cambia la dirección del cargador al compilar un paquete de prueba. Publicar se niega si está definida. Como la dirección forma parte de la huella, al instalar el paquete bueno se olvidan las versiones de prueba (D-10).
- **Validación final** con GitHub de verdad, siguiendo [quickstart.md](./quickstart.md).

## D-14 · Avisos y Ajustes

- Los avisos los pinta **la app** con sus cuadros de siempre. El cargador solo le dice cuál toca. Así sus textos se pueden corregir sin instalar a mano.
- El aviso de instalación a mano se da por visto al pulsar Aceptar o Atrás, no al mostrarse.
- Si coinciden los dos avisos, sale primero el de la actualización fallida. El otro, la próxima vez.

## D-15 · Primera versión con cargador

- La 1.2.0 (o el número que toque) lleva el cargador y se instala a mano en la TV. Windows la recibe solo.
- La TV con la 1.1.0 no avisa de nada, porque todavía no tiene cargador. Lo explica la guía.
- La siguiente versión es la primera que la TV recibe sola, y sirve para validar SC-002 y SC-008.

---

## Dependencias nuevas

Ninguna.
