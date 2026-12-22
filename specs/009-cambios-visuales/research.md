# Investigación: logo en la TV, sello en Inicio y acabado más profesional

**Feature**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md) · **Fecha**: 2026-12-22

Decisiones técnicas de la Fase 0. Cada una indica qué se elige, por qué y qué se descartó.

Parte del estado actual del proyecto:

- **Icono de la TV** ([webos/](../../webos/)): `icon.png` (80×80) y `largeIcon.png` (130×130) son el triángulo blanco sobre azul de la primera versión. `appinfo.json` no indica `iconColor`.
- **Huella del cargador** ([tools/fingerprint.mjs](../../tools/fingerprint.mjs)): incluye `appinfo.json`, `icon.png` y `largeIcon.png`. Si cambian, `npm run publish:version` dice «HAY QUE INSTALARLA A MANO» y la TV avisa en lugar de descargarla (spec 006, FR-024).
- **Imágenes dentro de `app.js`** ([tools/build.mjs](../../tools/build.mjs)): esbuild convierte los `.png` y `.svg` importados en `data:` URL. Así van ya los logos de plataformas ([platform-logos.ts](../../src/app/components/platform-logos.ts)), sin rutas que cuidar en la TV ni en Windows.
- **El título «MyTv»** es un `<h1 class="logo">MyTv</h1>` repetido en 7 pantallas: `MainLogin`, `MainSignup`, `MainForgot`, `PasswordChange`, `PasswordConfirm`, `IptvLogin` y `Loading`.
- **Menú superior de Inicio** ([Home.tsx](../../src/app/screens/Home.tsx)): una fila flex con el recuadro del perfil (colocado aparte, spec 008), 🔍 o el campo de búsqueda (560 px, colocado delante con `order`) y las pestañas. Con la búsqueda abierta sobran unos 40 px (spec 008, repaso T047).
- **Foco** ([app.css](../../src/styles/app.css)): `outline: 6px solid var(--focus); outline-offset: 2px`. En Chromium 53, el de la TV, el `outline` no sigue las esquinas redondeadas: eso llegó en Chromium 94.
- **Carátulas** ([Row.tsx](../../src/app/components/Row.tsx), [Grid.tsx](../../src/app/components/Grid.tsx)): filas y rejillas virtualizadas, con las carátulas colocadas con `left` y `top`, y `overflow: hidden` en el contenedor. Los márgenes alrededor de cada carátula están pensados para el `outline` de hoy (8 px). Lo que crezca tiene que caber en ellos o cortarse.
- **Avisos** ([Dialog.tsx](../../src/app/components/Dialog.tsx)): `DialogHost` pinta el aviso de arriba de la pila y lo quita en cuanto se cierra.
- **Windows** ([pointer.ts](../../src/app/nav/pointer.ts)): `<html>` lleva `is-desktop` siempre en Windows, e `is-mouse` mientras se usa el ratón. En la TV no lleva ninguna de las dos. `html:not(.is-desktop)` sirve, por tanto, para lo que solo vale en la TV.

No queda ningún punto marcado como «NEEDS CLARIFICATION». Dos cosas solo se pueden saber con la TV delante: cómo queda el icono en la barra de inicio (S-2) y si el acabado va igual de fluido (S-1). Las dos tienen la alternativa ya decidida.

---

## Marca

### D-01 · Los iconos de la TV se dibujan desde el SVG del usuario, al tamaño exacto

- **Decisión**: `webos/icon.png` (80×80) y `webos/largeIcon.png` (130×130) se generan desde [assets/logo/mytv-icon.svg](../../assets/logo/mytv-icon.svg), dibujado directamente a cada tamaño.
  - Lo hace una herramienta nueva, `tools/make-logos.cjs`, que se ejecuta a mano una vez (`npx electron tools/make-logos.cjs`), como `tools/make-ico.mjs`. Los PNG que salen se suben al repositorio.
  - Usa Electron, que ya es dependencia de desarrollo: abre una ventana oculta y dibuja la imagen en un `canvas` del tamaño final.
  - Los tamaños son los que pide LG: 80×80 para `icon` y 130×130 para `largeIcon` ([appinfo.json](https://webostv.developer.lge.com/develop/references/appinfo-json), [App Resources](https://webostv.developer.lge.com/develop/getting-started/app-resources)). LG recomienda que los dos sean el mismo dibujo.
- **Motivo**: dibujar el vector al tamaño final da los bordes más nítidos (FR-002), sin reducir una imagen grande.
- **Alternativas descartadas**:
  - *Reducir `mytv-icon-1024.png`*: más borroso, y en Node habría que escribir a mano la lectura y escritura de PNG.
  - *Usar `mytv-icon-128.png` como `largeIcon`*: la TV lo estiraría de 128 a 130 y se vería algo borroso.
  - *Añadir una librería de imágenes (`sharp`)*: una dependencia nueva para algo que se hace una vez (Principio I).

### D-02 · El recuadro de la TV, del azul oscuro del icono (`iconColor`)

- **Decisión**: `appinfo.json` gana `"iconColor": "#0A1F45"`, el azul más oscuro del degradado del icono.
- **Motivo**: `iconColor` es el fondo del recuadro de la app en la pantalla de inicio de la TV, y por defecto es blanco. El icono tiene las esquinas redondeadas y transparentes: sobre blanco se vería un cuadrado oscuro dentro de un recuadro blanco, y no el icono de Windows.
- **Comprobación en la TV (S-2)**: se instala un paquete de prueba y se miran la barra de inicio y la lista de aplicaciones (quickstart §3).
  - **Variante A, la elegida**: el icono entero, igual que en Windows, sobre el recuadro azul oscuro.
  - **Variante B, si A desentona** (por ejemplo, si se nota el borde del cuadrado dentro del recuadro): solo el televisor y el botón de reproducir, sobre fondo transparente. El cuadrado lo pone la TV con `iconColor`. `make-logos.cjs` lo dibuja quitando el primer `<rect>` del SVG.
  - El resultado se apunta aquí.

### D-03 · «Para instalar a mano» no necesita código nuevo

- **Decisión**: no se toca nada de la actualización de la TV.
  - Al cambiar `icon.png`, `largeIcon.png` y `appinfo.json`, la huella del cargador cambia sola.
  - `npm run publish:version` enseña «HAY QUE INSTALARLA A MANO», y una TV con la 1.4.0 sigue con ella y avisa una vez (spec 006, FR-024).
  - En Windows llega sola, como siempre (FR-003).
- **Versión**: 1.5.0. Cambia lo que se ve, pero no los datos.
- **Comprobación**: las pruebas actuales de la huella (`fingerprint.test.ts`, `publish.test.ts`) y quickstart §11.

### D-04 · El logotipo, sin su recuadro, sale de la imagen del usuario

- **Decisión**: `make-logos.cjs` también genera `assets/logo/mytv-logo-dark-transparent.png` a partir de [mytv-logo-dark.png](../../assets/logo/mytv-logo-dark.png). Esta imagen mide 1168×440: el logotipo (icono + «My» en blanco + «Tv» en amarillo) sobre un rectángulo azul oscuro redondeado.
  1. **Quita el fondo exterior**: un relleno por inundación desde el borde del rectángulo marca el azul de fondo conectado con el exterior y lo deja transparente. Lo azul que está rodeado por el icono, como la pantalla del televisor y su pie, no se toca, así que el dibujo queda como lo hizo el usuario.
  2. **Recupera los bordes suavizados**: en los píxeles del borde entre el fondo y el dibujo se calcula cuánto había de dibujo y cuánto de fondo, sabiendo el color del fondo. Así no queda un halo azul.
  3. **Recorta** al contenido, con unos píxeles de margen.

  El resultado mide unos 700×225 y va dentro de `app.js`, como los logos de plataformas.
- **Motivo**:
  - La spec pide el logotipo para fondo oscuro sin el recuadro azul oscuro (FR-010, Assumptions).
  - Se usa el dibujo del usuario tal cual: hacer un logotipo nuevo, por ejemplo con el icono de Windows y las letras escritas por la app, está fuera de alcance.
  - El icono que lleva este logotipo es la versión que el usuario dibujó para fondo oscuro (cuadrado azul claro con la pantalla oscura). Se respeta.
- **Alternativas descartadas**:
  - *Escribir «MyTv» con el tipo de letra de la app al lado del icono*: no tendría las letras del logotipo, y la TV y Windows tienen tipos de letra distintos.
  - *Un SVG con un `<text>`*: el mismo problema con las letras.
  - *Pedir al usuario una versión sin fondo*: retrasaría la feature. Si la aporta más adelante, basta con sustituir el fichero.
- **Nitidez (SC-011)**: el logotipo se enseña, como mucho, a 112 px de alto en una interfaz de 1920×1080. A pantalla completa en 4K son 224 píxeles reales, lo mismo que mide la imagen. El sello, de 44 px, va sobrado.

### D-05 · Un componente `Logo` para las 7 pantallas y el sello

- **Decisión**: `src/app/components/Logo.tsx` importa la imagen una sola vez y exporta dos formas:
  - `<Logo />`: `<h1 class="logo"><img class="logo-img" src=… alt="MyTv" /></h1>`. Sustituye al `<h1 class="logo">MyTv</h1>` de las 7 pantallas y conserva el `h1` y sus márgenes.
  - `<Logo seal />`: `<img class="topbar-seal" src=… alt="" aria-hidden="true" />`, para Inicio.
- **Tamaños**:
  - **Logotipo**: 112 px de alto. Hoy la palabra «MyTv» ocupa unos 128 px (96 px de letra), así que cabe todo lo que cabía (FR-011).
  - **Sello**: 44 px de alto, unos 137 px de ancho. Es algo menos que una pestaña (unos 71 px con su borde), como pide la spec.
  - En el CSS van el alto y el ancho, calculados con la proporción de la imagen, para que Chromium 53 no estire la imagen dentro de la fila flex.
- **Textos**: ninguno nuevo. `alt="MyTv"` no se ve y es la marca, igual en los dos idiomas (Principio II).

### D-06 · El sello va al final del menú superior y el campo de búsqueda se estrecha solo

- **Decisión**:
  - **Dónde**: el sello es el último hijo de `.topbar`, fuera de la zona de las pestañas. No es una columna, así que el foco nunca llega a él (FR-006, US2-3).
  - **Colocación**: `order: 3; margin-left: auto; flex: none`. Queda a la derecha del todo, centrado en alto con las pestañas.
  - **Sin ratón**: `pointer-events: none`, así que no se resalta ni hace nada al hacer clic (US2-4).
  - **Las pestañas no encogen**: `.topbar .tabs { flex: none }`, para que nunca pasen a dos líneas.
  - **Campo de búsqueda**: pasa de `width: 560px; flex: none` a `flex: 0 1 560px; min-width: 0`. Mide como mucho lo de hoy y encoge lo justo para que todo quepa en una línea (FR-007), en los dos idiomas y con los tipos de letra de la TV y de Windows.
    - Calculado para el español en Windows: unos 430 px.
    - En inglés las pestañas son más cortas: unos 520 px.
    - El texto largo se desplaza dentro del campo, como hoy.
- **Lo que no cambia**:
  - El sello solo está en Inicio, así que no sale en las pantallas de encima (FR-008).
  - El aviso de caducidad va antes de la barra en la página (US2-6).
  - El fondo oscuro de los avisos lo tapa como al resto.
- **Alternativa descartada**: *un ancho fijo más pequeño*. Habría que adivinar el ancho de las letras de la TV, y en inglés el campo encogería sin necesidad.

---

## Acabado

### D-07 · El marco del foco se dibuja con `box-shadow`

- **Decisión**: la marca del foco pasa de `outline` a un anillo de `box-shadow` de 6 px pegado al elemento: `0 0 0 6px var(--focus)`.
- **Motivo**:
  - En Chromium 53 el `outline` es siempre cuadrado. La sombra con `spread` sigue el `border-radius` en todas las versiones, así que el marco sigue las esquinas en la TV y en Windows por igual (FR-014, FR-020).
  - El color y el grosor son los de hoy (FR-019).
  - Se quita la separación de 2 px: con sombras haría falta un segundo anillo del color del fondo, que quedaría mal sobre los degradados y las imágenes.
- **Combinación con las sombras**: cada elemento escribe su lista completa, con el anillo y su sombra de profundidad ([contracts/acabado.md §3](./contracts/acabado.md)).
  - En reposo, el anillo va «apagado»: `0 0 0 0 rgba(255, 213, 74, 0)`. Así las dos listas tienen el mismo número de sombras y la transición es suave.
  - Con el ratón, `html.is-mouse .is-focused` vuelve a la lista de reposo: la marca del foco no se ve (spec 008, FR-030) y la profundidad se queda.
- **Alternativas descartadas**:
  - *`outline` con `border-radius`*: cuadrado en la TV.
  - *Un pseudoelemento `::after` con borde*: necesita `position: relative` y un radio propio en cada elemento, y `.card-image` recorta lo que tiene dentro.

### D-08 · Cuatro niveles de sombra, solo de negro

- **Decisión**: cuatro variables en `:root`, todas `rgba(0, 0, 0, …)`, porque las sombras solo oscurecen (FR-013):

  | Variable | Valor | Para |
  |---|---|---|
  | `--shadow-1` | `0 2px 6px rgba(0, 0, 0, .35)` | Botones, campos, filas de las listas (capítulos, guía, registro) |
  | `--shadow-2` | `0 6px 16px rgba(0, 0, 0, .45)` | Carátulas, portada, avatares, panel del canal, «Ver siguiente capítulo», «Saltar introducción» |
  | `--shadow-3` | `0 14px 32px rgba(0, 0, 0, .6)` | Carátula o perfil con el foco |
  | `--shadow-4` | `0 20px 60px rgba(0, 0, 0, .7)` | Menú lateral abierto, avisos, menú de audio y subtítulos, aviso de reconexión |

  Más `--ring: 0 0 0 6px var(--focus)` y `--ring-off: 0 0 0 0 rgba(255, 213, 74, 0)`.
- **Motivo**: pocos valores repetidos dan la misma profundidad en toda la app. Las variables CSS funcionan desde Chromium 49.
- **Referencia**: lo que tienen en común las mejores plataformas. Las carátulas, sobre una sombra suave. Lo que tiene el foco, más alto. Lo que va encima, con una sombra grande y difusa.

### D-09 · Cuánto crece lo enfocado, desde dónde y por qué cabe

- **Decisión**:
  - **Carátulas**: `transform: scale(1.05)` con `transform-origin: 50% 0`. Crecen hacia abajo y hacia los lados, y el borde de arriba no se mueve. Crece la carátula entera: imagen, barra, título y datos.
    - El anillo va solo alrededor de la imagen (`.card-image`, o la propia `.card-more` en «Ver todo»).
    - La carátula con el foco lleva `z-index: 2`, para que su sombra quede por encima de sus vecinas.
  - **Perfiles**: `scale(1.08)` de `.profile-picture` (avatar y lápiz juntos), desde el centro. El anillo, alrededor del avatar.
  - **Alturas fijas**: `.card-title` y `.card-meta` llevan una altura de línea fija (32 px y 26 px). El tamaño de letra no cambia. Así la carátula mide lo mismo con las letras de la TV y con las de Windows, y las cuentas de abajo valen para las dos: 336 px, o 352 px con la barra de progreso.
  - **Rejilla**: se le añade un margen, `FOCUS_ROOM = 28` px ([Grid.tsx](../../src/app/components/Grid.tsx)).
    - Al seguir al foco hacia abajo, la fila enfocada se para 28 px antes del borde inferior.
    - El límite de la rueda deja también 28 px al final.
    - Las filas (`RowList`) no lo necesitan.
- **Cuentas** (`s` = 1,05; anillo = 6 px):

  | Dónde | Margen disponible | Lo que ocupa | ¿Cabe? |
  |---|---|---|---|
  | Fila: entre el título de la fila (acaba en 56 px) y la imagen (empieza en 64 px) | 8 px | Anillo: 6 px. No crece hacia arriba | ✅ No toca el título |
  | Fila: abajo, sin barra (la fila mide 420 px) | 420 − 64 = 356 px | 336 × 1,05 = 352,8 px | ✅ 3 px de sobra |
  | Fila: abajo, con barra («Seguir viendo») | 356 px | 352 × 1,05 = 369,6 px: 13,6 px más | ✅ Es la fila 0 de Todo: con el foco siempre va arriba, nunca pegada al borde de abajo. Los 13,6 px caen en la franja vacía de encima de las letras del título siguiente (unos 18 px) |
  | Rejilla: arriba (la carátula empieza 20 px por debajo de su hueco) | 20 px | Anillo: 6 px | ✅ |
  | Rejilla: abajo (hueco de 364 px) | 364 − 20 = 344 px | Hasta 369,6 px con barra: 25,6 px más | ✅ Con `FOCUS_ROOM` = 28 |
  | Filas y rejilla: a los lados (24 px de margen y de separación) | 24 px | 220 × 0,025 = 5,5 px + 6 px de anillo = 11,5 px | ✅ No tapa a la vecina |
  | Filas y rejilla: sombra con el foco, a la izquierda de la primera columna | 24 px | 5,5 px + unos 32 px de desenfoque de `--shadow-3` | ⚠️ El final de la sombra (≈ 7 % de negro) se corta contra el borde. Se mira en quickstart §7.2 y, si se nota, se decide con el usuario en la comparación final |
  | Perfiles: a los lados y debajo (el nombre empieza 20 px más abajo) | 40 px y 20 px | 220 × 0,04 = 8,8 px + 6 px = 14,8 px | ✅ |

- **Motivo**:
  - Crecer desde el borde de arriba es lo único que no tapa el título de la fila sin mover nada: entre los dos solo hay 8 px (FR-022).
  - Un 5 % se nota sin descolocar la fila ni tapar a la vecina (Assumptions).
  - Que la carátula crezca entera mantiene la barra, el título y la valoración legibles y en su sitio relativo (US5-3).
- **Alternativas descartadas**:
  - *Crecer desde el centro*: en las filas, la imagen subiría 8,4 px y el anillo tocaría las letras del título.
  - *Crecer solo la imagen*: taparía la barra de progreso, que está 6 px por debajo. Para evitarlo habría que mover el texto hacia abajo.
  - *Bajar las filas unos píxeles para hacer sitio*: cambia la disposición (FR-012).
  - *Ampliar la zona visible de las filas*: al subir dejaría ver letras cortadas del título de la fila siguiente.
- **Ratón en Windows**: la carátula que está debajo del ratón crece igual. Si ya estaba cortada por el borde de la fila, sigue cortada: con el ratón la vista no se mueve (spec 008, FR-028). SC-007 habla del foco con las teclas, y ahí siempre cabe.

### D-10 · Movimiento: transiciones CSS cortas, nunca esperas en el código

- **Decisión**:

  | Qué | Cómo | Duración |
  |---|---|---|
  | Carátulas y perfiles al ganar o perder el foco | `transition: transform` y `box-shadow` | 150 ms, `ease-out` |
  | Botones, pestañas, entradas del menú lateral, capítulos, pistas, campos y filas de las listas | `transition: box-shadow, background-color` | 120 ms |
  | Menú lateral al abrir y cerrar | El `width` de hoy, más `background-color` y `box-shadow` | 150 ms, `ease-out` |
  | Aviso al abrirse | `@keyframes`: el fondo de 0 a 1 de opacidad; el recuadro de 0,96 a 1 de tamaño y de 0 a 1 de opacidad | 150 ms |
  | Aviso al cerrarse | Copia inerte del aviso que se desvanece (abajo) | 120 ms |

  Todo queda por debajo del cuarto de segundo (FR-024).
- **Las transiciones no retrasan nada** (FR-025): el foco, las teclas y el ratón siguen yendo por el mismo código, que cambia el estado al momento. Las transiciones solo cambian cómo se pinta. Ninguna parte del código espera a que acabe una animación.
- **Cerrar un aviso**: `closeDialog` lo quita de la pila al momento.
  - La capa de foco y las teclas vuelven a la pantalla en ese instante, como hoy.
  - `DialogHost` pinta durante 120 ms una copia sin zona, sin teclas y con `pointer-events: none` (clase `is-closing`), que se desvanece.
  - Si mientras tanto se abre otro aviso, la copia queda debajo.
- **Sin movimiento en otros sitios** (FR-026):
  - No hay transiciones al cambiar de pantalla, al desplazar las filas ni en el reproductor.
  - `App.tsx` pone la clase `on-player` en `.app-root` mientras la pantalla es el reproductor. Una sola regla al final del CSS, `.app-root.on-player *`, quita transiciones y animaciones, también la del aviso que se abra encima, y oculta la copia al cerrarse.
- **Alternativas descartadas**:
  - *Animaciones en JavaScript*: más código, y riesgo de retrasar las teclas.
  - *Animar solo al abrir los avisos*: FR-024 pide también al cerrar.
  - *Retrasar el cierre real del aviso hasta que acabe la animación*: las teclas esperarían (FR-025).

### D-11 · El ratón en Windows resalta igual que el foco

- **Decisión**: se reescriben las reglas de la spec 008 (`html.is-mouse …`) para que usen las mismas listas de sombra y la misma escala:
  - **Lo que está bajo el ratón**: `html.is-mouse .card:hover` crece y lleva el anillo y `--shadow-3`. Los botones, las entradas del menú lateral, los capítulos y los campos llevan el anillo, sin crecer (FR-023). `.profile:hover` hace lo mismo que el perfil con el foco.
  - **Lo que tiene el foco**: `html.is-mouse .is-focused` vuelve a su aspecto de reposo, sin anillo ni escala, pero con su sombra (spec 008, FR-030).
  - **El fondo del foco**: el de los botones (`#3a4260`) y el de los perfiles se comportan como hoy.
- **Motivo**: una sola definición del resaltado para el foco y para el ratón, sin código nuevo. Solo cambia el CSS.

### D-12 · Tipografía: grosor y espaciado, sin tocar tamaños ni tipo de letra

- **Decisión**:
  - **Títulos de pantalla, de ficha, de perfiles y de sección** (`h1`, `h2`): ya son negrita. Se les da un espaciado algo más cerrado: `letter-spacing: -0.5px` en todos ellos, también en los títulos de sección de Ajustes (`.settings-heading`, 34 px).
  - **Títulos de fila**: `font-weight: 600`. El de la vista de una entrada lateral (`.side-view-title`) ya es negrita y lleva el espaciado de arriba.
  - **Datos secundarios** (año, duración, categoría, `T1 E2`): siguen en `--muted` y con grosor normal, frente a los nombres, en `--text`.
  - **Nombre y datos de las carátulas**: altura de línea fija (D-09), igual a la normal de su letra.
  - **Sin cambios**: ningún tamaño de letra baja (FR-028) y el tipo de letra es el mismo (Principio I).
  - **El argumento de la ficha no cambia**: tiene un alto máximo, así que con más altura de línea se vería menos texto (FR-028).
- **Lo que NO se pone en negrita**: las pestañas, los botones y los nombres de las carátulas. Serían más anchos: las pestañas no cabrían con la búsqueda abierta, y los nombres se cortarían antes (FR-028).
- **En la TV**: `600` se ve en negrita si el tipo de letra de la TV no tiene seminegrita. Es la regla normal del navegador y sigue distinguiendo el título. Se comprueba en quickstart §8.

### D-13 · Degradados entre tonos que ya tiene la app

- **Decisión**:
  - **Fondo de las pantallas** (`.screen`): `linear-gradient(to bottom, var(--surface) 0, var(--bg) 540px)`. Arriba, el tono de los recuadros; desde la mitad de la pantalla hacia abajo, el fondo de hoy.
    - Las variables dentro del degradado funcionan en Chromium 53.
    - El reproductor mantiene su fondo negro, o transparente en Windows, porque `.screen-player` va después en el CSS.
  - **Menú lateral cerrado**: el fondo pasa de `var(--bg)` a transparente. Si no, sería una franja plana sobre el degradado. Debajo no hay nada: el contenido empieza a 150 px y el menú cerrado mide 112. Al abrirse lleva `var(--surface)`, como hoy.
  - **Carátula sin imagen, «Ver todo» y portada sin imagen**: `linear-gradient(135deg, var(--surface-3), var(--surface))`. Hoy usan dos colores sueltos o uno plano (FR-031).
  - **Reproductor** (FR-030):
    - Los degradados de arriba y de abajo de los controles, y el de la información de directo, llegan algo más oscuros: `.85` y `.9`.
    - Los textos que van sobre el vídeo (título, tiempo, información de directo) llevan `text-shadow: 0 2px 6px rgba(0, 0, 0, .8)`.
    - En Windows, todo esto va dentro de los controles, que se quitan al ocultarse, así que no quedan zonas oscuras sobre el vídeo.
- **Riesgo aceptado**: en un panel de 8 bits un degradado oscuro y suave puede verse en franjas. La diferencia entre los dos tonos es de 7 a 13 niveles por canal. Se comprueba en la TV (quickstart §8). Si se ven franjas, el fondo pasa a plano solo en la TV (paso 4 de D-14, FR-014).

### D-14 · Fluidez en la TV: medir pronto y quitar por orden

- **Decisión**: spike **S-1** en la TV, en cuanto estén las sombras, el crecimiento y las transiciones (antes de la US6). Repetirlo al final con todo puesto.
  - Se instala un paquete de prueba y se hace SC-008 (→ mantenido 5 s en una fila de 50) y SC-009, comparando con la 1.4.0.
  - Si va peor, se quita **solo en la TV** (`html:not(.is-desktop)`), de uno en uno y volviendo a medir:
    1. La transición del crecimiento: la carátula crece de golpe.
    2. El desenfoque de la sombra de las carátulas en reposo: `0 4px 8px` en lugar de `0 6px 16px`.
    3. La sombra de las carátulas en reposo. La del foco se queda.
    4. El degradado del fondo, que pasa a plano.
  - Cada paso que se aplique se apunta aquí, en «Resultado de S-1», con el motivo, y en un comentario del CSS (FR-032). En Windows no se quita nada (FR-014).
- **Motivo**:
  - En las filas, las carátulas se colocan con `left`. Al desplazarse se vuelven a pintar, con sus sombras.
  - Una sombra difuminada cuesta más de pintar que un color plano, y la TV es lo más lento que hay que mover.
  - Medirlo con la app es lo único fiable (Principio IV).
- **Alternativa descartada al principio**: *`will-change: transform` en todas las carátulas*. Crea una capa por carátula, unas 20 en pantalla, y gasta memoria de la TV. Solo se probaría si S-1 muestra tirones en el crecimiento y el paso 1 no basta.

**Resultado de S-1** (2026-12-22): **resuelto con el paso 1 ampliado**; el usuario dice que ya se ve fluido en la TV.

- **Referencia de la 1.4.0 (T004)**: no se midió. Se compara a ojo.
- **Primer paquete de prueba (con todo el acabado de US4 y US5)**: el usuario nota el foco lento al moverlo en la TV.
- **Paso 1 aplicado**: sin transición del crecimiento (`.card`, `.profile-picture`), solo en la TV. Motivo: foco lento.
- **Paso 1, ampliado**: con solo eso, el crecimiento saltaba y el anillo y la sombra seguían con fundido, y el usuario lo vio «raro, no fluido». Ahora, en la TV, **todas** las transiciones de foco están a `none` (carátulas, avatares, botones, entradas, capítulos, pistas, campos, flechas). Avisos y menú lateral conservan las suyas. El usuario lo probó en la TV: **ya se ve fluido**. No se aplicó ningún otro paso.
- **Con todo puesto (T043)**: sigue fluido y **no se ven franjas** en el degradado de la TV. El paso 4 (fondo plano) no hace falta.

**Resultado de S-2** (2026-12-22): **variante A** (el icono de Windows, con el cuadrado). Hizo falta apagar, desenchufar y volver a encender la TV para que saliera el icono nuevo (3.5); instalar encima no bastó. Sin fotos.

### D-15 · Guía de la TV

- **Decisión**: esta spec no toca [docs/instalacion-lg-webos.md](../../docs/instalacion-lg-webos.md) (FR-004).
  - La guía solo existe en español: una frase nueva quedaría en un solo idioma (principio II), y traducir la guía está fuera de alcance (principio III).
  - Lo que habría que contar (que el icono de MyTv en la TV solo cambia al instalar a mano y, si S-2 lo muestra, que hay que apagar y encender la TV) se apunta en la idea de la guía en inglés ([docs/ideas/guia-lg-en-ingles.md](../../docs/ideas/guia-lg-en-ingles.md)), para escribirlo en las dos guías a la vez.
- **Motivo**: el análisis de la spec encontró que la nota en español incumplía el principio II. La TV ya avisa de que la versión hay que instalarla desde el ordenador, y la guía ya explica cómo.

### D-16 · Qué se prueba automáticamente y qué con la app

- **Decisión**:
  - **Prueba nueva**: `tests/unit/brand-assets.test.ts` (A-01 … A-05). Comprueba los tamaños de `icon.png` y `largeIcon.png` en su cabecera, que existe el logotipo sin fondo, con canal alfa y al menos 224 px de alto, el `iconColor` de `appinfo.json` y que las 7 pantallas usan `Logo` ([contracts/marca.md §6](./contracts/marca.md)). Que el logotipo no lleva recuadro se mira en la app (quickstart §5).
  - **Lo demás se ve**: sombras, foco, movimiento y tipografía. Se valida con [quickstart.md](./quickstart.md), comparando capturas de la 1.4.0 y de la nueva con los datos de prueba (`npm run mock`), para que salga siempre lo mismo y ningún dato personal (Principio V).
  - **Las capturas de la 1.4.0** se hacen antes de cambiar nada (quickstart §2) y se guardan fuera del repositorio.
- **Alternativa descartada**: *comparar capturas automáticamente*. Necesitaría una herramienta nueva, y el criterio final (SC-014) es la opinión del usuario.
