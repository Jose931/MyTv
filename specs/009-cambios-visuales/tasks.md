---

description: "Lista de tareas de la feature 009: logo en la TV, sello en Inicio y acabado más profesional"
---

# Tareas: MyTv – Logo en la TV, sello en Inicio y acabado más profesional

**Entrada**: documentos de diseño de `/specs/009-cambios-visuales/`

**Requisitos previos**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Pruebas**: solo las que pide el plan.

- Vitest:
  - `tests/unit/brand-assets.test.ts` (A-01 … A-05);
  - las de la huella y la publicación que ya existen (`fingerprint.test.ts`, `publish.test.ts`), que no cambian.
- Sombras, foco, movimiento y tipografía se validan usando la app con [quickstart.md](./quickstart.md), comparando con capturas de la 1.4.0 (Principio IV).

**Organización**: por historia de usuario, en el orden del plan, con dos bases:

- **Base de la marca** (Fase 2): bloquea US1, US2 y US3. Incluye `Logo.tsx`, que el plan ponía en US3. Así US2 (P2) puede ir antes que US3 (P3) sin depender de ella.
- **Base del acabado** (Fase 6): bloquea US4, US5 y US6.
- **Mismo fichero**: US2, US3, la base del acabado, US4, US5 y US6 tocan `src/styles/app.css`. Se hacen de una en una y en este orden.
- **US5 se apoya en US4**: usa sus sombras para «elevar».

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: se puede hacer a la vez que las demás tareas [P] de su bloque, porque toca ficheros distintos. Si antes hace falta terminar otra tarea, lo dice la propia tarea.
- **[US1…US6]**: historia de usuario a la que pertenece la tarea.
- **👤**: necesita al propietario (la TV, un monitor 4K, la cuenta de IPTV o una decisión). No se puede dar por hecha sin esa persona.
- **🚦**: puerta. No se sigue hasta que se cumple.

## Convención de rutas

| Qué | Dónde |
|---|---|
| Herramientas de desarrollo | `tools/` |
| Logo del usuario y ficheros generados | `assets/logo/` |
| Ficha e iconos de la TV | `webos/` |
| Raíz de la app | `src/app/App.tsx` |
| Componentes | `src/app/components/` |
| Pantallas | `src/app/screens/` |
| Estilos | `src/styles/app.css` |
| Pruebas | `tests/unit/` |
| Guías de usuario | `docs/` |

**No se toca**:

- `Row.tsx`, `src/app/nav/` (`spatial.ts`, `useZone.ts`, `keys.ts`, `pointer.ts`) ni `src/core/` (tampoco los textos);
- `tools/build.mjs`, `tools/fingerprint.mjs` ni `tools/publish.mjs`;
- `src/loader/`, `service/` ni `windows/`;
- el código de los componentes del reproductor (solo cambia su CSS);
- `docs/instalacion-lg-webos.md`, la guía de la TV (FR-004);
- los originales de `assets/logo/`.

## Reglas que valen para todas las tareas

- **La estructura y los colores no cambian** (FR-012, FR-013, [contracts/acabado.md §1](./contracts/acabado.md)).
  - Solo se tocan `box-shadow`, `transform`, `background` (solo degradados entre variables de la app), `text-shadow`, `letter-spacing`, `font-weight`, `transition` y `animation`.
  - **Excepciones, con motivo**:
    - la altura de línea de `.card-title` y `.card-meta`;
    - `FOCUS_ROOM` en la rejilla;
    - el campo de búsqueda, que encoge;
    - el logotipo en lugar de la palabra «MyTv».
  - **Colores nuevos**: ninguno. Las sombras son `rgba(0, 0, 0, …)` y el anillo apagado es el amarillo del foco transparente. Los únicos colores nuevos son los de dentro del logo.
- **Chromium 53 (TV)**:
  - **En el CSS**: ni `gap`, ni `grid`, ni `display: contents`, ni `outline` redondeado. Sí se pueden usar variables, `transform`, `transition`, `@keyframes`, `box-shadow` múltiple y degradados lineales.
  - **En lo que también carga la TV** (`Logo.tsx`, `Dialog.tsx`, `App.tsx`, `Grid.tsx`, `Home.tsx` y las pantallas): sin `Object.entries`, `Object.values`, `padStart`, `Array.flat`, `Array.prototype.find` ni `Promise.finally` fuera de lo que ya cubre `src/polyfills.ts`. Para buscar, `filter(...)[0]`, como el resto del código.
  - `tools/make-logos.cjs` se ejecuta con Electron 33, no en la TV: no le afecta.
- **Ningún texto nuevo en la app** (Principio II).
  - No se añade ninguna clave en `src/core/i18n/`.
  - `alt="MyTv"` es la marca, igual en los dos idiomas, y no se ve.
  - Tampoco en `docs/`: la guía de la TV solo existe en español y no se toca (FR-004). La nota sobre el icono va a la idea de la guía en inglés (T014).
- **Nunca se espera en el código** (FR-025, [contracts/acabado.md §5.4](./contracts/acabado.md)):
  - ni `setTimeout` antes de mover el foco, ni `transitionend`, ni bloqueo de teclas;
  - la única espera nueva es la de la copia del aviso que se desvanece (T033), y solo borra algo que ya no responde.
- **Estilos**:
  - Todo lo nuevo lleva un comentario `/* 009 · … */`, como en las specs anteriores.
  - Cuando el contrato dice que algo **se quita**, **se sustituye** o pasa de «hoy» a «ahora», se cambia la regla de hoy en su sitio. Lo nuevo va en los bloques de la tabla de abajo.
- **Solo en la TV** (FR-014, FR-032): un efecto solo se quita en la TV, con `html:not(.is-desktop)`, en el último bloque del fichero y solo si S-1 lo pide. Windows lo conserva todo.
- **Sin alcance fantasma** (Principio III). No se añade nada de esto:
  - que el sello haga algo al pulsarlo;
  - animaciones al cambiar de pantalla, al desplazar filas o en el reproductor;
  - colores, tipos de letra o textos nuevos;
  - cambios en el icono de Windows o en la pantalla del cargador de la TV;
  - fondos con la imagen de la ficha;
  - `will-change`, animaciones en JavaScript, comparación automática de capturas o librerías de imágenes.
- **Datos personales** (Principio V): las capturas se hacen con los datos de prueba (`npm.cmd run mock`) y se guardan **fuera del repositorio**, porque Ajustes enseña el correo.
- **Una sola conexión de IPTV**: las pruebas en la TV se hacen de una en una y no a la vez que las de Windows con la cuenta real.
- **Los paquetes de prueba sustituyen a la 1.4.0 en la TV**:
  - la medida de la 1.4.0 (T004) se hace antes del primer paquete de prueba (T013);
  - antes de publicar, se vuelve a instalar la 1.4.0 (T048).
- **En PowerShell** se escribe `npm.cmd` y `npx.cmd`.

### Bloques nuevos de `src/styles/app.css`

Las variables van en `:root`, junto a los colores (T024). Lo demás va al final del fichero, después de los bloques de la 008, en este orden:

| # | Bloque | Tareas | Por qué en ese sitio |
|---|---|---|---|
| 1 | `/* 009 · Sello de Inicio … */` y `/* 009 · Logotipo … */` | T016, T020 | Da igual el orden entre ellos |
| 2 | `/* 009 · Sombras sin foco */` | T028 | Antes del 3: así `.profile .avatar`, con la misma especificidad, gana a la regla general del avatar |
| 3 | `/* 009 · Foco y ratón … */` | T025, T027, T028, T030 | Dentro: reposo → foco → foco con el ratón → ratón (`:hover`) (contracts/acabado.md §3) |
| 4 | `/* 009 · Crecimiento con el foco … */` | T030 | Después del 3 |
| 5 | `/* 009 · Movimiento … */` | T032, T034 | |
| 6 | `/* 009 · Tipografía … */` | T039, T041 | Antes del 7 |
| 7 | `/* 009 · En el reproductor no se añade movimiento … */` | T036 | Detrás de todo lo que tenga transiciones o animaciones |
| 8 | `/* 009 · Solo en la TV (FR-014, FR-032) … */` | T038, T043 | Siempre el último, y solo si S-1 lo pide |

---

## Fase 1: Preparación

**Objetivo**: partir de una base conocida y guardar la referencia de la 1.4.0 antes de cambiar nada.

- [X] T001 Crear la rama `feat/009-cambios-visuales` desde `master` (`git switch -c feat/009-cambios-visuales`). Hacer en ella el primer commit con `specs/009-cambios-visuales/` tal como está.
- [X] T002 Ejecutar `npm.cmd test`, `npm.cmd run typecheck` y `npm.cmd run build` sin cambios en el código. Apuntar en esta tarea, en `specs/009-cambios-visuales/tasks.md`, cuántos ficheros y pruebas pasan (línea base).
  - **Línea base (2026-12-22)**: 46 ficheros de pruebas y 656 pruebas en verde; `typecheck` y `build` sin errores.
- [X] T003 [P] 🚦 Capturas de referencia de la 1.4.0 en Windows ([quickstart.md §2](./quickstart.md)), **antes de cualquier cambio de código** (de T005 en adelante):
  - **Cómo**: con `npm.cmd run mock`, `npm.cmd run service:dev`, `npm.cmd run dev:windows` y una cuenta de pruebas.
  - **Qué**:
    - las 10 pantallas de SC-005;
    - Inicio con la búsqueda abierta y «Una película con un título muy largo»;
    - entrar en la cuenta con el aviso de contraseña incorrecta.
  - **Tamaño**: el mismo tamaño de ventana en todas, apuntado aquí, para compararlas en T046 con las de la versión nueva.
  - **Dónde**: fuera del repositorio (por ejemplo, `Imágenes\MyTv-009\antes`). Apuntar la fecha en el registro de validaciones de [quickstart.md](./quickstart.md) (§2).
  - **OMITIDA (2026-12-22, decisión del usuario)**: no se hicieron las capturas de la 1.4.0. El usuario validó el resultado a ojo.
- [X] T004 [P] 👤 🚦 Medida de la 1.4.0 en la TV ([quickstart.md §2](./quickstart.md)), **antes del primer paquete de prueba** (T013), que la sustituye:
  - en Inicio > Películas, en la fila de una categoría con al menos 50 carátulas, desde la primera, mantener pulsada → durante 5 s con el cronómetro del móvil y apuntar hasta qué carátula llega el foco. Es la fila, no la pantalla de la categoría, que es una rejilla. Las filas de Todo no valen: tienen como mucho 30;
  - hacerlo 3 veces y quedarse con la media;
  - apuntarla en [research.md](./research.md), en «Resultado de S-1», como referencia, y en el registro de quickstart.
  - **OMITIDA (2026-12-22, decisión del usuario)**: no se midió la 1.4.0 en la TV. S-1 se decidió a ojo («ya se ve fluido»).

**Punto de control**: hay referencia para comparar. Puede empezar el código.

---

## Fase 2: Base de la marca (bloquea US1, US2 y US3)

**Objetivo**: los tres PNG generados desde los ficheros del usuario, su prueba y el componente `Logo`.

**⚠️ Ni US1, ni US2, ni US3 empiezan hasta terminar esta fase.**

- [X] T005 Crear `tools/make-logos.cjs` (CommonJS) según [contracts/marca.md §1](./contracts/marca.md) y research D-01, D-02 y D-04.
  - **Cabecera**: un comentario que diga qué hace y cómo se ejecuta: `npx.cmd electron tools/make-logos.cjs`, y con `--glyph` para la variante B. Que diga también que no forma parte de `npm run build`, como `tools/make-ico.mjs`. No se añade a `package.json`.
  - **Entradas**: `assets/logo/mytv-icon.svg` y `assets/logo/mytv-logo-dark.png`, con las rutas desde `path.join(__dirname, '..')`.
    - Las lee el proceso principal con `fs` y se las pasa a la página como `data:` URL: `data:image/svg+xml;base64,…` y `data:image/png;base64,…`.
    - Si falta alguna, lo dice en español con la ruta y termina con `app.exit(1)`.
  - **Cómo**:
    1. Tras `app.whenReady()`, una `BrowserWindow` con `show: false` y `loadURL('about:blank')`.
    2. El dibujo se hace con `webContents.executeJavaScript(…)`, que devuelve las `data:` URL de `canvas.toDataURL('image/png')`. Cada imagen se carga con `new Image()` y se espera a `img.decode()` antes de dibujarla.
    3. Cada resultado se escribe con `fs.writeFileSync(ruta, Buffer.from(base64, 'base64'))`.
    4. Al terminar, `app.quit()`. Si algo falla, el error por consola y `app.exit(1)`.
  - **Iconos de la TV (§1.1)**:
    - N = 80 → `webos/icon.png`, y N = 130 → `webos/largeIcon.png`. Para cada uno, un `canvas` de N×N y `drawImage(svg, 0, 0, N, N)`.
    - **Con `--glyph`** (`process.argv.indexOf('--glyph') >= 0`): antes de convertir el SVG a `data:` URL se quita el **primer** `<rect …>`, con su `</rect>` si lo tiene. Es el cuadrado de fondo con el degradado: `<rect width="200" height="200" rx="46" fill="url(#g)">`.
  - **Logotipo sin fondo (§1.2)**: sobre `getImageData` de la imagen entera, en este orden:
    1. **Color de fondo** `b`: el del píxel `(40, h/2)`.
    2. **Fondo exterior**: relleno por inundación desde ese píxel, con 4 vecinos y una pila (sin recursión). Se marcan los píxeles con alfa > 0 cuya mayor diferencia con `b` en R, G o B sea ≤ 24. Los marcados pasan a alfa 0.
    3. **Bordes**: se «desmezcla» cada píxel **no marcado y con alfa 255** que tenga marcado alguno de sus 4 vecinos.
       - `α` es el máximo, en R, G y B, de `(c − b)/(255 − b)` si `c > b`, y de `(b − c)/b` si `c < b`. Si `c = b`, cuenta 0.
       - Si `α` es 0, el píxel pasa a alfa 0.
       - Si no, cada canal pasa a `(c − (1 − α)·b)/α`, redondeado y limitado a 0–255, y el alfa a `round(α × 255)`.
    4. **Esquinas**: los píxeles que ya tenían alfa 0 (las esquinas del rectángulo) no se tocan en los pasos 2 y 3.
    5. **Recorte**: al rectángulo mínimo con alfa > 0, más 4 px por cada lado y sin salirse de la imagen. Se hace en un `canvas` nuevo de esa medida, con `putImageData`.

    Salida: `assets/logo/mytv-logo-dark-transparent.png`.
  - **Mensajes**, en español:
    - cada fichero escrito, con sus medidas («Escrito webos/icon.png (80×80)»);
    - para el logotipo, además, el ancho que corresponde a 112 y a 44 px de alto: `round(alto × ancho de la imagen ÷ alto de la imagen)`. Lo usan T016 y T020.
  - **Los originales** de `assets/logo/` no se tocan.
- [X] T006 Ejecutar `npx.cmd electron tools/make-logos.cjs`, en la variante A (depende de T005), y comprobar:
  - **Consola**: escribe `webos/icon.png` (80×80), `webos/largeIcon.png` (130×130) y `assets/logo/mytv-logo-dark-transparent.png`. El logotipo mide unos 700×225, **con al menos 224 px de alto** (D-04, A-03). Si sale menos, se revisa el recorte de T005: la imagen no se agranda.
  - **Mirar los tres PNG**:
    - los iconos son el de Windows (cuadrado azul oscuro, televisor azul claro y botón amarillo), con las esquinas transparentes;
    - el logotipo, sobre un fondo oscuro como `#0f1118`: sin el rectángulo azul de fondo, con la pantalla y el pie del televisor en su azul, y sin halo azul alrededor de las letras ni del icono.
  - **`git status`**:
    - cambian `webos/icon.png` y `webos/largeIcon.png`;
    - aparecen `tools/make-logos.cjs` y `assets/logo/mytv-logo-dark-transparent.png`;
    - no cambia ningún otro fichero de `assets/logo/`.
  - **Apuntar aquí**: las medidas del logotipo y sus anchos **W112** y **W44** ([data-model.md §3.5](./data-model.md)).
  - **Resultado (variante A)**: logotipo de **708×232** (≥ 224). **W112 = 342 px** y **W44 = 134 px**. Los iconos son el de Windows con las esquinas transparentes; el logotipo, mirado sobre `#0f1118`, sin recuadro ni halo.
  - **Desviación**: el original trae 8 píxeles de alfa 3 en las esquinas del recuadro viejo (suavizado). Sin quitarlos, el recorte daba 1146×418 con mucho aire. `tools/make-logos.cjs` pone a 0 todo alfa entre 1 y 254 antes de rellenar el fondo.
- [X] T007 [P] Crear `tests/unit/brand-assets.test.ts` con A-01, A-02 y A-03 de [contracts/marca.md §6](./contracts/marca.md). Las pruebas pasan cuando está T006.
  - Lee los ficheros del repositorio sin compilar, con las rutas desde la raíz: `fileURLToPath(new URL('../../', import.meta.url))`.
  - Una función `pngInfo(buffer)`:
    - comprueba la firma PNG: los bytes 0 a 7 son `89 50 4E 47 0D 0A 1A 0A`;
    - devuelve `width` (`readUInt32BE(16)`), `height` (`readUInt32BE(20)`) y `colorType` (byte 25).
  - Las pruebas:
    - **A-01**: `webos/icon.png` mide 80×80 y su tipo de color es 6 (con canal alfa);
    - **A-02**: `webos/largeIcon.png` mide 130×130, con tipo 6;
    - **A-03**: `assets/logo/mytv-logo-dark-transparent.png` existe, es de tipo 6 y mide al menos 224 px de alto.
  - El nombre de cada prueba empieza por su id («A-01: …»), como en `tests/unit/fingerprint.test.ts`.
  - A-04 y A-05 se añaden en T011 y T021.
- [X] T008 [P] Crear `src/app/components/Logo.tsx` tal como dice [contracts/marca.md §3](./contracts/marca.md) (research D-05). Depende de T006, porque importa el PNG generado.
  - **La imagen**: `import logo from '../../../assets/logo/mytv-logo-dark-transparent.png';`. El tipo ya lo da `declare module '*.png'` en `src/globals.d.ts`, y esbuild la mete en `app.js` como `data:` URL.
  - **Comentario**: «Logotipo de MyTv (icono + «MyTv») sin recuadro. Con `seal`, el sello pequeño de Inicio (spec 009).»
  - **El componente**: `export function Logo({ seal }: { seal?: boolean })`.
    - Sin `seal`: `<h1 class="logo"><img class="logo-img" src={logo} alt="MyTv" /></h1>`.
    - Con `seal`: `<img class="topbar-seal" src={logo} alt="" aria-hidden="true" />`.
  - Sin `t()`, sin manejadores (`onClick`, `onMouseEnter`) y sin `useZone` (FR-006).
- [X] T009 Ejecutar `npm.cmd test`, `npm.cmd run typecheck` y `npm.cmd run build`: todo en verde, con A-01 a A-03. `Logo` todavía no se usa en ninguna pantalla.

**Punto de control**: los ficheros de marca y `Logo` listos. US1, US2 y US3 pueden empezar.

---

## Fase 3: Historia 1 – El icono de MyTv en la TV (P1) 🎯 MVP

**Objetivo**: en la barra de inicio y en la lista de aplicaciones de la TV sale el icono de MyTv, el mismo que en Windows, en lugar del triángulo blanco.

**Prueba independiente**: instalar un paquete de prueba en la TV, abrir la barra de inicio y la lista de aplicaciones, y comparar el icono con el del escritorio de Windows.

- [X] T010 [P] [US1] En `webos/appinfo.json`, añadir `"iconColor": "#0A1F45"` justo después de `"largeIcon": "largeIcon.png"` ([data-model.md §2](./data-model.md), research D-02).
  - No cambia nada más.
  - `version` sigue en `"1.0.0"`: es la versión del paquete, no la de MyTv.
- [X] T011 [P] [US1] Añadir A-04 a `tests/unit/brand-assets.test.ts` ([contracts/marca.md §6](./contracts/marca.md)): `webos/appinfo.json` tiene `iconColor` que cumple `/^#[0-9A-Fa-f]{6}$/`, `icon` es `'icon.png'` y `largeIcon` es `'largeIcon.png'`.
- [X] T012 [US1] Ejecutar `npm.cmd test`, `npm.cmd run typecheck` y `npm.cmd run build`.
  - `dist-webos/` tiene los iconos nuevos y `appinfo.json` con `iconColor`. `tools/build.mjs` ya los copia: no se toca.
  - `fingerprint.test.ts` y `publish.test.ts` siguen en verde, sin cambios (D-03).
- [X] T013 [US1] 👤 🚦 **PUERTA, spike S-2** (research D-02, [quickstart.md §3](./quickstart.md)). Depende de T004 (la 1.4.0 ya medida) y de T012.
  1. `npm.cmd run package:webos` y `npm.cmd run install:webos`.
  2. Hacer los puntos 3.1 a 3.5 con el mando: el icono en la barra de inicio, el icono grande y la lista de aplicaciones, el recuadro de alrededor y, si sigue el triángulo, apagar y encender la TV.
  3. **Si en 3.4 se nota un cuadrado dentro del recuadro**:
     - ejecutar `npx.cmd electron tools/make-logos.cjs --glyph`;
     - volver a empaquetar e instalar, y repetir 3.1 a 3.4;
     - si se queda la variante B, A-01 y A-02 siguen valiendo, porque las medidas son las mismas.
  4. **Apuntar** en [research.md](./research.md), en «Resultado de S-2»:
     - la variante elegida;
     - si hizo falta apagar y encender la TV (3.5);
     - dónde están las fotos, si se hacen. Van fuera del repositorio.

     Apuntarlo también en el registro de quickstart.
  5. **Si ninguna de las dos variantes se ve bien, parar y avisar al usuario con fotos** (plan, «Pendiente de un spike»).
  - **Resultado (2026-12-22)**: variante A, sin tocar nada. Hizo falta **apagar la TV, desenchufarla y volver a encenderla** para que saliera el icono nuevo (3.5). Después sale el nuevo, sin quejas por el recuadro.
- [X] T014 [US1] En `docs/ideas/guia-lg-en-ingles.md` (depende de T013), añadir a la lista «Al traducirla, añadir…» lo que tendrán que contar las dos guías de la TV sobre el icono ([contracts/marca.md §7](./contracts/marca.md), research D-15):
  - en «Cuando hay que instalarla desde el ordenador»: que el icono de MyTv en la TV solo cambia al instalar a mano, y que las versiones que lo cambian son de las que la TV avisa;
  - en «Paso 5 – Instalar MyTv»: que, al terminar, en la barra de inicio de la TV sale el icono de MyTv, el televisor azul con el botón amarillo, el mismo que en el ordenador;
  - **solo si T013 lo ha mostrado**: que si sigue saliendo el icono antiguo, hay que apagar la TV y volver a encenderla.

  `docs/instalacion-lg-webos.md` no se toca: una frase nueva quedaría solo en español (FR-004, principio II).
  - **Hecho (2026-12-22)**: las dos primeras notas. **Pendiente de T013**: la tercera (apagar y encender la TV), solo si el spike la hace necesaria.
  - **Hecho también la tercera nota (2026-12-22)**: S-2 mostró que hace falta apagar y encender la TV, y así se apunta.

**Punto de control**: US1 se ve en la TV con un paquete de prueba. No se publica sola: cambiar el icono obliga a instalar a mano, y la spec pide una sola versión con todo (Clarifications).

---

## Fase 4: Historia 2 – El sello de MyTv en Inicio (P2)

**Objetivo**: el logotipo pequeño, arriba a la derecha al final del menú superior, en las cinco pestañas de Inicio. No se pulsa, no recibe el foco y no se resalta.

**Prueba independiente**:

1. Entrar en Inicio y pasar por las cinco pestañas.
2. Abrir la búsqueda y escribir un texto largo.
3. El sello está siempre entero en la esquina, sin tapar nada, y el foco nunca se para en él.

- [X] T015 [P] [US2] En `src/app/screens/Home.tsx` (research D-06):
  - importar `import { Logo } from '../components/Logo';`;
  - poner `<Logo seal />` como **último hijo** de `<div class={'topbar' + …}>`, detrás del bloque `{searchOpen ? (<div class="topbar-search">…</div>) : null}`.

  No cambia nada más. El sello no entra en `buttons`, ni en `TABS_ZONE`, ni en las columnas, así que el foco nunca llega a él (FR-006, US2-3).
- [X] T016 [P] [US2] En `src/styles/app.css`, el menú superior con el sello ([contracts/marca.md §4](./contracts/marca.md), research D-06), con el ancho W44 de T006:
  - **Campo de búsqueda**: en la regla de hoy `.topbar-search { order: 1; width: 560px; flex: none; margin: 6px 20px 6px 0; }`, cambiar `width: 560px; flex: none;` por `flex: 0 1 560px; min-width: 0;`.
    - El `width: auto` del contrato es el valor por defecto.
    - El campo mide, como mucho, lo de hoy, y encoge lo justo para que todo quepa en una línea (FR-007).
  - **Bloque nuevo**: `/* 009 · Sello de Inicio: al final del menú superior, solo una marca (FR-005, FR-006). */`, con:
    - `.topbar .tabs { flex: none; }`;
    - `.topbar-seal { order: 3; flex: none; width: W44px; height: 44px; margin-left: auto; pointer-events: none; }`;
    - los comentarios de cada línea que trae el contrato.
  - El sello no lleva sombra.
- [X] T017 [US2] Ejecutar `npm.cmd test`, `npm.cmd run typecheck` y `npm.cmd run build`. Validar en Windows con los datos de prueba:
  - [quickstart.md §4](./quickstart.md), puntos 4.1 a 4.8, con teclado y con ratón;
  - en inglés (§10), puntos 4.1 a 4.5;
  - el 4.5 comparado con la captura de T003;
  - en el 4.5, apuntar aquí el ancho del campo de búsqueda abierto, en español y en inglés, con las herramientas de desarrollo. Research D-06 calcula unos 430 y 520 px.

  Si los datos de prueba no permiten el 4.6 (aviso de caducidad), se apunta y se hace en T018. Corregir lo que falle antes de seguir.
  - **Hecho por mí**: `npm.cmd test`, `typecheck` y `build` en verde. **Pendiente de una persona**: mirar 4.1–4.8 en la app de Windows y apuntar los anchos del campo de búsqueda.
  - **Validado en Windows (2026-12-22, el usuario)**: «todo se ve bien», con la app de pruebas (datos de prueba, con teclado y ratón). Sin anchos del campo de búsqueda ni capturas.
- [X] T018 [US2] 👤 En la TV con el mando, con un paquete de prueba (vale el mismo para T023): [quickstart.md §4](./quickstart.md), puntos 4.1 a 4.8, y en inglés, 4.1 a 4.5.
  - Sobre todo el 4.5: con las letras de la TV, el menú superior sigue en una sola línea con la búsqueda abierta (riesgo del plan).
  - Si en la TV el campo de búsqueda queda por debajo de unos 400 px (claramente más estrecho que en Windows, T017), se apunta y se decide con el usuario antes de seguir.
  - Apuntarlo en el registro de quickstart.
  - **Resultado (2026-12-22, el usuario en la TV)**: el sello se ve bien. No se apuntó el ancho del campo de búsqueda.

**Punto de control**: US2 funciona sola.

---

## Fase 5: Historia 3 – El logotipo en las pantallas de acceso y carga (P3)

**Objetivo**: el logotipo, sin recuadro, en lugar de la palabra «MyTv» en las 7 pantallas de acceso y carga. Todo lo demás sigue cabiendo.

**Prueba independiente**: recorrer las 7 pantallas. En todas sale el logotipo y se ve todo entero, también con el aviso de contraseña incorrecta.

- [X] T019 [P] [US3] En las 7 pantallas de acceso y carga, sustituir `<h1 class="logo">MyTv</h1>` por `<Logo />` e importar `{ Logo }` de `'../components/Logo'` (FR-009, research D-05):
  - `src/app/screens/MainLogin.tsx`, `src/app/screens/MainSignup.tsx` y `src/app/screens/MainForgot.tsx`;
  - `src/app/screens/PasswordChange.tsx` y `src/app/screens/PasswordConfirm.tsx`;
  - `src/app/screens/IptvLogin.tsx` y `src/app/screens/Loading.tsx`.

  No cambia nada más en ellas. La pantalla de actualización no lleva logotipo (Assumptions).
- [X] T020 [P] [US3] En `src/styles/app.css` ([contracts/marca.md §4](./contracts/marca.md)), con el ancho W112 de T006:
  - la regla de hoy `.logo { font-size: 96px; letter-spacing: 4px; color: var(--accent); margin-bottom: 40px; }` pasa a `.logo { margin-bottom: 40px; }`. `.screen-login .logo { margin-bottom: 24px; }` no cambia;
  - un bloque `/* 009 · Logotipo en las pantallas de acceso y carga: sustituye a la palabra «MyTv» (FR-009). */` con `.logo { line-height: 0; }` y `.logo-img { display: block; width: W112px; height: 112px; }`;
  - el logotipo no lleva sombra (FR-010) y sigue centrado, como hoy.

  T016 toca el mismo fichero: no se hacen a la vez.
- [X] T021 [US3] Añadir A-05 a `tests/unit/brand-assets.test.ts` (depende de T019; [contracts/marca.md §6](./contracts/marca.md)):
  - ningún fichero de `src/app/screens/` contiene ya `<h1 class="logo">MyTv</h1>`;
  - cada una de las 7 pantallas de T019 contiene `<Logo />`.
- [X] T022 [US3] Ejecutar `npm.cmd test`, `npm.cmd run typecheck` y `npm.cmd run build`. Validar en Windows:
  - [quickstart.md §5](./quickstart.md), puntos 5.1 a 5.4;
  - en inglés (§10), puntos 5.1 y 5.2;
  - el 5.2 comparado con la captura de T003;
  - el 5.3 mirando el logotipo de cerca, a pantalla completa.

  Corregir lo que falle antes de seguir.
  - **Hecho por mí**: `npm.cmd test`, `typecheck` y `build` en verde (A-05 incluida). **Pendiente de una persona**: mirar 5.1–5.4 en la app de Windows.
  - **Validado en Windows (2026-12-22, el usuario)**: «todo se ve bien», con la app de pruebas (datos de prueba, con teclado y ratón). Sin anchos del campo de búsqueda ni capturas.
- [X] T023 [US3] 👤 En la TV con el mando, con el mismo paquete que T018: [quickstart.md §5](./quickstart.md), puntos 5.1 a 5.3.
  - **Resultado (2026-12-22, el usuario en la TV)**: el logotipo se ve bien.

**Punto de control**: la marca está completa: icono, sello y logotipo.

---

## Fase 6: Base del acabado (bloquea US4, US5 y US6)

**Objetivo**: las variables de sombra y el marco del foco dibujado con `box-shadow`, que sigue las esquinas en la TV y en Windows. Sin profundidad, crecimiento ni transiciones todavía.

**⚠️ Ni US4, ni US5, ni US6 empiezan hasta terminar esta fase.**

- [X] T024 En el `:root` de `src/styles/app.css`, después de `--danger`, añadir las seis variables de [contracts/acabado.md §2](./contracts/acabado.md), con el comentario `/* 009 · Sombras (solo negro, FR-013) y anillo del foco (research D-07, D-08) */`:

  ```css
  --shadow-1: 0 2px 6px rgba(0, 0, 0, .35);
  --shadow-2: 0 6px 16px rgba(0, 0, 0, .45);
  --shadow-3: 0 14px 32px rgba(0, 0, 0, .6);
  --shadow-4: 0 20px 60px rgba(0, 0, 0, .7);
  --ring: 0 0 0 6px var(--focus);
  --ring-off: 0 0 0 0 rgba(255, 213, 74, 0);
  ```

  Ningún color cambia.
- [X] T025 En `src/styles/app.css` (depende de T024), el anillo del foco con `box-shadow` (research D-07 y D-11, [contracts/acabado.md §3](./contracts/acabado.md)). De momento, **solo el anillo**: las profundidades las pone US4 (T027).
  - **Se quitan**:
    - `.is-focused { outline: 6px solid var(--focus); outline-offset: 2px; }`;
    - del bloque de la 008:
      - `html.is-mouse .is-focused { outline: none; }`;
      - la regla de `outline` de `html.is-mouse .btn:hover, … .row-arrow:hover`.
  - **Se quedan**:
    - `.btn.is-focused { background: #3a4260; }`;
    - `html.is-mouse .btn.is-focused:not(.is-active) { background: var(--surface-3); }`;
    - `html.is-mouse .btn:hover:not(.is-active):not(.is-disabled) { background: #3a4260; }`;
    - el fondo de los perfiles, como dice research D-11 ([contracts/acabado.md §3](./contracts/acabado.md), «Lo que se queda»): `.profile.is-focused { background: var(--surface-2); }`, `html.is-mouse .profile.is-focused { background: transparent; }` y `html.is-mouse .profile:hover { background: var(--surface-2); }`;
    - el `outline: none` del campo de texto.
  - **Bloque nuevo** (n.º 3 de la tabla de bloques): `/* 009 · Foco y ratón: el marco es un anillo de box-shadow, que sigue las esquinas también en Chromium 53 (FR-019, FR-020, FR-023). */`. Las reglas van en este orden ([contracts/acabado.md §3](./contracts/acabado.md), «Orden en el CSS»):
    1. **Reposo**, con `box-shadow: var(--ring-off)`: `.card-image`, `.card-more`, `.profile .avatar`, `.btn`, `.side-entry`, `.episode`, `.guide-program`, `.errorlog-entry`, `.track`, `.field-box` y `.row-arrow`.
    2. **Foco**, con `box-shadow: var(--ring)`: `.card.is-focused .card-image`, `.card-more.is-focused`, `.profile.is-focused .avatar`, `.btn.is-focused`, `.side-entry.is-focused`, `.episode.is-focused`, `.guide-program.is-focused`, `.errorlog-entry.is-focused`, `.track.is-focused` y `.field-box.is-focused`.
    3. **Foco con el ratón**, con `var(--ring-off)`: los selectores del punto 2 con `html.is-mouse` delante, salvo `.track.is-focused`.
    4. **Ratón**, con `var(--ring)`:
       - con `html.is-mouse` delante: `.card:hover .card-image`, `.card-more:hover`, `.profile:hover .avatar`, `.btn:hover`, `.side-entry:hover`, `.episode:hover`, `.guide-program:hover`, `.errorlog-entry:hover`, `.field-box:hover` y `.row-arrow:hover`. `.track` no, porque está en el reproductor, donde `<html>` nunca lleva `is-mouse` (`src/app/nav/pointer.ts`);
       - y aparte, `html.is-mouse .row-title:hover { box-shadow: var(--ring); border-radius: 8px; }`.
  - **Esquinas**: no cambia ningún `border-radius`, salvo el del título de fila al pasar el ratón (FR-020).
  - **Comprobación**: con `grep -rn "is-focused" src/app`, ver que todo elemento que recibe `is-focused` está en las listas. Si aparece otro, darle el anillo igual y apuntarlo aquí (FR-019: el foco siempre se ve).
  - **Comprobación de `is-focused`**: todo elemento que lo recibe está en las listas (`.btn` también en `BackButton`, `Buttons`, `Dialog` y `TracksMenu`; `.card` y `.card.card-more`; `.profile`; `.side-entry`; `.field-box`; `.track`; `.episode`; `.guide-program`; `.errorlog-entry`). No ha aparecido ninguno más.
- [X] T026 Ejecutar `npm.cmd test`, `npm.cmd run typecheck` y `npm.cmd run build`. En Windows:
  - **Con el teclado**, recorrer todas las pantallas: Inicio y sus pestañas, el menú lateral, la ficha de una película y la de una serie, la guía de un canal, Ajustes, el registro de errores, «¿Quién está viendo?», un aviso, la búsqueda, y el reproductor con su menú de audio y subtítulos.
    - El foco se ve siempre, amarillo y siguiendo las esquinas ([quickstart.md §7](./quickstart.md), 7.5, sin crecer todavía).
    - Ningún marco queda cortado ni tapado por el elemento de al lado (riesgo del plan).
  - **Con el ratón**: 7.12 (sin crecer) y 7.13.

  Corregir lo que falle antes de seguir.
  - **Hecho por mí**: `npm.cmd test`, `typecheck` y `build` en verde, y una captura de un banco de pruebas con el CSS nuevo (anillo redondeado en carátula y botones). **Pendiente de una persona**: recorrer las pantallas con teclado y ratón.
  - **Validado en Windows (2026-12-22, el usuario)**: «todo se ve bien», con la app de pruebas (datos de prueba, con teclado y ratón). Sin anchos del campo de búsqueda ni capturas.

**Punto de control**: el foco sigue las esquinas en toda la app. El acabado puede empezar.

---

## Fase 7: Historia 4 – Sombras y profundidad (P4)

**Objetivo**: sombras suaves en carátulas, paneles, listas y botones, y más marcadas en el menú lateral abierto, los avisos y los recuadros del reproductor. Los elementos, los sitios y los colores no cambian.

**Prueba independiente**: comparar con las capturas de la 1.4.0 (T003). Lo único que cambia son las sombras.

- [X] T027 [US4] En el bloque de T025 de `src/styles/app.css`, añadir la profundidad como segunda sombra de cada lista, según la tabla de [contracts/acabado.md §3](./contracts/acabado.md). Regla de las listas (§2): siempre dos sombras, primero el anillo.

  | Elemento | Reposo y «foco con el ratón» | Foco y ratón |
  |---|---|---|
  | `.card-image`, `.card-more` y `.profile .avatar` | `var(--ring-off), var(--shadow-2)` | `var(--ring), var(--shadow-2)`. En US5 (T030) pasa a `--shadow-3` |
  | `.btn` | `var(--ring-off), var(--shadow-1)` | `var(--ring), var(--shadow-1)` |
  | `.episode`, `.guide-program` y `.errorlog-entry` | `var(--ring-off), var(--shadow-1)` | `var(--ring), var(--shadow-1)` |
  | `.row-arrow` | `var(--ring-off), var(--shadow-2)` | `var(--ring), var(--shadow-2)` |
  | `.side-entry`, `.track`, `.field-box` y `.row-title` | Sin cambios: solo el anillo | Sin cambios |

  - Los selectores de cada punto de T025 se separan en grupos según su profundidad.
  - La pestaña activa sigue en `--accent` (FR-018).
- [X] T028 [US4] Las sombras sin foco, en `src/styles/app.css` ([contracts/acabado.md §3](./contracts/acabado.md), «Sombras sin foco»; FR-015 a FR-017):
  - **Bloque `/* 009 · Sombras sin foco */`** (n.º 2 de la tabla de bloques), **justo antes** del bloque de T025:
    - `box-shadow: var(--shadow-2)` en `.avatar:not(.avatar-small)`, `.detail-cover` y `.channel-panel`;
    - `box-shadow: var(--shadow-4)` en `.overlay-box`, `.tracks-menu` y `.dialog`.
  - **Al final del bloque de T025**, detrás de las reglas de `.btn`, que tienen la misma especificidad:
    - `.player-skip .btn { box-shadow: var(--ring-off), var(--shadow-2); }`;
    - `.player-skip .btn.is-focused { box-shadow: var(--ring), var(--shadow-2); }`;
    - sin reglas de ratón: en el reproductor `<html>` nunca lleva `is-mouse` (`src/app/nav/pointer.ts`), así que las de `html.is-mouse .btn` no les llegan.
  - **Menú lateral abierto**: en la regla de hoy `.side-menu.is-open`, cambiar `box-shadow: 10px 0 30px rgba(0, 0, 0, .6)` por `box-shadow: 20px 0 60px rgba(0, 0, 0, .7)`. Va hacia la derecha porque el menú está pegado al borde izquierdo.
  - **Canales**: la sombra va en `.card-image`, no en el logo del canal (caso límite).
- [X] T029 [US4] Ejecutar `npm.cmd test`, `npm.cmd run typecheck` y `npm.cmd run build`. Validar en Windows [quickstart.md §6](./quickstart.md), puntos 6.1 a 6.9, comparando con las capturas de T003: los mismos elementos, en los mismos sitios y con los mismos colores; solo cambian las sombras. Corregir lo que falle antes de seguir.
  - **Hecho por mí**: `npm.cmd test`, `typecheck` y `build` en verde. **Pendiente de una persona**: comparar con las capturas de T003.
  - **Validado en Windows (2026-12-22, el usuario)**: «todo se ve bien», con la app de pruebas (datos de prueba, con teclado y ratón). Sin anchos del campo de búsqueda ni capturas.

**Punto de control**: US4 se ve en Windows. En la TV se comprueba con S-1 (T038).

---

## Fase 8: Historia 5 – Un foco más pulido, con movimiento suave (P5)

**Objetivo**:

- La carátula o el perfil con el foco crece un poco y se eleva.
- Los cambios de foco, el menú lateral y los avisos se mueven con transiciones cortas que nunca hacen esperar a una tecla.
- En Windows, el ratón resalta igual.
- El reproductor no gana movimiento.

**Prueba independiente**: recorrer con el mando una fila, una rejilla, el menú lateral, los botones y una lista de capítulos, y después lo mismo en Windows con el ratón.

- [X] T030 [US5] Crecimiento con el foco en `src/styles/app.css` ([contracts/acabado.md §4](./contracts/acabado.md), research D-09 y D-11):
  - **Más sombra con el foco**: en el bloque de T025, las listas de foco y de ratón de `.card-image`, `.card-more` y `.profile .avatar` pasan a `var(--ring), var(--shadow-3)`. Así se elevan (FR-021). Las de reposo y «foco con el ratón» siguen con `--shadow-2`.
  - **Bloque nuevo** (n.º 4): `/* 009 · Crecimiento con el foco: solo carátulas y perfiles (FR-021, FR-022, research D-09). */`, detrás del de T025:

    ```css
    .card { transform-origin: 50% 0; }
    .card.is-focused { transform: scale(1.05); z-index: 2; }
    .card-title { line-height: 32px; }
    .card-meta { line-height: 26px; }
    .profile-picture { transform-origin: 50% 50%; }
    .profile.is-focused .profile-picture { transform: scale(1.08); }
    html.is-mouse .card.is-focused { transform: none; z-index: auto; }
    html.is-mouse .profile.is-focused .profile-picture { transform: none; }
    html.is-mouse .card:hover { transform: scale(1.05); z-index: 2; }
    html.is-mouse .profile:hover .profile-picture { transform: scale(1.08); }
    ```

  - Las flechas ‹ › (`z-index: 5`) siguen por encima de la carátula que crece.
  - Ningún tamaño de letra cambia.
  - No crece nada más: ni los botones, ni las pestañas, ni el menú lateral, ni los capítulos, las pistas, los campos o el recuadro del perfil.
- [X] T031 [P] [US5] En `src/app/components/Grid.tsx`, `FOCUS_ROOM` ([contracts/acabado.md §4](./contracts/acabado.md)):
  - después de `const SIDE_PAD = 24;`: `/** Sitio bajo la fila enfocada para que la carátula que crece no se corte (spec 009, D-09). */ const FOCUS_ROOM = 28;`;
  - al seguir al foco hacia abajo: `else if (top + GRID_ROW_H + FOCUS_ROOM > offY.current + VIEW_H) offY.current = top + GRID_ROW_H + FOCUS_ROOM - VIEW_H;`;
  - en `onWheel`, `rowCount * GRID_ROW_H + 20` pasa a `rowCount * GRID_ROW_H + FOCUS_ROOM`;
  - hacia arriba no cambia nada. `Row.tsx` no se toca.
- [X] T032 [US5] Transiciones en `src/styles/app.css` (depende de T030; [contracts/acabado.md §5.1](./contracts/acabado.md), research D-10):
  - **Bloque nuevo** (n.º 5): `/* 009 · Movimiento: transiciones cortas que solo cambian cómo se pinta (FR-024, FR-025). */`, detrás del de T030:
    - `.card, .profile-picture { transition: transform 150ms ease-out; }`;
    - `.card-image, .avatar { transition: box-shadow 150ms ease-out; }`;
    - `.card-more { transition: transform 150ms ease-out, box-shadow 150ms ease-out; }`. «Ver todo» también es `.card`, y con dos reglas `transition` una taparía a la otra;
    - `.btn, .side-entry, .episode, .guide-program, .errorlog-entry, .track, .field-box, .row-title, .row-arrow { transition: box-shadow 120ms ease-out, background-color 120ms ease-out; }`.
  - **En la regla de hoy de `.side-menu`**: `transition: width 150ms;` pasa a `transition: width 150ms ease-out, background-color 150ms ease-out, box-shadow 150ms ease-out;`.
  - **En la de `.side-label`**: `transition: opacity 150ms;` pasa a `transition: opacity 150ms ease-out;`.
  - Sin transiciones en `left` ni en `top`, ni al cambiar de pantalla (FR-026).
- [X] T033 [P] [US5] En `src/app/components/Dialog.tsx`, la copia del aviso que se desvanece al cerrarse ([contracts/acabado.md §5.2](./contracts/acabado.md), research D-10, [data-model.md §4](./data-model.md)):
  - **Estado**: `let closing: Active[] = [];`, junto a `active`.
  - **`closeDialog(id)`**:
    - si el aviso es el último de `active` (el que se ve), se añade a `closing` antes de quitarlo de `active`. Si no se veía, no deja copia;
    - después, `emit()`, como hoy;
    - pasados 120 ms (`window.setTimeout`), se quita de `closing` y `emit()` otra vez;
    - un comentario: la espera solo borra una copia que ya no responde, y las teclas vuelven a la pantalla en el acto (FR-025).
  - **`DialogGhost({ dialog })`**:
    - el mismo marcado que `DialogView`, con los mismos textos: `div.dialog-backdrop.is-closing > div.dialog > p.dialog-message + div.dialog-buttons > button.btn…`, y `div.dialog-buttons` con `dialog-buttons-column` si el aviso es en columna;
    - sin `useZone`, `pushLayer`, `pushKeyHandler`, `ref` ni manejadores de ratón;
    - ningún botón con `is-focused`.
  - **`DialogHost`**: dentro de un fragmento, primero las copias de `closing` (`key={'closing-' + d.id}`) y después el aviso de arriba de `active`, como hoy (`key={top.id}`).
  - **No cambian**: `showDialog`, `confirm`, `hasOpenDialog` (que solo mira `active`, así que la copia no cuenta como aviso abierto) ni la pila.
- [X] T034 [US5] Animación de los avisos en el bloque de movimiento de `src/styles/app.css` (depende de T032). Las reglas de [contracts/acabado.md §5.2](./contracts/acabado.md), tal cual:
  - los `@keyframes` `mytv-fade-in`, `mytv-dialog-in` y `mytv-fade-out`;
  - `.dialog-backdrop` y `.dialog`;
  - `.dialog-backdrop.is-closing`, con `forwards` y `pointer-events: none`;
  - `.dialog-backdrop.is-closing .dialog { animation: none; }`.
- [X] T035 [P] [US5] En `src/app/App.tsx`, añadir `+ (entry && entry.name === 'Player' ? ' on-player' : '')` a la clase de `.app-root`, que así lleva `on-player` mientras se ve el reproductor (research D-10, [contracts/acabado.md §5.3](./contracts/acabado.md)). No cambia nada más.
- [X] T036 [US5] Al final de `src/styles/app.css` (depende de T034 y T035), el bloque de [contracts/acabado.md §5.3](./contracts/acabado.md) (n.º 7):
  - `.app-root.on-player * { transition: none; animation: none; }`;
  - `.app-root.on-player .dialog-backdrop.is-closing { display: none; }`.

  Tiene que quedar detrás de todo lo que tenga movimiento: lo que añada US6 va antes de este bloque. Comprobar en `App.tsx` que `<DialogHost />` está dentro de `.app-root`.
- [X] T037 [US5] Ejecutar `npm.cmd test`, `npm.cmd run typecheck` y `npm.cmd run build`. Validar en Windows [quickstart.md §7](./quickstart.md), puntos 7.1 a 7.8 y 7.10 a 7.13:
  - **7.2 y 7.3**: una fila entera y una rejilla («Ver todo») de arriba abajo, también «Seguir viendo», que lleva la barra de progreso (D-09);
  - **7.11**: el foco se mueve en la pantalla mientras el aviso todavía se desvanece;
  - **la sombra de la primera columna** (7.2, research D-09 ⚠️): si acaba en un corte recto contra el borde izquierdo, no se corrige aquí. Se apunta en esta tarea, con una captura fuera del repositorio, para decidirlo con el usuario en T046.

  Corregir lo que falle antes de seguir, salvo lo de la sombra.
  - **Hecho por mí**: `npm.cmd test`, `typecheck` y `build` en verde. **Pendiente de una persona**: 7.1–7.13 en la app de Windows, y mirar la sombra de la primera columna.
  - **Validado en Windows (2026-12-22, el usuario)**: «todo se ve bien», con la app de pruebas (datos de prueba, con teclado y ratón). Sin anchos del campo de búsqueda ni capturas. No apuntó ningún corte en la sombra de la primera columna, así que no hay nada que decidir en T046.
- [X] T038 [US5] 👤 🚦 **PUERTA, spike S-1** (research D-14, [quickstart.md §7.9](./quickstart.md)):
  1. Instalar un paquete de prueba en la TV.
  2. Hacer el 7.9 (→ mantenida 5 s en la fila de 50, 3 veces, y la media) comparando con T004, y el 7.10.
  3. Con el mismo paquete, repasar con el mando §6 y los puntos 7.1 a 7.7 de §7.
  4. **Si va peor que la 1.4.0**, se aplica el siguiente paso de D-14 **solo en la TV**:
     - va en el bloque `/* 009 · Solo en la TV (FR-014, FR-032). Cada regla, con el motivo apuntado en research.md (Resultado de S-1). */`, al final de `src/styles/app.css`, detrás del de T036;
     - las reglas de [contracts/acabado.md §9](./contracts/acabado.md) se aplican de una en una, y se vuelve a medir después de cada una;
     - con la regla 3, la carátula y «Ver todo» con el foco conservan `var(--ring), var(--shadow-3)`, porque la regla lleva `:not(.is-focused)`. Comprobarlo en la TV con el foco en «Ver todo».
  5. **Apuntar** en [research.md](./research.md), en «Resultado de S-1», las medidas, los pasos aplicados y su motivo. Cada regla del CSS lleva su comentario.
  6. **Si con los cuatro pasos sigue peor que la 1.4.0, parar y avisar al usuario** antes de seguir (plan).
  - En Windows no se quita nada (FR-014).
  - **Resultado (2026-12-22)**: sin medida de la 1.4.0 (T004 no se hizo), a ojo. Con el primer paquete el foco se sentía lento; con el **paso 1 de D-14 ampliado** (en la TV, todas las transiciones de foco a `none`) el usuario dice que **ya se ve fluido**. No hizo falta ningún otro paso. Detalle en research, «Resultado de S-1». Ese paquete ya llevaba también la US6, así que vale como primera pasada de T043; falta mirar el degradado (8.3).

**Punto de control**: US5 funciona en Windows y la TV va igual de fluida que con la 1.4.0.

---

## Fase 9: Historia 6 – Tipografía y degradados (P6)

**Objetivo**:

- Títulos más marcados.
- Un fondo con un degradado sutil.
- Carátulas sin imagen más cuidadas.
- Los textos del reproductor se leen sobre cualquier imagen.

El tipo de letra, los tamaños y los colores no cambian.

**Prueba independiente**:

1. Comparar con las capturas de la 1.4.0 Inicio, una ficha, Ajustes y el reproductor.
2. Reproducir un vídeo con una escena muy clara y sacar los controles.

- [X] T039 [US6] Tipografía en `src/styles/app.css` ([contracts/acabado.md §6](./contracts/acabado.md), research D-12). Bloque `/* 009 · Tipografía: grosor y espaciado, sin cambiar tamaños ni tipo de letra (FR-027, FR-028). */` (n.º 6), antes del de T036:
  - `.screen-title, .detail-title, .profiles-title, .updating-title, .side-view-title, .settings-heading { letter-spacing: -0.5px; }`;
  - `.row-title { font-weight: 600; }`;
  - las alturas de línea de `.card-title` y `.card-meta` ya están, de T030.
  - **No cambian**: ningún `font-size`, ningún `font-family` ni ningún otro `line-height`, tampoco el del argumento de la ficha.
  - **No van en negrita**: `.btn`, `.card-title` ni `.side-label`.
- [X] T040 [US6] Degradados en `src/styles/app.css` ([contracts/acabado.md §7](./contracts/acabado.md), research D-13), cambiando las reglas de hoy, con un comentario `/* 009 · … */` en cada una:
  - **`.screen`**: `background: var(--bg);` pasa a `background: linear-gradient(to bottom, var(--surface) 0, var(--bg) 540px);`.
  - **`.side-menu`**: `background: var(--bg);` pasa a `background: transparent;`. Abierto sigue en `var(--surface)`, con `.side-menu.is-open`.
  - **`.card-placeholder`**: `linear-gradient(135deg, #20263a, #12151f)` pasa a `linear-gradient(135deg, var(--surface-3), var(--surface))`.
  - **`.card-more` y `.detail-cover`**: `background: var(--surface-2);` pasa a `background: linear-gradient(135deg, var(--surface-3), var(--surface));`.
  - **Reproductor**: comprobar que `.screen-player` sigue detrás de `.screen`, con `background: #000` (o transparente con `html.video-mode`).
- [X] T041 [US6] El reproductor en `src/styles/app.css` ([contracts/acabado.md §7](./contracts/acabado.md), FR-030).
  - En las reglas de hoy:
    - `.controls-top`: `rgba(0, 0, 0, .75)` pasa a `rgba(0, 0, 0, .85)`;
    - `.controls-bottom`: `rgba(0, 0, 0, .8)` pasa a `rgba(0, 0, 0, .9)`;
    - `.live-banner`: `rgba(0, 0, 0, .85)` pasa a `rgba(0, 0, 0, .9)`;
    - `.controls-title`: `text-shadow: 0 1px 4px rgba(0, 0, 0, .8)` pasa a `text-shadow: 0 2px 6px rgba(0, 0, 0, .8)`.
  - En el bloque de T039: `.controls-time, .live-banner .live-info-name, .live-banner .live-info-line { text-shadow: 0 2px 6px rgba(0, 0, 0, .8); }`.
  - Nada fuera de los controles. En Windows los controles se quitan al ocultarse, así que no queda ninguna zona oscura sobre el vídeo.
- [X] T042 [US6] Ejecutar `npm.cmd test`, `npm.cmd run typecheck` y `npm.cmd run build`. Validar en Windows:
  - [quickstart.md §8](./quickstart.md), puntos 8.1 a 8.5;
  - otra vez el 6.9: sin zonas oscuras sobre el vídeo con los controles ocultos;
  - en el 8.2, comparar con T003: ningún texto más pequeño ni cortado con «…».

  Corregir lo que falle antes de seguir.
  - **Hecho por mí**: `npm.cmd test`, `typecheck` y `build` en verde. **Pendiente de una persona**: 8.1–8.5 y 6.9 en la app de Windows.
  - **Validado en Windows (2026-12-22, el usuario)**: «todo se ve bien», con la app de pruebas (datos de prueba, con teclado y ratón). Sin anchos del campo de búsqueda ni capturas.
- [X] T043 [US6] 👤 🚦 **S-1 otra vez, con todo puesto** (research D-14):
  - con un paquete de prueba, el 7.9 y el 7.10, comparando con T004;
  - [quickstart.md §8](./quickstart.md) con el mando, sobre todo el 8.3: si se ven franjas en el degradado, se aplica el paso 4 de D-14, solo en la TV (FR-014), y se apunta «franjas» como motivo en «Resultado de S-1».

  Mismas reglas que en T038: de una en una, apuntándolo, y parar y avisar al usuario si no basta.
  - **Resultado (2026-12-22, el usuario en la TV)**: con el paquete que lleva todo, sin franjas en el degradado. No hace falta el paso 4 de D-14. La fluidez sigue bien con la US6 puesta.

**Punto de control**: las seis historias funcionan en Windows y en la TV.

---

## Fase 10: Cierre

**Objetivo**: revisar el conjunto, compararlo con el usuario y publicar la 1.5.0, que hay que instalar a mano en la TV.

- [X] T044 [P] Revisar con `grep` y `git diff master...` lo cambiado desde T005, y apuntar aquí el resultado:
  - **Textos** (Principio II): `src/core/i18n/` sin cambios y ningún texto visible nuevo fuera de `t(...)`. El único es `alt="MyTv"`.
  - **CSS** (`src/styles/app.css`):
    - no queda ningún `outline` de foco, solo el `outline: none` del campo de texto;
    - en lo nuevo no hay `gap`, ni `grid`, ni `display: contents`, ni `will-change`, ni duraciones de más de 250 ms (FR-024);
    - colores nuevos: solo `rgba(0, 0, 0, …)` y el amarillo transparente de `--ring-off` (FR-013);
    - todo lo nuevo lleva su `/* 009 · … */`.
  - **Esperas** (FR-025): ningún `setTimeout`, `transitionend` ni `animationend` nuevo, salvo el de la copia del aviso en `Dialog.tsx`.
  - **Lo que no se toca**: sin cambios en los ficheros de «No se toca» ni en los originales de `assets/logo/`.
  - **Resultado (2026-12-22)**: `src/core/` y `src/core/i18n/` sin cambios; el único texto nuevo es `alt="MyTv"`. Solo queda el `outline: none` del campo de texto. En lo nuevo del CSS no hay `gap`, `grid`, `display: contents` ni `will-change`, y las duraciones son de 120 y 150 ms. Colores nuevos: solo `rgba(0, 0, 0, …)` y el amarillo transparente de `--ring-off`. Único `setTimeout` nuevo: la copia del aviso (`Dialog.tsx`); ningún `transitionend` ni `animationend`. Ningún fichero de «No se toca» ni original de `assets/logo/` ha cambiado.
- [ ] T045 [P] 👤 Windows a pantalla completa en el monitor 4K, o en el más grande que haya: [quickstart.md §9](./quickstart.md), punto 9.1 (SC-011).
  - **NO HECHA (2026-12-22)**: no bloqueaba la publicación. Queda abierta; si falla algo a pantalla completa, se arregla en otra versión.
- [X] T046 👤 Comparación final con el usuario, [quickstart.md §12](./quickstart.md):
  - hacer las mismas capturas de T003 con la versión nueva, con los mismos datos y el mismo tamaño de ventana, y guardarlas fuera del repositorio;
  - ponerlas al lado de las de la 1.4.0 y hacer los puntos 12.1 a 12.3 (SC-005, SC-006 y SC-014);
  - si T037 apuntó el corte de la sombra de la primera columna, enseñárselo y decidir con él si se deja así. La decisión se apunta en research, en D-09.

  Si el usuario echa algo en falta, se apunta y se decide con él antes de publicar.
  - **OMITIDA (2026-12-22, decisión del usuario)**: sin capturas de antes no hay con qué comparar. No quedó nada que decidir sobre la sombra de la primera columna (T037).
- [X] T047 Repasar la tabla «Comprobación de la constitución» de [plan.md](./plan.md) contra lo construido y anotar en ella cualquier desviación (por ejemplo, `Logo.tsx` en la base de la marca, o los pasos de D-14 que se hayan aplicado). Ejecutar por última vez `npm.cmd test`, `npm.cmd run typecheck` y `npm.cmd run build`, y apuntar el número de pruebas frente a la línea base de T002.
  - **Resultado (2026-12-22)**: 47 ficheros y **661 pruebas** (línea base de T002: 46 y 656), `typecheck` y `build` en verde. Desviaciones apuntadas en la tabla de la constitución del plan.
- [X] T048 👤 🚦 Volver a poner **la 1.4.0 de verdad** en la TV antes de publicar ([quickstart.md §11](./quickstart.md)).
  - **Por qué**: los paquetes de prueba de T013, T018, T038 y T043 ya llevan el cargador nuevo. Con uno de ellos instalado, la TV descargaría la 1.5.0 sola y no se podría comprobar el aviso (11.3).
  - **Cómo**, en una carpeta fuera del repositorio:
    1. `git worktree add <carpeta> v1.4.0`;
    2. copiar `.env.local` de la raíz del repositorio a `<carpeta>`: `tools/build.mjs` lee de ahí `MYTV_ACCOUNT_URL` y, sin él, `package:webos` se para. Está en `.gitignore` y se borra con la carpeta;
    3. allí, `npm.cmd install`, `npm.cmd run package:webos` y `npm.cmd run install:webos`;
    4. después, `git worktree remove <carpeta>`.
  - **Comprobar**: al abrir MyTv en la TV, es la 1.4.0 y los datos siguen ahí.
  - **Hecho (2026-12-22)**: 1.4.0 empaquetada desde un worktree de `v1.4.0` fuera del repositorio (iconos viejos de 358 y 644 bytes, sin `iconColor`) e instalada en la TV. El usuario comprobó que **funciona la 1.4.0**. Worktree quitado.
- [X] T049 👤 Publicar la 1.5.0 **con el visto bueno del usuario**, siguiendo [docs/publicar-version.md](../../docs/publicar-version.md). Depende de T046, T047 y T048.
  - Llevar la rama a `master` y ejecutar `npm.cmd version 1.5.0` y `npm.cmd run publish:version`.
  - **11.1**: el resumen dice «la recibirá sola» para Windows y «HAY QUE INSTALARLA A MANO» para la TV (FR-003, D-03). Si dice otra cosa, no se publica: se revisa antes.
  - **11.2**: Windows, con la 1.4.0, se actualiza sola.
  - **Publicada (2026-12-22, con el visto bueno del usuario)**: rama llevada a `master` (avance rápido), `npm version 1.5.0`, `git push --follow-tags` y `publish:version`. **11.1**: el resumen dijo «Windows: la recibirá sola» y «TV: HAY QUE INSTALARLA A MANO». Comprobado: `tv/version.json` dice 1.5.0 y `latest.yml` de la Release también. 11.2 comprobado por el usuario (2026-12-22): la app de Windows instalada se actualizó sola a la 1.5.0.
- [X] T050 👤 En la TV, [quickstart.md §11](./quickstart.md), puntos 11.3 a 11.5:
  - la 1.4.0 avisa una vez de que la nueva hay que instalarla desde el ordenador;
  - se instala a mano con la guía;
  - después, los datos siguen ahí y se ven a la vez el icono nuevo, el sello y el acabado (SC-001, SC-002).
  - **Hecho (2026-12-22)**: 1.5.0 instalada a mano en la TV encima de la 1.4.0 (`Success`). El usuario no apuntó fallos y pidió cerrar la spec. El aviso de 11.3 no se anotó expresamente.
- [X] T051 Cierre:
  - el registro de validaciones de [quickstart.md](./quickstart.md), completo;
  - «Resultado de S-1» y «Resultado de S-2» de [research.md](./research.md), rellenos;
  - **Status** de `spec.md`, cambiado a «Terminada (<fecha>)», como en las specs anteriores.
  - **Hecho (2026-12-22)**: registro de validaciones completo, «Resultado de S-1» y «Resultado de S-2» rellenos, y **Status** de `spec.md` en «Terminada».

---

## Dependencias y orden de ejecución

### Entre fases

| Fase | Tareas | Cuándo | Notas |
|---|---|---|---|
| Fase 1, preparación | T001–T004 | Sin dependencias | T003, antes de cualquier cambio de código. T004, antes del primer paquete de prueba (T013) |
| Fase 2, base de la marca | T005–T009 | Después de T001 y T003 | **Bloquea US1, US2 y US3** |
| Fase 3, US1 | T010–T014 | Después de la Fase 2 | MVP. T013 necesita T004 |
| Fase 4, US2 | T015–T018 | Después de la Fase 2 | T016 y T020 tocan `app.css`: no a la vez |
| Fase 5, US3 | T019–T023 | Después de la Fase 2 | T018 y T023, con el mismo paquete de prueba |
| Fase 6, base del acabado | T024–T026 | Después de T003 | **Bloquea US4, US5 y US6**. No depende de la marca, pero toca `app.css`: mejor después de US2 y US3 |
| Fase 7, US4 | T027–T029 | Después de la Fase 6 | |
| Fase 8, US5 | T030–T038 | Después de US4 | Usa sus sombras. La puerta es T038 |
| Fase 9, US6 | T039–T043 | Después de T038 | La puerta es T043 |
| Fase 10, cierre | T044–T051 | Con todas las historias | T048 antes de T049 |

### Dentro de US1

```text
T010, T011 ──► T012 ──► T013 🚦 ──► T014
T004 ──► T013
```

### Dentro de US2

```text
T015, T016 ──► T017 ──► T018
```

### Dentro de US3

```text
T019 ──► T021
T019, T020, T021 ──► T022 ──► T023
```

### Base del acabado y US4

```text
T024 ──► T025 ──► T026 ──► T027 ──► T028 ──► T029
```

### Dentro de US5

```text
T030 ──► T032 ──► T034 ──► T036
T035 ──► T036
T031, T033: libres (otros ficheros)
Todo ──► T037 ──► T038 🚦
```

### Dentro de US6

```text
T039 ──► T040 ──► T041 ──► T042 ──► T043 🚦
```

### Cierre

```text
T044, T045: libres
T046 ──► T047 ──► T049
T048 🚦 ──► T049 ──► T050 ──► T051
```

## Oportunidades de trabajo en paralelo

- **Fase 1**: T003 (Windows) y T004 (TV) a la vez.
- **Fase 2**: T007 (prueba) y T008 (componente) a la vez, en cuanto esté T006.
- **US1**: T010 y T011 a la vez.
- **US2 y US3**:
  - T015 (`Home.tsx`) y T019 (las 7 pantallas) a la vez, porque son ficheros distintos;
  - T016 y T020 son el mismo `app.css`: de uno en uno.
- **US5**: mientras se hace la cadena de `app.css` (T030 → T032 → T034 → T036), se pueden hacer T031 (`Grid.tsx`), T033 (`Dialog.tsx`) y T035 (`App.tsx`).
- **Fases 6 a 9**: casi todo es `app.css`, así que va en serie.
- **Pruebas en la TV** (👤): una sola conexión de IPTV, así que T013, T018/T023, T038, T043 y T050 van de una en una. T018 y T023 pueden compartir paquete y sesión.

### Ejemplo: base de la marca

```text
# Cuando esté T006:
Tarea: "T007 Pruebas A-01 a A-03 en tests/unit/brand-assets.test.ts"
Tarea: "T008 Componente Logo en src/app/components/Logo.tsx"
```

### Ejemplo: US2 y US3 en paralelo, sin tocar a la vez app.css

```text
Tarea: "T015 <Logo seal /> en src/app/screens/Home.tsx"
Tarea: "T019 <Logo /> en las 7 pantallas de src/app/screens/"
# y luego, de uno en uno:
Tarea: "T016 Sello y campo de búsqueda en src/styles/app.css"
Tarea: "T020 .logo y .logo-img en src/styles/app.css"
```

### Ejemplo: US5

```text
Tarea: "T030 Crecimiento con el foco en src/styles/app.css"
Tarea: "T031 FOCUS_ROOM en src/app/components/Grid.tsx"
Tarea: "T033 Copia del aviso al cerrarse en src/app/components/Dialog.tsx"
Tarea: "T035 Clase on-player en src/app/App.tsx"
```

## Estrategia de implementación

### Primero el MVP (solo US1)

1. Fase 1 y Fase 2.
2. Fase 3 (US1), hasta T013 en la TV con un paquete de prueba.
3. **Parar y validar**: el icono nuevo en la barra de inicio y en la lista de aplicaciones (SC-001), con la variante decidida.
4. **No se publica sola**: una versión que cambia el icono hay que instalarla a mano, y la spec pide una sola versión con todo (Clarifications).

### Entrega por partes

1. Base de la marca → US1 (MVP, en la TV con un paquete de prueba).
2. US2 → US3 → la marca, completa en Windows y en la TV.
3. Base del acabado → US4 → US5 → la puerta de fluidez en la TV (S-1).
4. US6 → S-1 otra vez, con todo.
5. Cierre: comparación con el usuario y **una sola** publicación, la 1.5.0, que hay que instalar a mano en la TV.

Cada historia se valida sin romper las anteriores. Si S-1 obliga a parar (T038), la marca (US1–US3) y US4 ya están validadas y no dependen de ello.

## Notas

- Cada tarea con 👤 necesita la TV, el monitor 4K, la cuenta de IPTV real o una decisión del propietario.
- Hacer un commit por tarea o por grupo lógico, en la rama de la feature. Nada se sube a GitHub ni se publica sin el visto bueno del usuario (T049).
- Si una tarea descubre que el código no es como lo describe el plan (por ejemplo, otro elemento que recibe `is-focused`, o una regla de hoy con otros valores), se sigue la intención del contrato y se apunta en la tarea.
- Los paquetes de prueba de la TV no se publican. Los PNG generados sí se suben al repositorio, como el `.ico` de Windows.
