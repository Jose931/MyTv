# Investigación: menú lateral por pestaña y nuevo menú superior con búsqueda

**Feature**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md) · **Fecha**: 2026-12-14

Decisiones técnicas de la Fase 0. Cada una indica qué se elige, por qué y qué se descartó.

Parte del estado actual del proyecto:

- Preact compilado con esbuild para Chromium 53, a 1920×1080.
- La pila de pantallas vive en [router.ts](../../src/app/nav/router.ts). La navegación espacial por zonas está en [spatial.ts](../../src/app/nav/spatial.ts). Las teclas se reparten en [keys.ts](../../src/app/nav/keys.ts).
- La pantalla de inicio ([Home.tsx](../../src/app/screens/Home.tsx)) tiene hoy las pestañas `Todo · Películas · Series · Canales en directo · Buscar · Ajustes`.
- Las pestañas de contenido muestran una fila por categoría ([Section.tsx](../../src/app/screens/Section.tsx)).

No queda ningún punto sin aclarar: la spec tiene sus Clarifications y el usuario decidió el origen de los logos (D-09).

---

## D-01 · Un único componente de menú lateral

- **Decisión**: un solo componente, `SideMenu` ([src/app/components/SideMenu.tsx](../../src/app/components/SideMenu.tsx)), que recibe la pestaña, la entrada elegida y qué hacer al elegir otra. Lo pintan dos sitios:
  - **La pantalla de inicio**, salvo con la pestaña Ajustes y mientras se ven resultados de la lupa. Al elegir una entrada, cambia su propio estado.
  - **La raíz de la app** ([App.tsx](../../src/app/App.tsx)), encima de las pantallas abiertas sobre la pestaña: `Category` ("Ver todo"), `Search` ("Buscar en…"), `MovieDetail`, `SeriesDetail` y `ChannelGuide` (la ficha del canal). Solo si la primera pantalla de la pila es la de inicio y su pestaña no es Ajustes. Al elegir una entrada, llama a `router.popToRoot` (D-02).

  Las opciones son siempre las de la pestaña activa, que se lee de los parámetros de la pantalla de inicio (FR-010).
- **Motivo**: es el mismo menú en todas partes, con la misma lógica de teclas y el mismo aspecto. El reproductor, Ajustes y las pantallas que salen de Ajustes (registro de errores, carga) quedan fuera de la lista, así que no lo muestran (FR-010).
- **Alternativas descartadas**:
  - *Que cada pantalla pinte su propio menú*: repite código en cinco pantallas y es fácil olvidarse de una.
  - *Mostrar las fichas dentro de la pantalla de inicio en lugar de apilarlas*: cambia toda la navegación con Atrás que ya funciona.

## D-02 · Pila de pantallas: `root()` y `popToRoot()`

- **Decisión**: dos funciones nuevas en el router:
  - `root()` devuelve la primera pantalla de la pila (la de inicio).
  - `popToRoot(cambios, foco?)` deja en la pila solo la pantalla de inicio, le aplica los cambios a sus parámetros (por ejemplo `{ side: 'cat:12', query: '' }`) y la vuelve a montar. Si se indica `foco`, lo pide con `spatial.requestFocus(foco)`; si no, la pantalla que se vuelve a montar decide dónde va el foco. El menú lateral no lo indica: el foco lo decide `SideView` (D-12).
- **Motivo**: FR-010a pide que, al elegir una entrada desde una ficha, la ficha se cierre y la pestaña muestre la rejilla. Con estas dos funciones basta.
- **Alternativas descartadas**: llamar a `back()` varias veces. Cada llamada vuelve a pintar una pantalla intermedia y pide el foco en ella.

## D-03 · Movimiento del foco: tres añadidos

- **Decisión**: en [spatial.ts](../../src/app/nav/spatial.ts):
  1. **Opción de zona `hop: false`**. A esa zona no se llega saltando desde el borde de otra zona, ni la elige el foco automático. Solo se entra pidiéndolo explícitamente (`focusZone`) o con el ratón (`hover`). La usa el menú lateral. [useZone.ts](../../src/app/nav/useZone.ts) pasa la opción.
  2. **Zonas ocultas**. Si el contenedor de una zona no se ve (`el().offsetParent === null`, por ejemplo dentro de un bloque con `display: none`), se trata como si no existiera: no se salta a ella ni recibe el foco automático.
  3. **`previous()`**. Cada vez que el foco cambia de zona, se guarda la posición de la zona que lo pierde. `previous()` devuelve esa posición (zona, fila y columna).
- **Motivo**:
  - Sin (1), la flecha abajo desde el menú superior podría caer en el menú lateral, porque va antes que el contenido en el orden de la página. FR-018a lo prohíbe.
  - Sin (2) y (3) no se puede cumplir FR-007: el contenido de la pestaña sigue montado pero oculto durante la búsqueda (D-06), y al cerrarla el foco tiene que volver al elemento de antes.
- **Alternativas descartadas**:
  - *Una capa nueva para el menú lateral*: las capas bloquean todo lo demás, como un diálogo. Pero desde el menú hay que poder volver al contenido y al menú superior.
  - *Una opción "desactivada" en cada componente (filas, rejilla, botones, campo)*: hay que pasarla por cuatro componentes. Mirar si la zona se ve cubre todos los casos con una línea.

## D-04 · Teclas del menú lateral y Atrás en los campos de texto

- **Decisión**: el menú lateral registra su manejador con `pushKeyHandler`. Atiende:

  | Tecla | Foco | Qué hace |
  |-------|------|----------|
  | ← | Contenido de la pestaña o de la ficha | Intenta `spatial.move('left')`. Si no hay a dónde ir, guarda `spatial.snapshot()` y lleva el foco al menú: a la entrada elegida si la hay; si no, a la **primera categoría** (o a la primera entrada si la pestaña no tiene categorías). No actúa en `home-tabs`, `global-search` ni `back-button`. |
  | → o Atrás | Menú lateral | Devuelve el foco a la posición guardada. El menú se cierra. |
  | ↑ | Primera entrada del menú | En la pantalla de inicio: el foco pasa a la pestaña activa del menú superior. En una ficha: no hace nada. |
  | ↓ | Última entrada del menú | No hace nada (sin vuelta). |
  | ↓ | Menú superior (`home-tabs`) | Intenta `spatial.move('down')`. Si no hay a dónde ir (contenido vacío), lleva el foco al menú lateral: a la entrada elegida o a la primera. |
  | ↑ / ↓ | Resto de entradas | Sube o baja una entrada. |
  | OK | Menú lateral | Elige la entrada. |

  También:

  - El manejador de Atrás de la pantalla de inicio (cerrar la búsqueda o volver a la vista general) **no actúa** si el foco está en el menú lateral. Así, Atrás dentro del menú solo lo cierra (US1-4).
  - En [keys.ts](../../src/app/nav/keys.ts), hoy Atrás dentro de un campo de texto solo le quita el foco. Ahora, además, ofrece la tecla a los manejadores registrados, pero nunca a la acción por defecto (`router.back()`). La pantalla de inicio la usa para cerrar la búsqueda de la lupa (FR-007). Login y "Buscar en…" no registran manejador para Atrás, así que se comportan igual que hoy.
- **Motivo**:
  - Un manejador propio deja todas las reglas de FR-016, FR-018 y FR-018a en un solo sitio, sin tocar el comportamiento del resto de zonas.
  - Entrar por la primera categoría cumple SC-002. Desde la primera columna de la vista general, la 10.ª categoría está a 1 (←) + 9 (↓) + 1 (OK) = **11 pulsaciones**. Entrando por Favoritos serían 13 y no se cumpliría el máximo de 12. Favoritos y Seguir viendo quedan a 1 o 2 pulsaciones hacia arriba.
- **Alternativas descartadas**: meter las reglas del menú dentro de `spatial.move`. Mezcla un caso concreto con la navegación general.

## D-05 · Apertura, cierre y aspecto del menú

- **Decisión**:
  - Está **abierto** si su zona tiene el foco o si el ratón está encima. En la TV, el puntero del Magic Remote se comporta como el ratón, igual que en el resto de la app. Si no, está cerrado y solo muestra los distintivos (FR-015, FR-016).
  - Es una columna con posición absoluta, a la izquierda, desde `top: 120px` hasta abajo. Así queda bajo la barra superior y bajo el botón ← Atrás de Windows.
  - Mide unos **112 px** de ancho cerrado y unos **460 px** abierto. Al abrirse se **superpone** al contenido: `z-index` 15, por encima del contenido y por debajo del botón Atrás (20) y los diálogos (100). No mueve ni redimensiona nada (FR-017).
  - Pasa de cerrado a abierto con una transición de anchura de 150 ms (SC-003 pide menos de 0,5 s).
  - Cada entrada lleva un distintivo de 72×72 (una abreviatura de 4 caracteres, un año, se pinta con letra algo más pequeña para que quepa) y, abierto, el nombre al lado, cortado con "…" si no cabe (FR-022).
  - La entrada elegida tiene una marca propia (fondo de acento), distinta del marco de foco (FR-023).
  - Si las entradas no caben, la lista se desplaza para que la enfocada siempre se vea, con el mismo método que la lista de episodios (`ensureVisible`) (FR-022).
  - **Ratón y puntero**: el menú recuerda cómo se abrió (`openedBy: 'keys' | 'mouse'`).
    - Al entrar el ratón, si el foco **no** estaba ya en el menú, se guarda dónde estaba y `openedBy = 'mouse'`; después la entrada toma el foco con `hover`, como en el resto de la app.
    - Si el foco ya estaba en el menú (se llegó con el teclado o el mando), no se guarda nada.
    - Abrir con ← o pulsar cualquier flecha con el menú abierto pone `openedBy = 'keys'`.
    - Al salir el ratón, **solo si `openedBy === 'mouse'`**, el foco vuelve a la posición guardada y el menú se cierra (FR-018: "siempre que no tenga el foco del teclado o del mando").
    - Clic = elegir.
- **Motivo**: la spec pide superposición y despliegue al recibir el foco. Con el foco como única fuente de verdad, el teclado, el mando y el ratón se comportan igual.
- **Alternativas descartadas**:
  - *Abrir solo con `:hover` de CSS*: en Windows el ratón y el foco quedarían desincronizados.
  - *Empujar el contenido al abrir*: la spec lo prohíbe (FR-017).

## D-06 · La lupa dentro de la barra superior

- **Decisión**:
  - **Estado.** La pantalla de inicio guarda `{ tab, side, query }` en sus parámetros con `router.updateParams`. Al volver con Atrás desde una ficha, la pantalla se monta de nuevo y recupera la pestaña, la entrada elegida y el texto buscado.
  - **Barra superior.** El orden es `🔍 Buscar · Todo · Películas · Series · Canales en directo · Ajustes` (FR-002). La pestaña "Buscar" actual desaparece.
  - **Abrir la búsqueda.** Al pulsar 🔍, el botón se sustituye en la barra por un campo de texto (zona `global-search`) con el foco en él (FR-004). La pestaña activa sigue marcada (FR-003). Antes de abrir se guarda `spatial.previous()`, que es donde estaba el foco antes de llegar a la barra.
  - **Orden en la página.** El campo va en la página **después** de la zona de pestañas y se coloca a la izquierda con `order` de flexbox. Así la flecha abajo desde el campo lleva a los resultados, y la flecha arriba desde los resultados vuelve al campo.
  - **Resultados.** Mientras haya texto, el contenido de la pestaña **sigue montado pero oculto** (`display: none`) y se muestran los resultados. El menú lateral se oculta (Edge Cases). Los resultados son películas y series de todo el catálogo, agrupados en las filas "Películas" y "Series", 300 ms después de la última tecla (FR-005, FR-006). Si no hay nada: "No se han encontrado resultados" (FR-008).
  - **Cerrar la búsqueda.** Se cierra al pulsar Atrás o al borrar todo el texto (si antes había alguno). La pestaña vuelve a verse tal cual estaba, porque nunca se desmontó, y el foco vuelve con `spatial.requestFocus` a la posición guardada (FR-007, SC-005).
  - **Cambio de pestaña.** Cambiar de pestaña cierra la búsqueda (Edge Cases). Volver a pulsar la pestaña activa vuelve a su vista general (FR-027).
- **Motivo**: dejar montado el contenido es lo más simple para que "todo quede igual": el desplazamiento de las filas, la posición del foco y el panel del canal se conservan solos.
- **Alternativas descartadas**:
  - *Desmontar el contenido y reconstruirlo al cerrar*: se pierde el desplazamiento de las filas y hay que guardarlo a mano.
  - *Abrir la búsqueda en una pantalla nueva*: la spec pide que se abra en la barra y que la pestaña no cambie.
  - *Campo siempre visible en la barra*: la spec pide un botón con lupa que abre el campo.

## D-07 · Abreviatura de cada categoría (FR-020)

- **Decisión**: función `abbreviate(name)` en `src/core/side-menu.ts`:
  1. **Quitar el prefijo del proveedor**, solo si después queda texto. Se considera prefijo, al principio del nombre:
     - entre corchetes: 2–3 letras mayúsculas (`[ES]`, `[ESP]`);
     - 2–3 letras mayúsculas seguidas de `|` o `:` (con o sin espacios: `ES |`, `ES:`);
     - 2–3 letras mayúsculas seguidas de ` -` o `- ` con espacio (`ES - `). Así "SCI-FI" no se toca.
  2. **Quitar tildes** (`normalizeText`) y **separar en palabras**, cortando por todo lo que no sea letra o número.
  3. **Formar la abreviatura**:
     - Se busca, en orden, la primera palabra que sea un **año** (4 cifras que empiezan por 19 o 20) o un **código corto** (hasta 3 caracteres con algún número). Si la hay, la abreviatura es esa palabra entera ("4K UHD" → "4K", "Películas 2024" → "2024").
     - Las palabras con número más largas que no son años ("1080p") se tratan como las demás.
     - Si hay una sola palabra: sus 3 primeras letras.
     - Si hay varias: la inicial de cada una, hasta 3.
  4. **Mayúsculas.** Si no queda ninguna letra ni número, se usa la primera letra del nombre original, o "?" si no hay ninguna.

  Ejemplos que pasan a pruebas: ver [contracts/menu-lateral-logica.md](./contracts/menu-lateral-logica.md).
- **Motivo**: sigue literalmente la regla aclarada en la spec (Clarification 1 y FR-020) y sus ejemplos. Las abreviaturas repetidas se admiten (Edge Cases).
- **Alternativas descartadas**: quitar palabras vacías ("de", "y"). La spec no lo pide.

## D-08 · Reconocer la plataforma en el nombre (FR-021)

- **Decisión**: función `detectPlatform(name)` en `src/core/side-menu.ts`:
  - Se normaliza el nombre (`normalizeText`: minúsculas, sin tildes) y se separa en palabras, cortando por todo lo que no sea letra o número. El "+" también corta, así que "Disney+" y "Disney" dan la misma palabra.
  - Cada plataforma tiene una lista de alias, y cada alias es una secuencia de palabras. Hay coincidencia si el alias aparece como palabras consecutivas completas.
  - Si coinciden varias plataformas, gana la que empieza antes. A igual posición, gana el alias más largo ("HBO Max" antes que "Max"). Esto cubre "varias plataformas en un mismo nombre" (Edge Cases).
  - Lista inicial (Supuestos de la spec):

    | id | Plataforma | Alias |
    |----|------------|-------|
    | `netflix` | Netflix | netflix |
    | `hbomax` | HBO Max | hbo max · hbo · max |
    | `disney` | Disney+ | disney |
    | `prime` | Prime Video | prime video · amazon · prime |
    | `appletv` | Apple TV+ | apple tv |
    | `movistar` | Movistar+ | movistar |
    | `skyshowtime` | SkyShowtime | skyshowtime |
    | `paramount` | Paramount+ | paramount |
    | `filmin` | Filmin | filmin |
    | `atresplayer` | Atresplayer | atresplayer |

  - Solo se usa en la pestaña Series. En Películas y Canales en directo, siempre abreviatura (Supuestos).
- **Motivo**: comparar palabras completas cumple la Clarification 2: "Primera temporada" no es Prime y "Maximum" no es Max.
- **Alternativas descartadas**: buscar el texto dentro del nombre. Da falsos positivos, que la spec prohíbe.

## D-09 · Logos oficiales incluidos en la app

- **Decisión** (del usuario, 2026-12-14): **logos oficiales**.
  - **Ficheros.** Un fichero por plataforma en `assets/platforms/<id>.svg`. Si no hay un SVG limpio, `<id>.png` de al menos 144×144.
  - **Procedencia.** `assets/platforms/LEEME.md` anota, para cada logo, de dónde sale (kit de prensa de la marca o Wikimedia Commons, con su enlace) y su licencia o aviso de marca.
  - **Compilación.** Los logos van dentro de `app.js`. En [tools/build.mjs](../../tools/build.mjs) se añade `loader: { '.svg': 'dataurl', '.png': 'dataurl' }` y en [src/globals.d.ts](../../src/globals.d.ts) se declaran los módulos `*.svg` y `*.png`.
  - **Uso.** La lista id → imagen está en `src/app/components/platform-logos.ts`, en la parte de interfaz, para que las pruebas de `src/core` no carguen imágenes.
  - **Aspecto.** Cada logo se pinta en una caja de 72×72 con `object-fit: contain` sobre un fondo claro redondeado, para que los logos oscuros se vean sobre el fondo oscuro de la app.
  - **Si falta un fichero**, la compilación falla y avisa.
- **Motivo**: la spec dice que los logos van incluidos y no se descargan de internet (Supuestos). Meterlos en `app.js` evita problemas de rutas en webOS (`file://`) y en Electron, sin copiar carpetas en la compilación.
- **Alternativas descartadas**:
  - *Distintivos dibujados con texto y color de marca*: descartado por el usuario.
  - *Descargarlos del proveedor o de internet*: la spec lo prohíbe.
  - *Copiar la carpeta a `dist`*: funciona, pero hay que cuidar las rutas en las dos plataformas.

## D-10 · De "Mi lista" a "Favoritos" (FR-029)

- **Decisión**: solo cambian los **textos** en `es.json` y `en.json`:

  | Clave | Español | Inglés |
  |-------|---------|--------|
  | `home.myList` | Favoritos | Favorites |
  | `detail.addToList` | Añadir a Favoritos | Add to Favorites |
  | `detail.removeFromList` | Quitar de Favoritos | Remove from Favorites |

  Las claves, el módulo [mylist.ts](../../src/core/mylist.ts) y la clave de almacenamiento `mylist` no cambian.
- **Motivo**: los datos del usuario se conservan sin migrar nada (SC-009).
- **Alternativas descartadas**: renombrar claves y módulo. Es más cambio sin beneficio para el usuario.

## D-11 · Contenido de Favoritos, Seguir viendo y entradas por pestaña

- **Decisión**: funciones de lógica pura en `src/core/side-menu.ts`:
  - `sideEntries(tab, sections)`:

    | Pestaña | Entradas, en este orden |
    |---------|-------------------------|
    | Todo | ♥ Favoritos y ▶ Seguir viendo (FR-011) |
    | Películas y Series | ♥ Favoritos, ▶ Seguir viendo y una por categoría, en el orden del proveedor (FR-012) |
    | Canales en directo | ♥ Favoritos y una por categoría, sin Seguir viendo (FR-013) |
    | Ajustes | Ninguna |

    Favoritos y Seguir viendo están siempre, aunque estén vacíos (FR-014). Si la pestaña no tiene categorías, quedan solo esas entradas (Edge Cases).
  - `favoritesFor(tab, list)`: en Todo, toda la lista; en Películas, Series o Canales en directo, solo los de su tipo. Mantiene el orden de `mylist.list` (del más reciente al más antiguo).
  - `continueFor(tab, list)`: en Todo, todo; en Películas, las entradas de película; en Series, las de episodio. Mantiene el orden de `listProgress`.
- **Motivo**: es lógica sin interfaz y se puede probar con Vitest, igual que el resto de `src/core` (SC-006, SC-007).

## D-12 · Vista de una entrada elegida

- **Decisión**: en la pantalla de inicio, un componente `SideView`:
  - **Contenido.** Un título con el nombre de la entrada y una `Grid` (zona `side-grid`, 7 columnas) con sus elementos (FR-025).
  - **Seguir viendo.** Reutiliza `progressCard` y `resumeProgress`, que ya están en [Home.tsx](../../src/app/screens/Home.tsx): tarjeta con barra de progreso, y al elegirla reproduce desde el punto guardado (FR-026). En Series muestra "T1 E2", como la fila actual (Supuestos).
  - **Favoritos y categorías.** Usan `itemToCard` y `openItem`.
  - **Canales en directo.** Muestra arriba el `ChannelPanel`, como hoy en "Ver todo" (Supuestos).
  - **Foco.** Al elegir una entrada, el foco va al primer elemento con `spatial.requestFocus({ zoneId: 'side-grid', row: 0, col: 0 })` (FR-025).
  - **Entrada vacía.** Si Favoritos o Seguir viendo están vacíos, aparece "Aún no tienes favoritos" o "No tienes nada a medias" (FR-028) y el foco va a la pestaña activa del menú superior.
  - **Quién pide el foco.** `SideView`, al montarse, solo si la entrada se acaba de elegir (`sideFocus: true`, que se borra al usarlo), tanto desde la pantalla de inicio como desde una ficha (`popToRoot` sin foco, D-02). Al volver con Atrás, manda el foco que guarda el router.
  - **Volver.** Atrás, o volver a pulsar la pestaña activa, vuelve a la vista general (FR-027).
  - **Categoría desaparecida.** No hace falta tratarla: el catálogo solo se actualiza desde Ajustes o al arrancar, y en los dos casos `side` ya es `null` (Edge Cases).
- **Motivo**: reutiliza la rejilla, las tarjetas y las acciones existentes. No se crea ninguna pantalla nueva.

## D-13 · Maquetación a 1920×1080

- **Decisión**:
  - **Margen.** Con menú lateral, el contenido empieza a 150 px del borde izquierdo: la clase `has-side` pone `padding-left: 150px` en `.screen`.
  - **Anchos.** Las filas (1760 px) y la rejilla (7 × 244 px) no cambian: 150 + 1760 = 1910 px, que cabe en los 1920 px.
  - **CSS.** Solo flexbox y márgenes, sin Grid, `gap` ni `sticky` (Chromium 53). La transición de `width` sí está soportada.
- **Motivo**: no hay que recalcular la virtualización de filas ni de rejilla.

## D-14 · Búsqueda reutilizable

- **Decisión**:
  - El cuerpo de [Search.tsx](../../src/app/screens/Search.tsx) (filas por tipo en la búsqueda general, rejilla en la acotada, mensaje sin resultados) se separa en `SearchResults({ query, kinds, categoryId })`. Lo usan la pantalla "Buscar en…" y la lupa.
  - La espera de 300 ms se comparte con un pequeño `useDebounced(value, 300)`.
  - Desaparecen la prop `embedded` y la pestaña `search`.
  - Los botones "Buscar en Películas / Series / Canales en directo" y el buscador de "Ver todo" siguen igual (FR-009).
- **Motivo**: la lupa busca exactamente igual que la búsqueda general de hoy (FR-005, FR-006, FR-008), así que se reutiliza el mismo código.

## D-15 · Interpretaciones que quedan escritas (Principio III)

- **Flecha arriba en las fichas.** La spec define la flecha arriba en la primera entrada del menú lateral solo cuando hay menú superior. En las fichas no lo hay, así que no hace nada, igual que la flecha abajo en la última entrada.
- **La búsqueda sobrevive a Atrás.** El texto de la lupa se guarda en los parámetros de la pantalla de inicio. Si se abre una ficha desde los resultados y se vuelve con Atrás, los resultados siguen ahí. Es parte de que la búsqueda "sustituye al contenido mientras haya texto" (FR-006); no añade nada visible nuevo.
- **Elegir una entrada desde una ficha abierta desde los resultados.** Cierra la ficha y también la búsqueda, y muestra la rejilla de la entrada (FR-010a).
- **Foco con Favoritos o Seguir viendo vacíos.** FR-025 lleva el foco al primer elemento de la rejilla, pero si está vacía no hay ninguno. El foco va a la pestaña activa del menú superior, desde donde ↓ lleva al menú lateral, porque el contenido no tiene nada que enfocar (FR-018a, excepción).
- **↑ desde el contenido hasta el menú superior** (anotado al implementar). El foco llega a la pestaña activa, igual que con ↑ desde la primera entrada del menú lateral (FR-018a). Sin esto, al volver de una ficha la barra se monta de nuevo y ↑ caería en "🔍 Buscar", la nueva primera columna, en lugar de en una pestaña como hasta ahora.
- **Panel del canal con una entrada vacía** (anotado al implementar). En Canales en directo, si Favoritos no tiene canales, se muestra solo el mensaje de vacío, sin el panel del canal vacío encima.
- **La lupa se dibuja con CSS** (anotado al implementar). El botón muestra una lupa dibujada y el texto "Buscar"; no depende de que la TV tenga el emoji 🔍. Por lo mismo, ♥ y ▶ se piden como texto y no como emoji.

## D-16 · Pruebas

- **Decisión**:
  - **Vitest** para `tests/unit/side-menu.test.ts`: `abbreviate`, `detectPlatform`, `sideEntries`, `favoritesFor` y `continueFor`, con la tabla de ejemplos de [contracts/menu-lateral-logica.md](./contracts/menu-lateral-logica.md).
  - La prueba de paridad ES/EN que ya existe ([i18n.test.ts](../../tests/unit/i18n.test.ts)) cubre los textos nuevos.
  - **Datos de prueba.** Se amplía [tools/mock-data/catalog.json](../../tools/mock-data/catalog.json) con:
    - categorías de series "ES | Netflix", "Series HBO Max", "DISNEY+", "Primera temporada" y "Netflix y HBO";
    - categorías de películas "4K UHD", "Ciencia Ficción", "Películas 2024" y una con un nombre muy largo;
    - hasta superar las 30 categorías de películas, cada una con al menos un título, para probar el desplazamiento del menú.
  - **Validación manual** con [quickstart.md](./quickstart.md), en Windows y en la TV.
- **Motivo**: la lógica se prueba de forma automática. La navegación y el aspecto se comprueban usando la app, como pide el Principio IV.
