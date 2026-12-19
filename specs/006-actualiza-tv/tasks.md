---

description: "Lista de tareas de la feature 006: actualización automática en la TV LG"
---

# Tareas: MyTv – Actualización automática en la TV LG

**Entrada**: documentos de diseño de `/specs/006-actualiza-tv/`

**Requisitos previos**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Pruebas**: se incluyen las que pide el plan (research D-13): Vitest para las reglas del cargador, la huella y la publicación (L-01 a L-39 de [contracts/cargador.md](./contracts/cargador.md) §8). Lo demás se valida usando la app con [quickstart.md](./quickstart.md) (Principio IV).

**Organización**: por historia de usuario, en el orden del plan. La historia 1 es una puerta, y la 5 va antes que la 4 porque el resumen al publicar depende de la huella y del aviso.

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: se puede hacer a la vez que las demás tareas [P] de su bloque, porque toca ficheros distintos. Si antes hace falta terminar otra tarea, lo dice la propia tarea.
- **[US1…US5]**: historia de usuario a la que pertenece la tarea.
- **👤**: necesita al propietario (la TV, GitHub o una decisión). No se puede dar por hecha sin esa persona.
- **⏳**: código o ficheros temporales, que se eliminan en T009.

## Convención de rutas

Cargador en `src/loader/`, su página en `webos/index.html`, interfaz en `src/app/`, acceso al cargador en `src/platform/webos/loader.ts`, herramientas en `tools/`, pruebas en `tests/unit/`, guías en `docs/`. No se toca nada de `service/`, `webos/service/` ni `windows/`.

## Reglas que valen para todas las tareas

- **El cargador está aislado**: `src/loader/` no importa nada de fuera de su carpeta, ni siquiera tipos (D-05). Lo vigila L-34.
- **El cargador no lleva `src/polyfills.ts`**: en Chromium 53 no existen `Object.entries`, `Object.values`, `padStart`, `Promise.finally`, `Array.flat` ni `AbortController`, y `tsc` no avisa. En los estilos, sin CSS Grid ni `gap`.
- **Una sola versión por carga**: una vez ejecutada una versión, nunca se ejecuta otra en la misma página. Para cambiar, se recarga.
- **`window.mytvLoader` no se puede romper** ([cargador.md](./contracts/cargador.md) §2): las versiones futuras se ejecutarán sobre cargadores ya instalados.
- **Textos**: en la app, siempre con `t(...)`. En el cargador, en `src/loader/screen.ts`, en los dos idiomas.
- **Privacidad**: al sitio de versiones solo se le piden los ficheros. El repositorio y `gh-pages` son públicos: ni claves, ni correo, ni títulos que ve el usuario en ningún documento.
- **Nada sale a GitHub sin el visto bueno del usuario** en ese momento (T006, T009, T056 y T057).
- **En PowerShell** se escribe `npm.cmd` y `npx.cmd`.

---

## Fase 1: Preparación

**Objetivo**: partir de una base conocida y guardar lo que después ya no se podrá recuperar.

- [X] T001 Ejecutar `npm test`, `npm run typecheck` y `npm run build` sin cambios en el código y confirmar la línea base (el 2026-12-16: 454 pruebas en verde).
- [X] T002 Guardar una copia del paquete actual en `out/spike/`:
  - Comprobar que el código es el de la 1.1.0: `git diff v1.1.0 -- src webos tools package.json` no enseña nada.
  - Ejecutar `npm run package:webos` y copiar `out/com.mytv.app_1.0.0_all.ipk` a `out/spike/mytv-1.1.0.ipk`, y `dist-webos/app.js` y `dist-webos/app.css` a `out/spike/v1.1.0/`.
  - **No confundir** con `out/spike/com.mytv.app_1.0.0_all.ipk`, que ya existe y es el prototipo de la spec 005.

---

## Fase 2: Historia 1 – Comprobar en mi TV que el enfoque funciona (P1) 🚦 PUERTA

**Objetivo**: saber si el código descargado se comporta en la TV igual que el instalado, antes de construir nada.

**Prueba independiente**: con el prototipo en la LG 50UQ75006LF, abrir MyTv desde código descargado, ver contenido de la IPTV, cerrar, volver a abrir y comparar con la app instalada.

- [X] T003 [P] [US1] 👤 Con la app de hoy en la TV, hacer [quickstart.md](./quickstart.md) §1.1, puntos 2 a 4: medir 5 aperturas y rellenar la tabla; apuntar **en papel**, no en el repositorio, lo que hay en la TV; y comprobar en Windows que los perfiles, Favoritos y Seguir viendo están también en la cuenta. Tiene que hacerse antes de T007: después ya no se puede comparar (SC-003) ni recuperar lo que faltara. *Hecho: el usuario dio la media (3,5 s), no las 5 medidas. No confirmó la comparación con Windows, pero los datos siguen en la TV tras instalar encima (P-6a).*
- [X] T004 [P] [US1] ⏳ Sustituir el prototipo de la spec 005 en `tools/spike/webos/` (`index.html`, `spike.js`; `appinfo.json` conserva el identificador `com.mytv.app`). JavaScript sin compilar, manejable con ↑, ↓ y OK. En pantalla, con el resultado de cada cosa:
  - **P-7**: descargar `https://jose931.github.io/MyTv/prueba/version.json?<hora>` y, después, `https://jose931.github.io/MyTv/prueba/app.js?<hora>`, con `XMLHttpRequest` y `responseType` `arraybuffer`. De cada uno, enseñar el código de respuesta, los bytes, los segundos y si `responseURL` es la dirección pedida. El primero va solo y nada más abrir, como la comprobación real: sus segundos incluyen conectar con GitHub.
  - **P-8**: calcular el SHA-256 con `crypto.subtle` y compararlo con el esperado (constante en `spike.js`, sacada de `out/spike/v1.1.0/app.js`). Guardar el código en IndexedDB, base `mytv-spike`. Al abrir, decir si lo guardado la vez anterior sigue ahí y está bien. Botón "Recargar" que pone una marca en `sessionStorage` y recarga la página; al cargar, decir si la marca sigue.
  - **P-9**: enseñar `navigator.userAgent` entero.
  - Botón "Borrar los datos de la prueba", que elimina la base `mytv-spike` y la marca. No escribe en ninguna clave `mytv.v1.*` ni en la base `mytv`.
- [X] T005 [US1] ⏳ Añadir a `tools/spike/webos/spike.js` el botón "Arrancar MyTv descargada" (P-1): quita todo lo del prototipo, también sus manejadores de teclas; deja un `<div id="app">`; añade los estilos de `app.css`, que va copiado en la carpeta; y ejecuta el código **leído de IndexedDB** con un `<script>` y `textContent`, en la misma página (D-01). `index.html` lleva el mismo `meta viewport` que `src/index.html`. Depende de T004.
- [X] T006 [US1] 👤 ⏳ Publicar el código de prueba, tras enseñar al usuario qué se sube y recibir su visto bueno: en una carpeta temporal fuera del proyecto, crear la rama `gh-pages` sin historial, con `core.autocrlf=false`, y solo con `.nojekyll`, `prueba/app.js` (el de `out/spike/v1.1.0/`) y `prueba/version.json` (con la forma de [data-model.md](./data-model.md) §1). Enviarla a `origin`. El usuario activa Pages en GitHub (**Settings → Pages → Deploy from a branch → `gh-pages`**). Comprobar desde el ordenador que las dos direcciones de P-7 responden 200 y que el SHA-256 del código coincide.
- [X] T007 [US1] 👤 Instalar el prototipo encima de MyTv y completar la tabla de [quickstart.md](./quickstart.md) §1.3, de P-7 a P-6c. Depende de T003, T005 y T006.
  - **Antes de instalar**, recordar al usuario que, según LG, instalar encima borra los datos. No ha ocurrido en esta TV; si ocurre, tendrá que volver a entrar con su correo y su contraseña y elegir el idioma. Se instala solo si está de acuerdo.
  - Empaquetar con `npx ares-package --no-minify tools/spike/webos webos/service -o out/spike/prototipo`. Necesita el servicio JS: sin él, la IPTV no carga (P-3). Instalar con `npx ares-install -d tv out/spike/prototipo/com.mytv.app_1.0.0_all.ipk`.
  - En P-1, apuntar los segundos hasta la primera pantalla. Si se acercan a 30, consultar el plazo con el usuario.
  - Antes de P-6c, pulsar "Borrar los datos de la prueba". En P-6c se instala `out/spike/mytv-1.1.0.ipk`.
- [X] T008 [US1] 👤 Escribir los resultados, la fecha y la decisión en [quickstart.md](./quickstart.md) §1 y en [research.md](./research.md) D-02. Comparar los segundos del fichero pequeño de P-7 con el límite de 3 (SC-003): si no cabe, cuenta como fallo, porque después de publicar el cargador ya no se podría arreglar sin instalar a mano. Si algo falla, **parar**, explicar al usuario qué ha fallado y llevarle las opciones de la tabla de D-02 (FR-003).
- [X] T009 [US1] 👤 Con el visto bueno de T008, eliminar lo temporal: `tools/spike/webos/` del proyecto y `prueba/` de la rama `gh-pages`, con un commit y tras avisar al usuario. Se quedan `.nojekyll`, la rama y Pages activado. `tools/spike/windows/` no se toca.

**🚦 PUERTA**: **ninguna tarea posterior empieza hasta que el usuario conozca el resultado y dé el visto bueno** (FR-003, SC-001).

---

## Fase 3: Base común (bloquea las historias 2 a 5)

**Objetivo**: el paquete de la TV pasa a llevar un cargador que, de momento, solo abre la versión incluida. Además, las reglas y la huella, ya probadas.

### Pruebas (escribirlas primero y comprobar que FALLAN)

- [X] T010 [P] Crear `tests/unit/fingerprint.test.ts` con **L-32** y **L-33**, importando `tools/fingerprint.mjs` como hace `tests/unit/service-setup.test.ts` con su herramienta. Además: el orden en que se pasan los ficheros no cambia la huella, y cambiar solo la ruta de uno sí.
- [X] T011 [P] Crear `tests/unit/loader-state.test.ts` con las reglas de [data-model.md](./data-model.md) §1, §3, §5 y §6, sin pantalla ni red: **L-01** a **L-06**, **L-13**, **L-16** a **L-30** y **L-35** a **L-38** (la parte de qué se decide en cada una). Además:
  - `version.json`: un caso por campo que no cumple su regla y uno por campo que falta.
  - Sin `next`, el valor de `start` no cambia nada.
  - **L-34**: leer los ficheros de `src/loader/` con `node:fs` y comprobar que toda importación empieza por `./`.

### Implementación

- [X] T012 [P] Crear `tools/fingerprint.mjs` según [cargador.md](./contracts/cargador.md) §1. Dejar en verde T010:
  - `fingerprint(files)`: SHA-256, en hexadecimal, de una lista de `{ path, bytes }` en orden alfabético por ruta. De cada fichero entran su ruta, con `/`, y su contenido, separados de forma que no se puedan confundir. En los de texto (todos menos `.png`), `CRLF` pasa a `LF`.
  - `loaderFingerprint(root)`: la calcula con `dist-webos/` (`index.html`, `loader.js`, `appinfo.json`, `icon.png`, `largeIcon.png`) y `webos/service/`. Quedan fuera `app.js` e `installed.js`. Si falta un fichero, da un error.
- [X] T013 [P] Crear `src/loader/state.ts`, solo con funciones sin efectos. Dejar en verde T011:
  - **Comparar versiones** por números y **leer `version.json`**: `version`, "`mayor.menor.parche`, solo números"; `loader` y `sha256`, "64 caracteres hexadecimales"; `size`, "entero entre 1 y 5 000 000". Si algo falla, es como si no hubiera versión.
  - **Revisar el estado al abrir** (data-model §3, los 3 pasos, en ese orden). Dice además si hay que borrar las versiones descargadas.
  - **`next` que sigue en `starting`**: pasa a `again` y **en esta carga no se abre**. Hay que devolver esa indicación aparte: con el estado solo, §6 diría que `again` se abre. Si en la misma carga se descarga otra versión, esa sí. **`starting-again`** pasa a `failed`, con aviso.
  - **`good` que sigue en `starting`**: pasa a `again` y se vuelve a abrir. En `starting-again`, pasa a `failed`, con aviso, y se abre la incluida.
  - **Decidir** qué se descarga y qué queda en `manual` (tabla de §6), **qué versión se abre** y **qué aviso sale**.
  - **Transiciones** de §5: descargada, empieza, se oculta, arranca bien y falla. Las mismas para `start` y `goodStart`, con una diferencia: ante un error o 30 s, `next` se descarta a la primera y `good` a la segunda seguida. La de fallo dice si hay que reintentar o si se ha descartado. `failed` guarda siempre la mayor.
  - Si una versión se descarta al abrir y en la misma carga se descarga bien otra posterior, el aviso `failed` no sale: ya no sería verdad.
- [X] T014 [P] Crear `webos/index.html` y un `src/loader/main.ts` mínimo:
  - `webos/index.html`: `charset` y `viewport` como los de `src/index.html`, fondo `#0f1118` desde el primer momento, `<div id="app">`, y los scripts `installed.js` y `loader.js`, en ese orden. Sin `app.css` ni `app.js`.
  - `src/loader/main.ts`: ejecuta la versión incluida añadiendo `<script src="app.js">`. Es la red de seguridad de [cargador.md](./contracts/cargador.md) §3. Arranca solo si existe `document`, para poder importarlo en las pruebas.
- [X] T015 Adaptar `tools/build.mjs` para webOS (D-04, D-05, D-09). Windows y la compilación sin plataforma no cambian. Depende de T012 y T014:
  - **`app.js` con los estilos dentro**: compilar antes `src/styles/app.css` e incluir el resultado, de modo que lo primero que haga el código sea añadir un `<style>`. Deja de salir `dist-webos/app.css`.
  - **`loader.js`**: desde `src/loader/main.ts`, con los mismos ajustes de esbuild y la constante `__TV_FEED__`, `https://jose931.github.io/MyTv/`. Declararla en `src/globals.d.ts` y definirla en `vitest.config.ts`. El cargador no recibe `__APP_VERSION__`: cambiaría la huella en cada versión.
  - **`MYTV_TV_FEED`**: si existe, sustituye esa dirección, terminada siempre en `/`, y la consola avisa de que es un paquete de prueba.
  - **`installed.js`**, al final: `window.mytvInstalled = { version, loader }` con la huella de T012.
  - Copiar `webos/index.html` en lugar de `src/index.html`.
  - En `package.json`, añadir `--no-minify` a `ares-package` en `package:webos`. Comprobado el 2026-12-16: sin esa opción, la herramienta de LG reescribe `app.js` y la versión incluida no es idéntica a la publicada, como pide D-04.

**Punto de control**: `npm test`, `npm run typecheck` y `npm run build` en verde. Dos compilaciones seguidas dan la misma huella. `dist-webos/index.html`, abierta en el navegador del ordenador, llega a la pantalla de acceso.

---

## Fase 4: Historia 2 – Actualizarse sola al entrar (P1) 🎯 MVP

**Objetivo**: al abrir MyTv en la TV, si hay versión nueva se descarga con progreso y la app arranca con ella.

**Prueba independiente**: con el cargador instalado y una versión nueva en el servidor de pruebas, abrir MyTv, esperar sin tocar nada y mirar la versión en Ajustes.

### Pruebas (escribirlas primero y comprobar que FALLAN)

- [X] T016 [US2] Crear `tests/unit/loader-boot.test.ts`, con relojes simulados y la red, el almacén, la pantalla, la recarga y la ejecución de código de mentira:
  - **La red** (`src/loader/net.ts`, con un `XMLHttpRequest` simulado): **L-07**, **L-08**, **L-09**, **L-10** y **L-11**. Además: sin conexión (`navigator.onLine` falso) no se pide nada; un 404 es "sin versión nueva"; las direcciones son las de [cargador.md](./contracts/cargador.md) §4 y no se añade ninguna cabecera.
  - **La secuencia** (`src/loader/main.ts`): **L-01**, **L-03**, **L-11**, **L-12** (no se guarda nada), **L-13**, **L-30**, **L-31** y **L-39**. Además: con la app oculta no se ejecuta nada hasta que vuelve, y el estado `starting` está escrito **antes** de ejecutar.

### Implementación

- [X] T017 [P] [US2] Crear `src/loader/net.ts` según [cargador.md](./contracts/cargador.md) §4, con `XMLHttpRequest`:
  - **Comprobar**: `<__TV_FEED__>tv/version.json?<hora>`, 10 s como mucho en total. Todo lo que no sea una respuesta 200 válida, desde la misma dirección pedida, es "sin versión nueva".
  - **Descargar**: `<__TV_FEED__>tv/<sha256>.js` como `arraybuffer`. Progreso sobre `size`, 100 como máximo. Se cancela a los 30 s sin recibir datos (fallo) o cuando lo pide el usuario (omitida). Tres resultados distintos: el código, omitida o fallo.
  - **Antes de entregar el código**: comparar los bytes y el SHA-256 (`crypto.subtle`) y, después, pasarlo a texto UTF-8.
- [X] T018 [P] [US2] Crear `src/loader/store.ts` ([data-model.md](./data-model.md) §3 y §4): el estado, en `localStorage`, clave `mytv.loader`; el código, en IndexedDB, base `mytv-loader`, almacén `code`, clave `version`. Operaciones: leer y guardar el estado, listar versiones, leer y guardar una, y borrar todas menos las indicadas. Los errores al escribir **se propagan**: el cargador tiene que saber que no se ha guardado. Si IndexedDB no contesta en 5 s, cuenta como error; sin ese límite, una base bloqueada dejaría MyTv sin abrir. El idioma se lee de `mytv.v1.prefs` y no se escribe nada en `mytv.v1.*`.
- [X] T019 [P] [US2] Crear `src/loader/screen.ts` con la pantalla y los textos de [cargador.md](./contracts/cargador.md) §5, y sus estilos en `webos/index.html`. Mismo aspecto que `.screen-updating` de `src/styles/app.css`, con nombres de clase propios para no chocar con los de la app. Va por encima de `#app`. La ayuda "Pulsa Atrás para omitir" desaparece al terminar la descarga.
- [X] T020 [US2] Completar `src/loader/main.ts` con la secuencia de [cargador.md](./contracts/cargador.md) §3. Depende de T013 y de T017 a T019. Recibe sus piezas como parámetros, para las pruebas. Dejar en verde T016, salvo L-31:
  - **Orden al descargar**: guardar el código, guardar el estado y borrar lo que ya no se use.
  - **Atrás** (tecla 461) durante la descarga la cancela y abre la versión que había. En otro momento no hace nada. El cargador deja de escuchar el mando justo antes de ejecutar la versión.
  - **Ejecutar**: esperar a que MyTv esté a la vista, escribir `starting` o `starting-again` si es una versión descargada (en `start` o en `goodStart`), crear `window.mytvLoader` y ejecutar. Lo descargado, con `<script>` y `textContent`; la incluida, con `src="app.js"`.
  - **`ready()`**: solo cuenta la primera llamada, también con MyTv oculta. Quita la pantalla del cargador, pasa `next` a `good` o deja `goodStart` en `new`, según cuál se haya abierto, y borra las versiones que no sean `good` ni `next`.
  - La pantalla solo sale al descargar y sigue hasta `ready()`. Si no hay descarga, se ve el fondo, como hoy.
- [X] T021 [US2] Añadir a `src/loader/main.ts` la vuelta tras 30 minutos (D-11, [cargador.md](./contracts/cargador.md) §6): con `visibilitychange`, apuntar la hora al ocultarse y, al volver con 30 minutos o más, ocultar la página y recargar. Registrarlo antes de ejecutar la versión. Dejar en verde L-31. Depende de T020.
- [X] T022 [P] [US2] Dar a la app acceso al cargador: el tipo y `loader?` en `Platform` (`src/platform/types.ts`, copia de [cargador.md](./contracts/cargador.md) §2), `src/platform/webos/loader.ts`, que devuelve `window.mytvLoader` o `undefined`, y su uso en `webosPlatform()` de `src/platform/index.ts`. `updates` sigue sin definir en webOS. En `src/core/storage.ts`, un comentario con la regla de [data-model.md](./data-model.md) §7: el formato de los datos solo se amplía, y `prefs.language` lo lee el cargador.
- [X] T023 [US2] En `src/app/App.tsx`, llamar a `ready()` en un `useEffect` cuando `entry` deja de ser `null`, es decir, con la primera pantalla ya pintada, sea la que sea. Si esa pantalla da un error al pintarse, no debe llegar a llamarse. Depende de T022.
- [X] T024 [P] [US2] En `src/app/screens/Settings.tsx`, mostrar `settings.version` también en la TV: quitar la condición de Windows y actualizar el comentario (FR-021).
- [X] T025 [P] [US2] Ampliar `tools/update-server.mjs` según [publicacion.md](./contracts/publicacion.md) §5: `--lan` escucha en la red de casa, envía `Access-Control-Allow-Origin: *` y enseña la dirección que hay que poner en `MYTV_TV_FEED`. `--slow` frena también los `.js` de `tv/`, a unos 10 KB/s; `version.json`, nunca. Añadir los tipos `.json` y `.js`. Sin `--lan`, solo responde a este ordenador, como hoy. Actualizar la cabecera del fichero.
- [X] T026 [P] [US2] Crear `tools/tv-feed.mjs` (`<carpeta> --version <x.y.z>`) y añadir `MYTV_TEST_VERSION` a `tools/build.mjs`:
  - `MYTV_TEST_VERSION` sustituye la versión en `__APP_VERSION__` y en `installed.js`. Sin `MYTV_TV_FEED`, la compilación se para.
  - `tv-feed.mjs` compila con esas variables y deja en la carpeta `tv/<sha256>.js` y `tv/version.json`, con la huella de T012. Se niega a funcionar si falta `MYTV_TV_FEED`: la huella no coincidiría con la del paquete instalado y la TV pediría instalar a mano.
- [X] T027 [US2] Comprobar el recorrido en el ordenador antes de ir a la TV, con `MYTV_TV_FEED` en `http://localhost:8790/` y `dist-webos/index.html` abierta en el navegador: descarga, progreso, arranque con la versión nueva, versión en Ajustes, segunda apertura sin pantalla, y Omitir con `--slow` (simulando la tecla 461). Depende de T015 y de T020 a T026.
- [X] T028 [US2] 👤 Preparar la TV con [quickstart.md](./quickstart.md) §3 y validar §4 (4.1 a 4.10), con la tabla de aperturas. Los datos de 4.3 se comparan con lo apuntado en T003. *El 2026-12-16 se validaron 4.1 a 4.8 y 4.9a. 4.9b y 4.10 quedan para la próxima sesión con la TV: el ordenador cambió de dirección en la red y la TV no llegó a la 9.0.6. El 2026-12-19, con el paquete nuevo, la TV se actualizó sola a la 9.0.6 y a la 9.0.7, pero las dos veces al abrir MyTv de cero: después, 4.9b (la recarga sola a los 36 minutos actualiza a la 9.0.8) y 4.10 (media de 2,5 s), superadas.*

**Punto de control**: la TV se actualiza sola desde el servidor de pruebas. **Todavía no se publica**: falta la historia 3.

---

## Fase 5: Historia 3 – Seguir teniendo MyTv aunque la actualización salga mal (P1)

**Objetivo**: con cualquier fallo, MyTv se abre con una versión que funciona.

**Prueba independiente**: abrir MyTv sin internet, cortar internet durante una descarga y servir una versión que no arranca. En los tres casos se abre una versión que funciona.

### Pruebas (escribirlas primero y comprobar que FALLAN)

- [X] T029 [US3] Ampliar `tests/unit/loader-boot.test.ts` con **L-14** a **L-18**, **L-21**, **L-29** y **L-35** a **L-38**, y con el aviso `failed` de **L-09**, **L-10** y **L-12**. Además:
  - Un error de la versión posterior a la ejecución del script no la descarta por sí solo: decide el plazo de 30 s.
  - Los 30 s no corren con MyTv oculta y vuelven a empezar al volver.
  - Si falla cualquier pieza del cargador (`installed.js` ausente, almacén que da error o no contesta), se ejecuta la incluida. Si ya se había ejecutado una versión, no se ejecuta otra.

### Implementación

- [X] T030 [US3] Añadir a `src/loader/main.ts` la vigilancia del arranque (D-08, FR-014). Depende de T020:
  - Se vigila toda versión descargada, en cada apertura; la incluida, no. Falla si da un error **mientras se ejecuta su script** (también si no se puede leer) o si pasan 30 s a la vista sin `ready()`.
  - Al fallar: anotarlo en el estado (T013), poner la marca `mytv.loader.failed` en `sessionStorage` y recargar. La marca vale `notice` si la versión se ha descartado, o `retry` si hay que reintentar `good`.
  - Al cargar con la marca: borrarla y no comprobar si hay versiones. Con `notice`, abrir la que toque con el aviso `failed`. Con `retry`, volver a abrir `good`, aunque haya un `next` pendiente, y sin aviso.
  - Pasar a `window.mytvLoader.notice` el aviso que toque, también cuando ha fallado la descarga. Omitir no avisa.
- [X] T031 [US3] Añadir a `src/loader/main.ts` salir y volver durante el primer arranque ([cargador.md](./contracts/cargador.md) §6, dos primeras filas): al ocultarse, `starting` vuelve a `new` y `starting-again` a `again`, y los 30 s se paran; al volver, se anota otra vez y empiezan de cero. Igual con `good`. Depende de T030.
- [X] T032 [US3] Completar la red de seguridad en `src/loader/main.ts`: cualquier error del cargador, en cualquier punto anterior a ejecutar una versión, acaba ejecutando la incluida, con la pantalla del cargador quitada y sin aviso. Dejar en verde T029. Depende de T031.
- [X] T033 [P] [US3] En `src/main.tsx`, al terminar el arranque normal (tras `continueBoot`), si `platform.loader` trae el aviso `failed`, mostrar `update.failed` con `common.accept`, igual que hace Windows. Si además sale `sync.offline`, se ve primero el de la actualización.
- [X] T034 [P] [US3] Añadir a `tools/tv-feed.mjs` `--break throw`, `--break silent`, `--break hang` y `--break later` ([publicacion.md](./contracts/publicacion.md) §5). `later` se bloquea solo si el estado del cargador dice que esa versión ya es `good`: así no deja ningún resto en la TV. El tamaño y el SHA-256 de `version.json` son los del fichero roto: tiene que llegar íntegro y fallar al arrancar.
- [X] T035 [P] [US3] En `tools/update-server.mjs`, aplicar `--cut` también a los `.js` de `tv/` y añadir `--stall`, que envía la mitad y deja de enviar sin cortar.
- [X] T036 [US3] 👤 Validar [quickstart.md](./quickstart.md) §5 (5.1 a 5.16) en la TV, con el paquete de prueba vuelto a instalar: el cargador ha cambiado desde T028. *Hecho el 2026-12-19, con el paquete de prueba nuevo: todo superado. En 5.3 cortó la conexión el servidor (`--slow --cut`): la TV va por wifi y para desconectarla hay que salir de MyTv.*

**Punto de control**: ninguna versión rota ni ningún corte deja la TV sin MyTv.

---

## Fase 6: Historia 5 – Saber que una versión hay que instalarla a mano (P2)

**Objetivo**: si una versión necesita otro cargador, la TV sigue con la que tiene y avisa.

**Prueba independiente**: servir una versión de ese tipo, abrir MyTv en la TV, leer el aviso, comprobar que todo funciona e instalarla a mano con la guía.

### Pruebas (escribirlas primero y comprobar que FALLAN)

- [X] T037 [US5] Ampliar `tests/unit/loader-boot.test.ts` con **L-22** a **L-26**, mirando lo que recibe la app en `notice` y `manual`. Además: si coinciden los dos avisos, sale `failed` y el de instalar a mano queda para la próxima apertura; si la app no llama a `manualSeen()`, vuelve a salir.

### Implementación

- [X] T038 [P] [US5] Añadir `update.manual` y `settings.manualPending` a `src/core/i18n/es.json` y `src/core/i18n/en.json`, con los textos de [cargador.md](./contracts/cargador.md) §7, tal cual. `tests/unit/i18n.test.ts` debe seguir en verde.
- [X] T039 [US5] En `src/loader/main.ts`, rellenar `manual` y el aviso `manual` de `window.mytvLoader`, y hacer que `manualSeen()` guarde esa versión en el estado. Dejar en verde T037.
- [X] T040 [US5] En `src/main.tsx`, mostrar `update.manual` con `{version}` cuando el aviso es `manual`. Llamar a `manualSeen()` tanto al pulsar Aceptar (`onPress`) como con Atrás (`onDismiss`), no al mostrarlo (D-14). Depende de T033 y T038.
- [X] T041 [P] [US5] En `src/app/screens/Settings.tsx`, mostrar `settings.manualPending` debajo de la versión mientras `platform.loader.manual` no sea `null`. Esa pantalla ya casi llena los 1080 píxeles y no se desplaza: comprobar a 1920×1080, en los dos idiomas, que las dos líneas se ven enteras. Depende de T038.
- [X] T042 [P] [US5] Añadir `--manual` a `tools/tv-feed.mjs`: `version.json` lleva una huella válida, pero distinta.
- [X] T043 [P] [US5] Actualizar `docs/instalacion-lg-webos.md` (FR-031). Va aquí porque la prueba 6.5 la usa:
  - La última instalación a mano: se hace una vez, encima de la app actual y sin perder los datos. Después, MyTv se actualiza sola al abrirla, con qué se ve y cómo omitirla.
  - Sustituir "Para **actualizar** MyTv a una versión nueva, repite este mismo paso": ahora solo hace falta cuando sale el aviso. Qué dice el aviso, dónde se ve en Ajustes y qué pasos seguir, con el modo desarrollador activo.
  - En los problemas frecuentes: "No se ha podido actualizar…" y qué hacer si una versión nueva no llega.
- [X] T044 [US5] 👤 Validar [quickstart.md](./quickstart.md) §6 (6.1 a 6.6) en la TV, con el paquete de prueba vuelto a instalar. La 6.5 cambia de dirección para que cambie la huella, como en un caso real, y comprobar que la TV olvida lo descargado (D-10).

**Punto de control**: lo que se instala a mano en la TV está completo. A partir de aquí, cambiar el cargador después de publicar obliga a otra instalación a mano.

---

## Fase 7: Historia 4 – Publicar una vez para Windows y la TV (P2)

**Objetivo**: un solo comando publica la versión para los dos aparatos, sin dejarla a medias.

**Prueba independiente**: publicar una versión con la guía y abrir MyTv en los dos aparatos. Se hace en el cierre (T056 y T057), porque llega a todas las instalaciones de Windows.

### Pruebas (escribirlas primero y comprobar que FALLAN)

- [X] T045 [US4] Crear `tests/unit/publish.test.ts` para las decisiones de `tools/publish.mjs`, sin Git ni red ([publicacion.md](./contracts/publicacion.md) §3 y §4):
  - **Qué falta por publicar**: nada publicado; solo Windows completo; los dos completos (se para); versión menor que la publicada (se para); primera publicación para la TV.
  - **Comprobaciones previas**: cada una que falla, con su mensaje. Con `MYTV_TV_FEED` o `MYTV_TEST_VERSION` definidas, se para.
  - **Resumen**: mismo cargador, cargador distinto y primera publicación, con los textos del contrato.
  - **Respuesta**: solo `s` publica. Ni Intro ni ninguna otra cosa.
  - Ningún mensaje contiene el valor de `GH_TOKEN`.

### Implementación

- [X] T046 [US4] Crear `tools/publish.mjs` con los pasos 1 a 4 del contrato. Dejar en verde T045. Importarlo en una prueba no debe ejecutar nada:
  - **Paso 1**: carpeta sin cambios; la etiqueta `v<versión>` apunta al commit actual, también en GitHub (las de `npm version` llevan anotación: hay que comparar con el commit al que apuntan); `GH_TOKEN` existe.
  - **Paso 2**: `tv/version.json` de la rama `gh-pages` de `origin`, y `latest.yml` de la versión `v<versión>` y de la última en *Releases*. Un fallo de red no es "no hay nada publicado": se para.
  - **Pasos 3 y 4**: ejecutar `package:webos`, calcular la huella con T012, enseñar el resumen y preguntar.
- [X] T047 [US4] Añadir a `tools/publish.mjs` el paso 5: compilar para Windows y ejecutar `electron-builder --config windows/electron-builder.yml --publish always` con `EP_GH_IGNORE_TIME=true`. Se salta si `latest.yml` de esa versión ya está. Al terminar, comprobar que `latest.yml` está en *Releases*: si no, parar antes de publicar la TV. Depende de T046.
- [X] T048 [US4] Añadir a `tools/publish.mjs` los pasos 6 y 7. Depende de T047:
  - **Paso 6**: en una copia temporal de `gh-pages`, que se borra al acabar aunque falle. Un solo commit con `.nojekyll`, `tv/<sha256>.js` y `tv/version.json`, y enviarlo. Los ficheros anteriores se quedan. Se salta si ya está esa versión. Si la rama no existe, se crea.
  - Con `core.autocrlf=false` en esa copia: aquí Git cambia los finales de línea, y el SHA-256 dejaría de coincidir. El autor del commit es el mismo que en el proyecto.
  - El remoto y la carpeta son parámetros, para poder ensayarlo en T051.
  - **Paso 7**: esperar, 10 minutos como mucho, a que las dos direcciones públicas muestren la versión. Si no, dar las direcciones para mirarlo después.
  - Cualquier fallo termina con un código distinto de 0 y dice en qué aparato ha quedado publicada.
- [X] T049 [US4] En `package.json`, añadir `publish:version` (`node tools/publish.mjs`) y eliminar `publish:windows`. Depende de T048.
- [X] T050 [P] [US4] Actualizar `docs/publicar-version.md` (FR-032): vale para los dos aparatos.
  - Una sola vez: tener Pages activado en la rama `gh-pages`.
  - Publicar con `npm.cmd run publish:version`, cómo leer el resumen y qué hacer cuando dice que en la TV hay que instalarla a mano.
  - Comprobarlo en *Releases* y en `https://jose931.github.io/MyTv/tv/version.json`. GitHub puede tardar 10 minutos.
  - **Si falla a medias, se repite el mismo comando con el mismo número.** Quitar los consejos de borrar la *Release* y repetir.
  - El formato de los datos guardados en la TV solo se amplía ([data-model.md](./data-model.md) §7): si una versión no arranca, la anterior tiene que poder leerlos.
  - No renombrar el repositorio ni el usuario, ni borrar `gh-pages`: la TV dejaría de recibir versiones sin avisar.
- [X] T051 [US4] Ensayar `tools/publish.mjs` sin publicar nada. Depende de T049: *Hecho el 2026-12-19. El paso 6, contra un repositorio vacío: crea la rama, añade otra versión, no repite, y el SHA-256 coincide también con `core.autocrlf=true` en la configuración global. Los pasos 2 a 4, contra GitHub de verdad para una 1.2.0 imaginaria, contestando N: GitHub y la carpeta, sin cambios. La pregunta en la ventana, con la etiqueta de verdad, se contesta primero con N en T056.*
  - Contestar `N` en el resumen y comprobar que no ha cambiado nada en GitHub ni en la rama actual.
  - Ejecutar el paso 6 contra un repositorio Git vacío creado en una carpeta temporal: primera vez (crea la rama), una versión más, y repetición (no hace nada). El SHA-256 del fichero guardado en la rama coincide con su nombre.

**Punto de control**: todo listo para publicar. La validación real va en el cierre.

---

## Fase 8: Cierre

- [X] T052 [P] Actualizar `docs/puesta-en-marcha.md` (FR-032) para que diga lo mismo que las otras dos guías: la tabla del principio ("4. Instalar en la TV" ya no es "Con cada versión"), los apartados 4 y "Actualizar MyTv", "Si algo falla" y la tabla de comandos, con `publish:version`.
- [X] T053 [P] Revisar FR-025 a FR-028 en el código: las peticiones de `src/loader/net.ts` no llevan cookies, cabeceras propias ni datos del usuario; solo salen hacia `__TV_FEED__`; no se ejecuta nada sin comprobar el SHA-256; y no hay ninguna clave en `src/`, `tools/`, `docs/` ni `specs/006-actualiza-tv/`.
- [X] T054 Buscar restos (`publish:windows` fuera de las specs anteriores, `app.css` en lo de webOS, importaciones sin usar). Con todas las variables `MYTV_*` sin definir, ejecutar `npm test`, `npm run typecheck`, `npm run build`, `npm run package:webos` y `npm run package:windows`. Comprobar que el `app.js` de dentro del `.ipk` es idéntico a `dist-webos/app.js`. *Hecho el 2026-12-19: sin restos; el único aviso de variables sin usar está en `src/platform/webos/subtitles.ts`, de la spec 005, que esta rama no toca. 573 pruebas en verde, los dos paquetes creados y el `app.js` del `.ipk` idéntico.*
- [X] T055 👤 Validar [quickstart.md](./quickstart.md) §8: todo se ha hecho solo con el mando, y las tres guías dicen lo mismo. Depende de T043, T050 y T052.
- [X] T056 👤 Publicar de verdad la primera versión con cargador ([quickstart.md](./quickstart.md) 7.1 y 7.2), siguiendo solo la guía. Antes, acordar con el usuario el número (la 1.2.0, según D-15) y si la rama se integra antes en `master`, y recibir su visto bueno: **llega a todas las instalaciones de Windows**. Después, instalarla en la TV con la guía y comparar los datos. Al instalarla se borran solas las versiones de prueba. Depende de T053 a T055. *Hecho el 2026-12-19: la rama se integró en `master` y el usuario publicó la 1.2.0 con la guía. Antes, el ensayo con N (pendiente de T051) mostró que la compilación de dentro se comía la respuesta si llegaba por una tubería: no publicaba, pero tampoco lo decía. Se corrige en la versión siguiente. En la TV, la 1.2.0 abrió con todos los datos y su cargador borró solo los restos de las pruebas.*
- [X] T057 👤 Publicar la versión siguiente y validar [quickstart.md](./quickstart.md) 7.3 a 7.7. Basta con subir el número. Cortar internet durante esta misma publicación (7.5) y repetir el comando (7.6). Además, sin versión nueva, repetir las 5 aperturas de 4.10: en la sección 4 la comprobación va al ordenador de casa, y aquí va a GitHub (SC-003). Depende de T056. *Hecho el 2026-12-19 con la 1.2.1, que lleva además la corrección de `publish:version` vista en T056. Ensayo con N, ya con la respuesta bien leída; el resumen dijo que la TV la recibiría sola. El usuario cortó internet durante la subida de Windows: ningún aparato recibió nada; al repetir el comando quedó completa en los dos. Windows y la TV se actualizaron solos a la 1.2.1. Las 5 aperturas contra GitHub: media de 2,8 s.*
- [X] T058 Revisar el resultado contra los cinco principios de `.specify/memory/constitution.md`, completar [quickstart.md](./quickstart.md) §9, poner la [spec](./spec.md) como terminada y anotar en [plan.md](./plan.md) las desviaciones, si las hay.

---

## Dependencias y orden

### Entre fases

```text
Preparación ─► US1 ─► 🚦 PUERTA ─► Base ─► US2 ─► US3 ─► US5 ─► US4 ─► Cierre
```

| Historia | Depende de | Por qué |
|---|---|---|
| US1 | Preparación | Hace falta la copia de la 1.1.0 y medir antes de tocar la TV |
| US2 | Puerta y base | Usa las reglas, la huella y el paquete nuevo |
| US3 | US2 | Vigila el arranque que construye US2 y amplía sus herramientas de prueba |
| US5 | US2 y T033 | Usa la relación entre el cargador y la app, y el mismo punto del arranque para avisar |
| US4 | Base | Solo necesita la huella. Va la última para que lo primero que se publique ya sepa recuperarse y avisar |

**US2, US3 y US5 se entregan juntas** en la primera versión con cargador. Cambiar el cargador después obliga a instalar a mano otra vez.

### Dentro de cada historia

1. Pruebas automáticas, comprobando que fallan.
2. El cargador y, después, la app.
3. Herramientas de prueba.
4. Validación en la TV (👤) antes de pasar a la siguiente.

### Ficheros que tocan varias tareas (no hacerlas a la vez)

- `src/loader/main.ts`: T014, T020, T021, T030, T031, T032, T039. Es el motivo principal para hacer las historias en orden.
- `tests/unit/loader-boot.test.ts`: T016, T029, T037.
- `webos/index.html`: T014, T019.
- `src/main.tsx`: T033, T040. `src/app/screens/Settings.tsx`: T024, T041.
- `tools/build.mjs`: T015, T026. `tools/tv-feed.mjs`: T026, T034, T042. `tools/update-server.mjs`: T025, T035.
- `tools/publish.mjs`: T046, T047, T048.
- `package.json`: T015, T049.

## Ejemplos de trabajo en paralelo

```text
US1:    T003 (en la TV) + T004 (prototipo)
Base:   T010 + T011 (pruebas)  ·  T012 + T013 + T014
US2:    T017 + T018 + T019  ·  T022 + T024 + T025 + T026, a la vez que T020
US3:    T033 + T034 + T035, a la vez que T030 → T031 → T032
US5:    T038 + T042 + T043, a la vez que T037 → T039; después, T040 + T041
US4:    T050 a la vez que T046 → T047 → T048
Cierre: T052 + T053
```

## Estrategia de implementación

### Primera versión útil (MVP)

- **Lo primero que da un resultado**: fase 2 (US1). No construye nada, pero decide si se sigue.
- **Mínimo que se puede probar en la TV**: hasta la fase 4 (US1 + US2), con el servidor de pruebas.
- **Mínimo que se puede publicar**: hasta la fase 7. Antes, una versión rota podría dejar la TV sin MyTv, o la TV quedarse anticuada sin avisar.

### Entrega por pasos

1. Preparación y US1 → **decide el usuario**.
2. Base y US2 → validar en la TV con versiones de prueba.
3. US3 → validar.
4. US5 → validar. El cargador queda cerrado.
5. US4 → ensayar sin publicar.
6. Cierre: dos publicaciones reales seguidas. La segunda es la primera que la TV recibe sola.

## Notas

- Guardar un commit al terminar cada tarea o grupo lógico.
- Mientras dure el trabajo, la TV tendrá paquetes de prueba: si el ordenador está apagado, MyTv se abre igual, con la versión guardada. Para volver a la de siempre se instala `out/spike/mytv-1.1.0.ipk`.
- `MYTV_TV_FEED` solo vive en la ventana de PowerShell donde se define. Cerrarla al terminar cada tanda de pruebas.
- Si durante el trabajo surge algo que no está en la spec, se anota y no se construye (Principio III).
- El 2026-12-16 se corrigieron la spec, los documentos de diseño y esta lista con los resultados de `/speckit-analyze`. Lo principal: dos intentos para una versión que ya funcionaba (FR-014, data-model §5).
