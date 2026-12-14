---

description: "Lista de tareas de la feature 003: menú lateral por pestaña y nuevo menú superior con búsqueda"
---

# Tareas: MyTv – Menú lateral por pestaña y nuevo menú superior con búsqueda

**Entrada**: documentos de diseño de `/specs/003-mytv-side-menu/`

**Requisitos previos**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Pruebas**: se incluyen solo las que pide el plan: Vitest para la lógica pura de `src/core/side-menu.ts` (las tablas de [contracts/menu-lateral-logica.md](./contracts/menu-lateral-logica.md) **son** los casos de prueba) y la prueba de paridad ES/EN que ya existe. La navegación y el aspecto se validan usando la app con [quickstart.md](./quickstart.md) (Principio IV).

**Organización**: las tareas se agrupan por historia de usuario para poder implementar y probar cada una por separado.

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: se puede hacer en paralelo (ficheros distintos, sin depender de tareas pendientes).
- **[US1…US4]**: historia de usuario a la que pertenece la tarea.
- Cada descripción indica la ruta exacta del fichero.

## Convención de rutas

Proyecto único (specs 001 y 002): lógica sin interfaz en `src/core/`, interfaz en `src/app/`, estilos en `src/styles/app.css`, pruebas en `tests/unit/`, imágenes incluidas en `assets/`, herramientas en `tools/`. No se toca nada de `webos/` ni de `windows/`.

---

## Fase 1: Preparación (datos de prueba)

**Objetivo**: tener en el servidor simulado los casos que necesita la validación.

- [X] T001 Ampliar `tools/mock-data/catalog.json` (research D-16) respetando su estructura actual: añadir las categorías de series "ES | Netflix", "Series HBO Max", "DISNEY+", "Primera temporada", "Netflix y HBO" y "Series de comedia"; las categorías de películas "4K UHD", "Ciencia Ficción", "Películas 2024", "Acción", "Comedia" y una con un nombre muy largo (p. ej. "Una categoría con un nombre muy largo para probar el corte con puntos suspensivos"); y más categorías de películas hasta superar las **30**, cada una con **al menos un título**. Comprobar que `npm run mock` arranca y sirve las categorías nuevas.
- [X] T002 [P] Ejecutar `npm test` y `npm run typecheck` antes de empezar y anotar si algo falla ya (línea base), para no confundir fallos previos con los de esta feature.

---

## Fase 2: Base (requisitos previos que bloquean todas las historias)

**Objetivo**: lógica pura con sus pruebas, textos ES/EN, piezas de navegación y estado de la pantalla de inicio.

**⚠️ CRÍTICO**: ninguna historia puede empezar hasta terminar esta fase.

### Pruebas de la lógica (escribirlas primero y comprobar que FALLAN)

- [X] T003 [P] Crear `tests/unit/side-menu.test.ts` con Vitest, siguiendo el estilo de `tests/unit/mylist.test.ts`. Un caso por cada fila de [contracts/menu-lateral-logica.md](./contracts/menu-lateral-logica.md):
  - §1 `abbreviate`: las 22 filas de la tabla (p. ej. `"ES | Acción"` → `"ACC"`, `"4K UHD"` → `"4K"`, `"Películas 2024"` → `"2024"`, `"1080p HD"` → `"1H"`, `"SCI-FI"` → `"SF"`, `"ES |"` → `"ES"`, `"★★★"` → `"★"`);
  - §2 `detectPlatform`: las 21 filas (incluidas `"Primera temporada"` → `null`, `"Maximum"` → `null`, `"Apple"` → `null`, `"Netflix y HBO"` → `"netflix"`);
  - §3 `sideEntries`: los 5 casos de prueba (Películas `[Acción, Comedia]` → 4 entradas con `cat:10` y `abbr` `ACC`; Series `[ES | Netflix, Comedia]` → `logo netflix` + `abbr COM`; Películas con `Netflix` → `abbr NET`; Canales sin categorías → solo `[fav]`; Series sin categorías → `[fav, continue]`), más `all` → `[fav, continue]` aunque se pasen categorías y `settings` → `[]`;
  - §4 `favoritesFor`: lista `[serie s1, película m1, canal c1]` con `all`, `movie` y `live`;
  - §5 `continueFor`: `[episodio e1, película m1]` con `series` y `movie`, y `live` → `[]`;
  - §6 `KNOWN_PLATFORMS`: exactamente los 10 ids `netflix, hbomax, disney, prime, appletv, movistar, skyshowtime, paramount, filmin, atresplayer`, sin repetir.

### Lógica pura

- [X] T004 Crear `src/core/side-menu.ts` con los tipos de [data-model.md](./data-model.md) §1–§3: `Tab = 'all' | 'movie' | 'series' | 'live' | 'settings'`; `SideEntry { id: 'fav' | 'continue' | 'cat:<categoryId>'; type: 'favorites' | 'continue' | 'category'; label; badge }`; `SideBadge` = `{ type: 'icon'; icon: '♥' | '▶' }` | `{ type: 'abbr'; text }` ("1–4 caracteres, 4 solo con un año; mayúsculas sin tildes") | `{ type: 'logo'; platform: PlatformId }`; `PlatformId`; `KnownPlatform { id; name; aliases: string[][] }` y `KNOWN_PLATFORMS` con la tabla de alias de research D-08 (`hbomax`: `hbo max · hbo · max`; `prime`: `prime video · amazon · prime`; `appletv`: `apple tv`; el resto, una palabra). Sin imágenes ni dependencias de interfaz.
- [X] T005 Implementar `abbreviate(name)` en `src/core/side-menu.ts` según research D-07: (1) quitar el prefijo del proveedor **solo si después queda texto** (`[XX]`/`[XXX]`; 2–3 mayúsculas seguidas de `|` o `:` con o sin espacios; 2–3 mayúsculas seguidas de ` -` o `- ` con espacio, de modo que "SCI-FI" no se toque); (2) quitar tildes con `normalizeText` de `src/core/text.ts` y partir en palabras por todo lo que no sea letra o número; (3) la primera palabra que sea un año (4 cifras que empiezan por 19 o 20) o un código corto (hasta 3 caracteres con algún número) se usa entera; las palabras con número más largas que no son años se tratan como las demás; si no hay ninguna: una palabra → sus 3 primeras letras; varias → la inicial de cada una, hasta 3; (4) en mayúsculas; si no queda ninguna letra ni número, el primer carácter del nombre original, o `"?"` si no hay ninguno.
- [X] T006 Implementar `detectPlatform(name): PlatformId | null` en `src/core/side-menu.ts` según research D-08: normalizar con `normalizeText` (minúsculas, sin tildes), partir en palabras por todo lo que no sea letra o número (el "+" también corta) y buscar cada alias como **palabras consecutivas completas**. Si coinciden varias, gana la que empieza antes; a igual posición, el alias más largo.
- [X] T007 Implementar `sideEntries(tab, sections, t)`, `favoritesFor(tab, list)` y `continueFor(tab, list)` en `src/core/side-menu.ts` según research D-11 y [contracts/menu-lateral-logica.md](./contracts/menu-lateral-logica.md) §3–§5:
  - `sideEntries`: `all` → `[fav ♥, continue ▶]`; `movie` → `[fav, continue, cat:<id> abbr…]`; `series` → `[fav, continue, cat:<id> logo o abbr…]` (logo solo si `detectPlatform` encuentra plataforma); `live` → `[fav, cat:<id> abbr…]`; `settings` → `[]`. Las categorías, en el orden recibido de `getSections(kind)`. Favoritos y Seguir viendo siempre presentes aunque estén vacíos (FR-014). Etiquetas con `t('side.favorites')` y `t('side.continue')`.
  - `favoritesFor`: `all` → todo; `movie`/`series`/`live` → solo `kind` igual. Mantiene el orden recibido.
  - `continueFor`: `all` → todo; `movie` → `kind === 'movie'`; `series` → `kind === 'episode'`; `live` y `settings` → `[]`. Mantiene el orden recibido.
  - Ejecutar `npm test`: `tests/unit/side-menu.test.ts` debe pasar entero.

### Textos ES/EN

- [X] T008 [P] Cambiar y añadir en `src/core/i18n/es.json` y `src/core/i18n/en.json` los 7 textos de [contracts/navegacion.md](./contracts/navegacion.md) §8 (incluye el cambio de nombre "Mi lista" → "Favoritos", FR-029, sin tocar claves ni `src/core/mylist.ts` ni la clave de almacenamiento `mylist`): `home.myList` = "Favoritos" / "Favorites"; `detail.addToList` = "Añadir a Favoritos" / "Add to Favorites"; `detail.removeFromList` = "Quitar de Favoritos" / "Remove from Favorites"; `side.favorites` = "Favoritos" / "Favorites"; `side.continue` = "Seguir viendo" / "Continue watching"; `side.emptyFavorites` = "Aún no tienes favoritos" / "You have no favorites yet"; `side.emptyContinue` = "No tienes nada a medias" / "You have nothing in progress". Comprobar que `tests/unit/i18n.test.ts` (paridad) sigue en verde.

### Piezas de navegación

- [X] T009 [P] Añadir a `router` en `src/app/nav/router.ts` (research D-02, contracts/navegacion.md §7): `root(): ScreenEntry | null`, que devuelve la primera pantalla de la pila; y `popToRoot(patch, focus?)`, que deja en la pila solo la primera pantalla, le aplica `patch` a sus parámetros, la vuelve a montar **una sola vez** (sin pintar las pantallas intermedias) y, **solo si se indica** `focus`, lo pide con `spatial.requestFocus(focus)`.
- [X] T010 Añadir a `Zone` en `src/app/nav/spatial.ts` la opción `hop?: boolean` (research D-03.1): con `hop: false`, la zona no se alcanza saltando desde el borde de otra zona ni la elige el foco automático (la misma comprobación que ya hace `autofocus === false`); solo se entra con `focusZone` o `hover`.
- [X] T011 En `src/app/nav/spatial.ts`, ignorar las zonas cuyo contenedor no se ve (`el().offsetParent === null`) al saltar entre zonas y en el foco automático (research D-03.2).
- [X] T012 En `src/app/nav/spatial.ts`, guardar la posición (zona, fila, columna) de la zona que pierde el foco cada vez que el foco cambia de zona, y exponer `previous(): FocusSnapshot | null` (research D-03.3).
- [X] T013 Pasar la opción `hop` de `ZoneConfig` a la zona registrada en `src/app/nav/useZone.ts` (depende de T010).
- [X] T014 [P] En `src/app/nav/keys.ts`, cuando se pulsa Atrás con el foco en un `INPUT`/`TEXTAREA`: quitar el foco del campo (como hoy) y, además, ofrecer la tecla `back` a los manejadores registrados con `pushKeyHandler`, pero **nunca** ejecutar la acción por defecto (`router.back()`) (research D-04). Login y "Buscar en…" no registran manejador para Atrás, así que se comportan igual que hoy.

### Estado de la pantalla de inicio

- [X] T015 En `src/app/screens/Home.tsx` y `src/app/App.tsx`, pasar el estado de inicio a `HomeParams { tab: Tab; side: string | null; query: string }` (data-model §4), guardado con `router.updateParams`: `tab` por defecto `'all'` (FR-001), `side` por defecto `null`, `query` por defecto `''`. `App.tsx` pasa `tab`, `side` y `query` a `<Home>`. Pulsar otra pestaña pone `side: null` y `query: ''`. Importar el tipo `Tab` de `src/core/side-menu.ts`. Mientras exista la pestaña antigua, el tipo de la pestaña en `Home.tsx` es `Tab | 'search'`; T025 lo deja en `Tab`.

**Punto de control**: `npm test` y `npm run typecheck` en verde; la app funciona igual que antes (salvo el texto "Favoritos").

---

## Fase 3: Historia 1 – Navegar por las categorías de una pestaña desde el menú lateral (Prioridad: P1) 🎯 MVP

**Objetivo**: menú lateral cerrado con distintivos a la izquierda de Películas, Series y Canales en directo (y de las pantallas apiladas encima), que se despliega con el foco o el ratón y muestra en rejilla la entrada elegida.

**Prueba independiente**: abrir Películas, pulsar ← hasta el menú lateral, comprobar que se despliega con los nombres, elegir una categoría y ver solo sus películas en rejilla ([quickstart.md](./quickstart.md) §5).

### Implementación de la Historia 1

- [X] T016 [P] [US1] Añadir los estilos del menú lateral en `src/styles/app.css` (research D-05 y D-13), **solo con flexbox y márgenes** (sin Grid, `gap` ni `sticky`, por Chromium 53):
  - `.side-menu`: posición absoluta a la izquierda, desde `top: 120px` hasta abajo; ancho cerrado ≈ **112 px** y abierto (`.is-open`) ≈ **460 px**, con `transition: width 150ms`; `z-index: 15` (por encima del contenido, por debajo del botón Atrás, 20, y de los diálogos, 100); `overflow: hidden` en vertical con desplazamiento interno.
  - Entrada: distintivo de **72×72** centrado (con 4 caracteres, un año, letra algo más pequeña para que quepa); nombre al lado solo con el menú abierto, en una línea y cortado con "…" (`text-overflow: ellipsis`) (FR-022).
  - Entrada elegida `.is-selected`: fondo de acento, distinto del marco amarillo del foco (FR-023).
  - `.has-side` en `.screen`: `padding-left: 150px`, sin cambiar el ancho de filas (1760 px) ni de rejilla (7 × 244 px).
- [X] T017 [US1] Crear `src/app/components/SideMenu.tsx` (research D-01, D-05): props `{ tab: Tab; selected: string | null; onSelect: (id: string) => void; atHome: boolean }`. Calcula las entradas con `sideEntries(tab, getSections(kind), t)` (no pinta nada si `tab === 'settings'`). Registra la zona `side-menu` con `useZone` con `hop: false` y `autofocus: false`, una fila por entrada y una sola columna. Pinta cada distintivo: `icon` → ♥/▶; `abbr` → el texto; `logo` → **de momento** `abbreviate(label)` (US4 lo sustituye por la imagen). Abierto (`is-open`) si la zona tiene el foco o el ratón está encima. Marca la entrada `selected` con `is-selected`. Desplaza la lista con `ensureVisible` de `src/app/nav/scroll.ts` para que la entrada enfocada siempre se vea (FR-022).
- [X] T018 [US1] Añadir a `src/app/components/SideMenu.tsx` su manejador de teclas con `pushKeyHandler` mientras está montado, según la tabla de research D-04 y [contracts/navegacion.md](./contracts/navegacion.md) §5:
  - ← con el foco en el contenido (cualquier zona salvo `home-tabs`, `global-search`, `back-button` y `side-menu`): intentar `spatial.move('left')`; si no hay a dónde ir, guardar `spatial.snapshot()`, poner `openedBy = 'keys'` (ver T019) y `spatial.focusZone('side-menu', fila)` en la entrada elegida si la hay o, si no, en la **primera categoría** (o en la primera entrada si no hay categorías) (SC-002: 11 pulsaciones hasta la 10.ª categoría).
  - → o Atrás en el menú: `spatial.requestFocus(posición guardada)`; el menú se cierra.
  - ↑ en la primera entrada: si `atHome`, foco a la pestaña activa de `home-tabs`; si no (ficha), nada. ↓ en la última entrada: nada (sin vuelta, FR-018a). ↑/↓ en el resto: entrada anterior/siguiente. Cualquier flecha con el menú abierto pone `openedBy = 'keys'`.
  - ↓ con el foco en `home-tabs` (solo si `atHome`): intentar `spatial.move('down')`; si devuelve `false` (contenido vacío), poner `openedBy = 'keys'` y `spatial.focusZone('side-menu', fila)` en la entrada elegida o en la primera (FR-018a, excepción).
  - OK: `onSelect(entry.id)`.
- [X] T019 [US1] Añadir el ratón (Windows) y el puntero del mando (TV, igual que el ratón y sin código propio) a `src/app/components/SideMenu.tsx` (research D-05, contracts §6), con un estado `openedBy: 'keys' | 'mouse' | null`:
  - al entrar el ratón, si el foco **no** está en `side-menu`, guardar `spatial.snapshot()` y poner `openedBy = 'mouse'` **antes** de que la entrada tome el foco con `hover`; si el foco ya estaba en el menú, no guardar nada;
  - al salir el ratón, **solo si `openedBy === 'mouse'`**, `spatial.requestFocus(posición guardada)` y cerrar (FR-018: no se quita el foco si se llegó con el teclado o el mando);
  - clic en una entrada = elegirla. La rueda sigue moviendo el foco una fila.
- [X] T020 [US1] Crear el componente `SideView` en `src/app/screens/Home.tsx` (research D-12): título con el nombre de la entrada y `Grid` (zona `side-grid`, 7 columnas) con sus elementos (FR-025):
  - `fav` → `favoritesFor(tab, myList(accountId))` con `itemToCard` (`src/app/components/Card.tsx`) y `openItem` (`src/app/nav/open.ts`);
  - `continue` → `continueFor(tab, listProgress(...))` con `progressCard` y `resumeProgress` (ya en `Home.tsx`): barra de progreso y reproducción desde el punto guardado; en Series, "T1 E2" como la fila actual (FR-026);
  - `cat:<id>` → los elementos de esa categoría de `getSections(kind)`, con `itemToCard`/`openItem`;
  - en Canales en directo, el `ChannelPanel` arriba, como hoy en "Ver todo" (`src/app/screens/Category.tsx`);
  - si Favoritos o Seguir viendo están vacíos: mensaje `t('side.emptyFavorites')` o `t('side.emptyContinue')` (FR-028);
  - el foco lo pide `SideView` al montarse **solo si `sideFocus` es `true`** en los parámetros del inicio, y a continuación lo borra con `router.updateParams({ sideFocus: false })` (research D-12, D-15): con elementos, `spatial.requestFocus({ zoneId: 'side-grid', row: 0, col: 0 })`; vacía, la pestaña activa de `home-tabs`. Al volver con Atrás desde una ficha, `sideFocus` es `false` y el foco lo devuelve el router a la tarjeta de la que se salió.
- [X] T021 [US1] Integrar en `src/app/screens/Home.tsx`: pintar `<SideMenu atHome>` y la clase `has-side` cuando la pestaña no es Ajustes **ni la antigua `'search'`** (mientras exista); `onSelect` hace `router.updateParams({ side: id, sideFocus: true })` y muestra `SideView` en lugar de la vista general; volver a pulsar la pestaña activa con `side` ≠ null vuelve a la vista general (FR-027); manejador de Atrás de la pantalla de inicio (con `pushKeyHandler`) que, si `side` ≠ null, vuelve a la vista general y **no actúa** si el foco está en `side-menu` (US1-4).
- [X] T022 [US1] Pintar el menú en las pantallas apiladas en `src/app/App.tsx` (research D-01, FR-010, FR-010a): si `router.root()` es `Home` con pestaña ≠ `settings` y la pantalla actual es `Category`, `Search`, `MovieDetail`, `SeriesDetail` o `ChannelGuide`, pintar `<SideMenu tab={pestaña de root} selected={side de root} atHome={false}>` y añadir `has-side` a la pantalla. `onSelect(id)` → `router.popToRoot({ side: id, query: '', sideFocus: true })`, sin foco: lo pide `SideView` (T020). No pintarlo en `Player`, `Settings`, `ErrorLog`, `Loading`, `Login` ni `Updating`.
- [X] T023 [US1] Validar la Historia 1 en Windows con `npm run mock` + `npm run dev:windows` siguiendo [quickstart.md](./quickstart.md) §5.1–§5.30, en el orden que indica quickstart §3 (primero las entradas vacías), y corregir lo que falle.

**Punto de control**: el menú lateral funciona en Películas, Series y Canales en directo, en la vista general, en las rejillas y en las pantallas apiladas.

---

## Fase 4: Historia 2 – Buscar en todo desde la lupa del menú superior (Prioridad: P1)

**Objetivo**: menú superior `🔍 Buscar · Todo · Películas · Series · Canales en directo · Ajustes`; la lupa abre un campo en la barra y busca películas y series de todo el catálogo sin cambiar de pestaña; al cerrar, todo queda como estaba.

**Prueba independiente**: en Series, pulsar la lupa, escribir el título de una película, verla en los resultados y, al borrar el texto, volver a Series tal como estaba ([quickstart.md](./quickstart.md) §4).

### Implementación de la Historia 2

- [X] T024 [P] [US2] Separar en `src/app/screens/Search.tsx` el cuerpo de resultados en un componente exportado `SearchResults({ query, kinds, categoryId })` (filas por tipo en la búsqueda general, rejilla en la acotada, mensaje "No se han encontrado resultados" de siempre) y un hook `useDebounced(value, 300)` (research D-14). La pantalla `Search` ("Buscar en…") los usa y se comporta igual que hoy (FR-009). Eliminar la prop `embedded`.
- [X] T025 [US2] Cambiar el menú superior en `src/app/screens/Home.tsx` (FR-002, FR-003): quitar `'search'` de las pestañas y la línea `current === 'search' ? <Search embedded />`; orden de la zona `home-tabs`: botón "🔍" + `t('tabs.search')` primero, luego Todo, Películas, Series, Canales en directo y Ajustes; la pestaña activa sigue marcada con `is-active` también con la búsqueda abierta; ← en 🔍 no hace nada. Dejar el tipo de la pestaña en `Tab` (quitar `| 'search'`).
- [X] T026 [US2] Añadir el campo de la lupa en `src/app/screens/Home.tsx` (research D-06, FR-004): estado local `searchOpen` y `restoreFocus`; al pulsar 🔍, guardar `restoreFocus = spatial.previous()` (si es `null`, o si su zona es `side-menu`, `home-tabs`, `global-search` o `back-button`, usar `{ zoneId: 'home-tabs', row: 0, col: 0 }`, el botón 🔍), sustituir el botón por un `TextInput` (zona `global-search`, textos `search.field` y `search.placeholder`) colocado en el DOM **después** de `home-tabs` y a la izquierda con `order` de flexbox, y darle el foco; cada cambio de texto guarda `query` con `router.updateParams`. Teclas del campo según [contracts/navegacion.md](./contracts/navegacion.md) §5: OK sin escribir abre la escritura (lo hace ya `TextInput`); ↓, o OK escribiendo, bajan a los resultados (lo hace ya `keys.ts`).
- [X] T027 [US2] Mostrar los resultados en `src/app/screens/Home.tsx` (FR-005, FR-006, FR-008, Edge Cases): mientras `query` ≠ '' (tras `useDebounced`), envolver el contenido de la pestaña en un bloque con `display: none` (**sigue montado**), **no pintar** `<SideMenu>` (se desmonta y su manejador de teclas deja de actuar) ni la clase `has-side`, y pintar `SearchResults({ query, kinds: ['movie', 'series'] })`. Pulsar cualquier pestaña cierra la búsqueda (`searchOpen: false`, `query: ''`).
- [X] T028 [US2] Cerrar la búsqueda en `src/app/screens/Home.tsx` (FR-007, SC-005, data-model §4): al pulsar Atrás (también en el campo, que ahora llega a los manejadores gracias a T014) o al borrar todo el texto si antes había alguno → `searchOpen: false`, `query: ''` y `spatial.requestFocus(restoreFocus)`. Con `searchOpen` y `query` vacío, Atrás solo cierra el campo y devuelve el foco. El manejador de Atrás de la búsqueda tiene preferencia sobre el de "volver a la vista general" de T021. Al volver con Atrás desde una ficha abierta desde los resultados, `query` se recupera de los parámetros y los resultados siguen ahí (research D-15).
- [X] T029 [P] [US2] Añadir en `src/styles/app.css` los estilos del botón 🔍 y del campo de la lupa dentro de la barra superior (mismo alto que las pestañas, sin mover las demás), solo con flexbox y márgenes.
- [X] T030 [US2] Validar la Historia 2 en Windows siguiendo [quickstart.md](./quickstart.md) §4.1–§4.9 y corregir lo que falle.

**Punto de control**: Historias 1 y 2 funcionan juntas y por separado.

---

## Fase 5: Historia 3 – Menú lateral de la pestaña Todo (Prioridad: P2)

**Objetivo**: en Todo, el menú lateral solo tiene Favoritos y Seguir viendo, con el contenido de todas las pestañas juntas.

**Prueba independiente**: con una película, una serie y un canal en Favoritos, elegir "Favoritos" en el menú lateral de Todo y ver los tres juntos en la rejilla ([quickstart.md](./quickstart.md) §6).

### Implementación de la Historia 3

- [X] T031 [US3] Comprobar y ajustar `SideView` en `src/app/screens/Home.tsx` para la pestaña `all` (FR-011, SC-006): Favoritos mezcla películas, series y canales en la misma rejilla, del más reciente al más antiguo (`favoritesFor('all', …)`), y al elegir un canal se abre como hoy desde cualquier fila (`openItem`); Seguir viendo mezcla películas y episodios con barra de progreso (`continueFor('all', …)`). No pintar `ChannelPanel` en Todo.
- [X] T032 [US3] Comprobar en `src/app/screens/Home.tsx` que la vista general de Todo sin entrada elegida mantiene sus filas de siempre ("Seguir viendo", "Favoritos", "Películas añadidas recientemente", "Series añadidas recientemente", "Canales en directo") y que ← desde la primera columna lleva al menú lateral con el foco en la primera entrada (♥), porque Todo no tiene categorías (research D-04).
- [X] T033 [US3] Validar la Historia 3 siguiendo [quickstart.md](./quickstart.md) §6.1–§6.4.

**Punto de control**: Todo tiene su menú lateral propio.

---

## Fase 6: Historia 4 – Logos de plataformas en las categorías de Series (Prioridad: P3)

**Objetivo**: las categorías de Series que mencionan una plataforma conocida muestran su logo oficial en el menú lateral.

**Prueba independiente**: con la categoría "Series Netflix" (o "ES | Netflix"), abrir Series y ver el logo de Netflix en el menú cerrado ([quickstart.md](./quickstart.md) §7).

### Implementación de la Historia 4

- [X] T034 [US4] Conseguir los 10 logos **oficiales** (decisión del usuario, research D-09) y guardarlos en `assets/platforms/<id>.svg` (o `<id>.png` de al menos 144×144 si no hay SVG limpio) con los ids `netflix, hbomax, disney, prime, appletv, movistar, skyshowtime, paramount, filmin, atresplayer`. Fuente: kit de prensa de la marca o Wikimedia Commons. Abrir y revisar cada fichero antes de incluirlo. **Si alguno no se puede incluir (no hay fichero oficial o la licencia no lo permite), parar y avisar al usuario; no sustituirlo por otra cosa sin preguntar** (plan, Riesgos).
- [X] T035 [US4] Crear `assets/platforms/LEEME.md` con, para cada logo: plataforma, fichero, de dónde sale (enlace) y licencia o aviso de marca (depende de T034).
- [X] T036 [P] [US4] Añadir `loader: { '.svg': 'dataurl', '.png': 'dataurl' }` a la configuración de esbuild en `tools/build.mjs`, y declarar los módulos `*.svg` y `*.png` (exportan un `string`) en `src/globals.d.ts`.
- [X] T037 [US4] Crear `src/app/components/platform-logos.ts`: importar cada fichero de `assets/platforms/` y exportar `PLATFORM_LOGOS: Record<PlatformId, string>`, de forma que `npm run typecheck` falle si falta el logo de algún id de `KNOWN_PLATFORMS` y `npm run build` falle si falta algún fichero (depende de T034 y T036).
- [X] T038 [US4] En `src/app/components/SideMenu.tsx`, pintar el distintivo `logo` con `<img src={PLATFORM_LOGOS[platform]}>` en lugar de la abreviatura provisional de T017; y en `src/styles/app.css`, la caja de 72×72 con `object-fit: contain` sobre un fondo claro redondeado, para que los logos oscuros se vean sobre el fondo oscuro (research D-09). Con el menú abierto, el logo va acompañado del nombre completo de la categoría (US4-3).
- [X] T039 [US4] Validar la Historia 4 siguiendo [quickstart.md](./quickstart.md) §7.1–§7.4.

**Punto de control**: todas las historias funcionan por separado.

---

## Fase 7: Remate y comprobaciones transversales

**Objetivo**: Favoritos en toda la app, comprobaciones automáticas y validación final en Windows y en la TV.

- [X] T040 [P] Buscar en `src/` y `src/core/i18n/` cualquier texto visible que aún diga "Mi lista" o "My list" y cambiarlo a "Favoritos" / "Favorites" (FR-029); comprobar que las claves y la clave de almacenamiento `mylist` siguen igual (SC-009).
- [X] T041 [P] Buscar en `src/` restos de la pestaña `search` y de la prop `embedded` (`Home.tsx`, `Search.tsx`, `App.tsx`) y eliminarlos.
- [X] T042 Ejecutar `npm test`, `npm run typecheck` y `npm run build` ([quickstart.md](./quickstart.md) §2): todo en verde.
- [ ] T043 Validación completa en Windows usando solo la app: [quickstart.md](./quickstart.md) §4–§8, en el orden que indica quickstart §3 (primero las entradas vacías) (incluidas §8.1–§8.4: Favoritos, instalación encima de la versión anterior con datos en "Mi lista", inglés en menú superior, menú lateral y mensajes de vacío, y menú lateral actualizado tras "Actualizar contenido").
- [ ] T044 Validación en la TV con el mando (`npm run package:webos` + `npm run install:webos`): [quickstart.md](./quickstart.md) §4, §5, §6 y §7 completas (FR-030); las filas §5.25–§5.28, con el puntero del mando. Comprobar en especial que en Chromium 53 el foco no salta a contenido oculto durante la búsqueda (§4.5), que los logos de §7 se pintan nítidos y centrados en su caja clara y que el menú lateral no va lento con más de 30 categorías; si va lento, pintar solo las entradas visibles (plan, Riesgos). Si el teclado virtual de webOS se queda con la primera pulsación de Atrás, anotarlo en `specs/003-mytv-side-menu/quickstart.md` §4.6.
- [X] T045 Revisar la feature contra los cinco principios de `.specify/memory/constitution.md` y la tabla "Comprobación de la constitución" de [plan.md](./plan.md): sin dependencias nuevas, textos ES/EN, nada fuera de la spec, validable por una persona no técnica y sin datos nuevos del usuario.

---

## Dependencias y orden de ejecución

### Dependencias entre fases

- **Preparación (Fase 1)**: sin dependencias.
- **Base (Fase 2)**: depende de la Fase 1. **Bloquea todas las historias.**
- **Historias (Fases 3–6)**: dependen de la Fase 2.
  - US1 y US2 (las dos P1) son independientes entre sí; las dos tocan `src/app/screens/Home.tsx`, así que conviene hacerlas una detrás de otra (US1 → US2).
  - US3 depende de `SideView` y `SideMenu` (T017, T020, T021) de US1.
  - US4 depende de `SideMenu` (T017) de US1.
- **Remate (Fase 7)**: depende de las historias que se quieran entregar.

### Dependencias dentro de la Fase 2

- T003 antes de T004–T007 (las pruebas primero, y deben fallar).
- T004 → T005 → T006 → T007 (mismo fichero).
- T010 → T011 → T012 (mismo fichero); T013 depende de T010.
- T015 depende de T004 (tipo `Tab`).
- T008, T009 y T014 son independientes y se pueden hacer en paralelo.

### Dependencias dentro de las historias

- **US1**: T016 en paralelo con T017; T017 → T018 → T019 (mismo fichero); T020 → T021 (mismo fichero); T022 depende de T009, T013, T017 y T018; T023 al final.
- **US2**: T024 y T029 en paralelo; T025 → T026 → T027 → T028 (mismo fichero); T026 depende de T012 (`previous()`); T028 depende de T014; T030 al final.
- **US3**: T031 → T032 → T033.
- **US4**: T034 → T035; T036 en paralelo con T034; T037 depende de T034 y T036; T038 depende de T037; T039 al final.

### Oportunidades de trabajo en paralelo

- Fase 1: T002 en paralelo con T001.
- Fase 2: T003, T008, T009 y T014 a la vez; después, la lógica (T004–T007) en paralelo con spatial/useZone (T010–T013).
- US1: los estilos (T016) en paralelo con el componente (T017).
- US2: `SearchResults` (T024) y estilos (T029) en paralelo con el inicio del menú superior.
- US4: el loader de esbuild (T036) en paralelo con la búsqueda de logos (T034); toda US4 puede avanzar en paralelo con US2 y US3 una vez terminada T017.
- Remate: T040 y T041 en paralelo.

---

## Ejemplo en paralelo: Fase 2 (Base)

```text
Tarea: "T003 Crear tests/unit/side-menu.test.ts con las tablas de contracts/menu-lateral-logica.md"
Tarea: "T008 Textos ES/EN en src/core/i18n/es.json y en.json"
Tarea: "T009 root() y popToRoot() en src/app/nav/router.ts"
Tarea: "T014 Atrás en campos de texto en src/app/nav/keys.ts"
```

## Ejemplo en paralelo: Historia 1

```text
Tarea: "T016 Estilos del menú lateral y has-side en src/styles/app.css"
Tarea: "T017 Componente SideMenu en src/app/components/SideMenu.tsx"
```

## Ejemplo en paralelo: Historia 4 (junto a US2)

```text
Tarea: "T034 Conseguir los 10 logos oficiales en assets/platforms/"
Tarea: "T036 Loader dataurl en tools/build.mjs y módulos en src/globals.d.ts"
Tarea: "T024 SearchResults y useDebounced en src/app/screens/Search.tsx"   # US2
```

---

## Estrategia de implementación

### Primero el MVP (solo la Historia 1)

1. Fase 1: Preparación.
2. Fase 2: Base (**crítica**, bloquea todo).
3. Fase 3: Historia 1.
4. **PARAR Y VALIDAR**: [quickstart.md](./quickstart.md) §5 en Windows.
5. El menú lateral ya aporta valor aunque el menú superior siga con la pestaña "Buscar" de antes.

### Entrega por partes

1. Preparación + Base → base lista.
2. + Historia 1 → validar §5 → MVP.
3. + Historia 2 → validar §4 → nuevo menú superior con lupa.
4. + Historia 3 → validar §6.
5. + Historia 4 → validar §7 (requiere tener los logos revisados).
6. Remate → validación completa en Windows y en la TV.

Cada historia añade valor sin romper las anteriores.

---

## Notas

- [P] = ficheros distintos, sin dependencias pendientes.
- La etiqueta [USx] enlaza cada tarea con su historia.
- Hacer commit tras cada tarea o grupo lógico.
- Parar en cualquier punto de control para validar la historia.
- No añadir nada fuera de la spec (Principio III): ni reordenar u ocultar categorías, ni tocar fichas, reproductor o Ajustes, ni meter canales en la lupa.
