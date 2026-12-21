---

description: "Lista de tareas de la feature 007: ordenar el contenido, canales favoritos desde el panel y título en el reproductor"
---

# Tareas: MyTv – Ordenar el contenido, canales favoritos a mano y título en el reproductor

**Entrada**: documentos de diseño de `/specs/007-orden-favoritos-titulo/`

**Requisitos previos**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Pruebas**: se incluyen las que pide el plan (research D-15): Vitest para el orden, el año, el título del episodio, la valoración, el mapeo del proveedor y el borrado de la preferencia (casos S-, P- y tablas de [contracts/orden.md](./contracts/orden.md)). Las pantallas se validan usando la app con [quickstart.md](./quickstart.md) (Principio IV).

**Organización**: por historia de usuario, en el orden del plan. La base común (Fase 2) va antes que todas. US2 y US3 no dependen de US1. US1 y US3 tocan `Home.tsx` (`SideView`), así que no se hacen a la vez.

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: se puede hacer a la vez que las demás tareas [P] de su bloque, porque toca ficheros distintos. La única excepción es `src/styles/app.css` (ver las reglas de abajo). Si antes hace falta terminar otra tarea, lo dice la propia tarea.
- **[US1…US3]**: historia de usuario a la que pertenece la tarea.
- **👤**: necesita al propietario (la TV, la cuenta de IPTV o una decisión). No se puede dar por hecha sin esa persona.

## Convención de rutas

Lógica en `src/core/`, componentes en `src/app/components/`, pantallas en `src/app/screens/`, reproductor en `src/app/player/`, estilos en `src/styles/app.css`, textos en `src/core/i18n/`, pruebas en `tests/unit/`, proveedor simulado en `tools/mock-data/`. No se toca nada de `service/`, `webos/`, `windows/` ni `src/platform/`.

## Reglas que valen para todas las tareas

- **Chromium 53 (TV)**: `Array.prototype.sort` no es estable; sin CSS Grid, `gap` ni `sticky`; no usar `localeCompare` ni `Intl.Collator` para ordenar; sin `Object.entries`, `Object.values`, `padStart`, `Array.flat` ni `Promise.finally` fuera de lo que ya cubre `src/polyfills.ts`.
- **Lo guardado solo se amplía** (spec 006): una clave nueva (`mytv.v1.sort.<perfil>`) y un campo opcional (`CatalogItem.year`). Nada más cambia de formato.
- **Textos**: siempre con `t(...)`, en `es.json` y `en.json` a la vez. La prueba de paridad de `tests/unit/i18n.test.ts` lo vigila.
- **Estilos compartidos**: T016 (diálogo en columna), T018 (valoración en las tarjetas) y T026 (título del reproductor) cambian `src/styles/app.css`. Cada una añade su propio bloque al final del fichero, con un comentario de cabecera (`/* 007 · … */`), y no cambia reglas que ya existen. Si se hacen a la vez, los bloques se juntan a mano.
- **Sin alcance fantasma** (Principio III): no limpiar etiquetas como "1080p" de los nombres, no ordenar canales, Favoritos ni Seguir viendo, no añadir filtros ni atajos del mando.
- **Privacidad**: nada del proveedor real (nombres, direcciones, credenciales de `.env.local`) en el repositorio. El catálogo simulado usa títulos inventados o genéricos.
- **En PowerShell** se escribe `npm.cmd` y `npx.cmd`.

---

## Fase 1: Preparación

**Objetivo**: partir de una base conocida.

- [X] T001 Ejecutar `npm test`, `npm run typecheck` y `npm run build` sin cambios en el código y apuntar en esta tarea cuántas pruebas pasan (línea base). **Línea base: 573 pruebas en 41 ficheros; typecheck y build en verde.**

---

## Fase 2: Base común (bloquea todas las historias)

**Objetivo**: la lógica pura, los textos, el año en el catálogo, el borrado de la preferencia y los datos simulados que usan las tres historias.

**⚠️ Ninguna historia empieza hasta terminar esta fase.**

### Datos y lógica

- [X] T002 Añadir a `CatalogItem` en `src/core/types.ts` el campo opcional `year?: number` con su comentario: "Año de estreno según un campo del catálogo del proveedor. Solo películas y series. Ausente si el proveedor no lo da o no es válido" (data-model §2).
- [X] T003 [P] Leer el año del catálogo en `src/core/xtream.ts` (depende de T002), con una función auxiliar común a los dos mapeos:
  - `mapSeries`: de `releaseDate`, y si no de `releasedate` o `year`.
  - `mapMovies`: de `year`, y si no de `releasedate` o `releaseDate`.
  - **Validación** (data-model §2): el valor puede ser texto o número, así que se pasa por `String(...)` antes de validar; el año son las cuatro primeras cifras seguidas del texto; vale si es 1900 o posterior. Si no hay campo, está vacío, es `null` o no es válido (por ejemplo `"0000-00-00"`), el campo `year` **no aparece** en el objeto (ni siquiera como `undefined`).
- [X] T004 [P] Crear `src/core/sort.ts` (depende de T002) con exactamente la interfaz de [contracts/orden.md](./contracts/orden.md) §1:
  - `export type SortOrder = 'default' | 'rating' | 'year-asc' | 'year-desc' | 'name'`.
  - `SORT_ORDERS = ['rating', 'year-asc', 'year-desc', 'name', 'default']` (orden en que se muestran).
  - `yearFromName(name, currentYear = año del dispositivo)`: el **último** grupo de exactamente 4 cifras que no forme parte de un número más largo (sin dígito justo antes ni justo después) y esté entre 1900 y `currentYear`; si no hay, `null`.
  - `releaseYear(item, currentYear?)`: `item.year` si existe; si no, `yearFromName(item.name)`; si no, `null`.
  - `sortItems(items, order, currentYear?)`: devuelve siempre una lista nueva y no modifica `items`. `'default'` devuelve una copia en el mismo orden sin ordenar nada.
    - Para el resto, calcular **una vez por título** la clave (valoración o año, `search` y posición de entrada) en un array auxiliar, ordenar ese array y devolver los títulos (research D-04).
    - Reglas de la tabla "Reglas de `sortItems`": `rating` de mayor a menor, con `rating` `null` o ≤ 0 al final; `year-asc` / `year-desc` por `releaseYear`, con `null` al final **en los dos sentidos**; `name` por `search` A→Z.
    - Desempate: `search` comparado carácter a carácter con `<` y `>`, y después la posición de entrada (el `sort` de Chromium 53 no es estable). En `name`, directamente la posición.
  - `getSortOrder(profileId)` / `setSortOrder(profileId, order)` con `getJson` / `setJson` de `src/core/storage.ts` y la clave `'sort.' + profileId` (queda como `mytv.v1.sort.<perfil>`). Valor en JSON: uno de los cinco textos. Si falta o no es uno de los cinco (otro texto, un número…), `getSortOrder` devuelve `'default'`. Elegir `'default'` guarda `"default"`, no borra la clave.
- [X] T005 [P] Añadir textos y `formatRating` en `src/core/i18n/`:
  - En `es.json` y `en.json`, las 8 claves de [contracts/pantallas.md](./contracts/pantallas.md) §5: `sort.button` ("Orden: {orden}" / "Sort: {orden}"), `sort.title` ("Ordenar por" / "Sort by"), `sort.rating`, `sort.yearAsc`, `sort.yearDesc`, `sort.name`, `sort.default` y `player.episodeCode` ("T{t} E{e}" / "S{t} E{e}"), con los textos exactos de la tabla.
  - En `index.ts`, `export function formatRating(rating: number): string`: "★ " + el número redondeado a un decimal, con coma en español y punto en inglés ("★ 7,0", "★ 8,1", "★ 10.0"). Sin `toLocaleString` (Chromium 53): `toFixed(1)` y cambiar el punto por coma en español.
- [X] T006 Crear `src/core/now-playing.ts` (depende de T005) con la interfaz de [contracts/orden.md](./contracts/orden.md) §4:
  - `episodeTitle(raw)` según research D-11: si hay un código `S<n>E<n>` o `S<n> E<n>` (sin distinguir mayúsculas), quedarse con lo que sigue; quitar del principio `-`, `–`, `:`, `·`, `.` y espacios, y del final las etiquetas entre corchetes (`[1080p WEB-DL]`) y espacios; si queda vacío o solo "Episodio <n>" / "Episode <n>", `null`. Sin código, `raw` recortado tal cual (vacío → `null`).
  - `nowPlayingTitle(p)`: película → `title` o `''`; episodio → `''` si falta `seriesTitle` o `episode`; si no, `seriesTitle + ' · ' + t('player.episodeCode', { t: season, e: number })` y, si `episodeTitle(episode.title)` no es `null`, `' · ' + título`.

### Borrado de la preferencia (Principio V)

- [X] T007 [P] En `signOutLocal` de `src/core/account-store.ts`, añadir `removeByPrefix('sort.')` junto a `removeByPrefix('lists.')`, y actualizar el comentario de la función para que diga que también se borra el orden elegido.
- [X] T008 [P] En `removeProfile` de `src/core/profiles.ts`, borrar la clave del orden del perfil eliminado (`remove('sort.' + id)` de `src/core/storage.ts`) después de borrarlo en el servicio.

### Pruebas de la base común

- [X] T009 [P] Crear `tests/unit/sort.test.ts` (depende de T004) con `currentYear = 2026`: los casos S-01 a S-11, la tabla completa de `yearFromName` y P-01 a P-04 de [contracts/orden.md](./contracts/orden.md) §1. En S-09, comprobar con una copia que `items` no cambia tras **cada** orden. S-11: 30 000 títulos generados, cada orden por debajo de 300 ms en el ordenador (orientativo). Los títulos de prueba necesitan `search` en minúsculas y sin tildes, como lo genera el catálogo.
- [X] T010 [P] Crear `tests/unit/now-playing.test.ts` (depende de T006) con las dos tablas de [contracts/orden.md](./contracts/orden.md) §4: los 10 casos de `episodeTitle` y los 6 de `nowPlayingTitle` (el último, con el idioma en inglés, y devolver el idioma a español al terminar).
- [X] T011 [P] Ampliar `tests/unit/xtream-mapping.test.ts` (depende de T003) con los 6 casos de [contracts/orden.md](./contracts/orden.md) §2: serie con `releaseDate: "2023-05-14"` → 2023; `""`, `null` o sin el campo → sin `year`; `"0000-00-00"` → sin `year`; película con solo `name` y `added` → sin `year`; película con `year: "1999"` → 1999; película con `year: 1999` (número) → 1999.
- [X] T012 [P] Ampliar `tests/unit/i18n.test.ts` (depende de T005) con los 4 casos de `formatRating` de [contracts/orden.md](./contracts/orden.md) §3, en los dos idiomas. Comprobar que la prueba de paridad ya cubre las 8 claves nuevas.
- [X] T013 [P] Ampliar `tests/unit/account-store.test.ts` (depende de T004 y T007) con P-05: tras `setSortOrder` en dos perfiles y `signOutLocal()`, `keysWithPrefix('sort.')` está vacío. Y en `tests/unit/profiles.test.ts` (depende de T008): tras `removeProfile('p1')`, `getSortOrder('p1')` vuelve a `'default'` y el de otro perfil sigue igual.

### Proveedor simulado

- [X] T014 [P] Ampliar `tools/mock-data/catalog.json` con los casos de [quickstart.md](./quickstart.md) §2, con títulos inventados (sin nada del proveedor real):
  - **Anotado al implementar**: el servidor simulado (`tools/mock-xtream.mjs`) quita `releasedate` de `get_vod_streams`, como el proveedor real, para que el año de las películas salga del nombre; `get_vod_info` sigue dándolo.
  - una saga de 5 o más películas con el año en el nombre ("… (2001) 1080p"), guardadas desordenadas, con una copia repetida del mismo año;
  - películas "1917 - 2019", "2012 (2009)_1080p_x264", "Blade Runner 2049" y una sin año;
  - películas y series con valoración con decimales, 0, vacía y `null`;
  - series con `releaseDate` en la lista (`get_series`), una de ellas con un año distinto en el nombre;
  - episodios con los formatos reales: "Serie - S01E02 - Título [1080p]", "Serie S01E03" y "Serie - S01E04 - Episodio 4".
  - Antes, revisar cómo sirve `npm run mock` estos datos (`tools/`) para respetar su estructura.
- [X] T015 Ejecutar `npm test` y `npm run typecheck`: todo en verde, con las pruebas nuevas.

**Punto de control**: la lógica está probada y el proveedor simulado tiene los casos. Las historias pueden empezar.

---

## Fase 3: Historia 1 – Ordenar películas y series (P1) 🎯 MVP

**Objetivo**: un desplegable de orden en categorías y búsquedas de películas y series, recordado por perfil, y la valoración en todas las tarjetas.

**Prueba independiente**: buscar "Harry Potter" (o la saga simulada en local), elegir "Fecha: más antigua primero" y ver la saga en orden de estreno; después, en una categoría de Series, elegir "Valoración" y ver las mejor valoradas arriba.

### Componentes

- [X] T016 [US1] Añadir a `src/app/components/Dialog.tsx` la variante en columna ([contracts/pantallas.md](./contracts/pantallas.md) §1):
  - `DialogSpec.layout?: 'row' | 'column'`, por defecto `'row'`: los cuadros que ya existen no cambian.
  - En `'column'`, los botones van uno debajo de otro y se navega con ↑ / ↓ sin dar la vuelta; ← / → no hacen nada. `initialFocus` (que ya existe) pone el foco en la opción activa. Atrás / Esc y el ratón, como hoy.
  - Estilo en `src/styles/app.css` (una clase para la variante, sin `gap` ni Grid): botones a lo ancho del cuadro, texto alineado a la izquierda.
- [X] T017 [US1] Crear `src/app/components/SortButton.tsx` (depende de T004, T005 y T016):
  - **Anotado al implementar**: `useSortOrder` avisa a todas las pantallas montadas a la vez (p. ej. la categoría y la lupa) para que compartan el orden del perfil; `sortButtonSpec` es el botón como `ButtonSpec`, que usa `Category`.
  - Un hook `useSortOrder()` que lee `getSortOrder(getCurrentProfile())` (perfil de `src/core/account-store.ts`; sin perfil, `'default'`) y devuelve `[orden, elegir]`. `elegir(o)` no hace nada si `o` es el orden activo; si no, llama a `setSortOrder` y actualiza el estado.
  - El componente `SortButton({ id, order, onChange })`: un botón de `Buttons.tsx` con el texto `t('sort.button', { orden: <texto de la opción activa> })`.
  - Al pulsarlo (OK, Intro o clic), abre el cuadro en columna: mensaje `t('sort.title')`, una opción por cada `SORT_ORDERS` en ese orden, con `'✓ '` delante de la activa, `initialFocus` en la activa. OK en una opción llama a `onChange(o)` y cierra. Atrás / Esc cierra sin cambiar nada.
  - Al cerrarse, el foco vuelve al botón del desplegable (research D-08).
  - Una tabla `SortOrder → clave de texto` (`rating` → `sort.rating`, `year-asc` → `sort.yearAsc`, `year-desc` → `sort.yearDesc`, `name` → `sort.name`, `default` → `sort.default`).
- [X] T018 [P] [US1] Valoración en las tarjetas en `src/app/components/Card.tsx` y `src/styles/app.css` ([contracts/pantallas.md](./contracts/pantallas.md) §2, data-model §3):
  - `CardData.rating?: number`, con su comentario: "solo en películas y series, y solo si la valoración del catálogo es mayor que 0 (FR-012a)".
  - `itemToCard(item)` lo rellena desde `item.rating` solo si el tipo es película o serie y `rating > 0`. Las tarjetas de canales nunca lo llevan.
  - La línea del nombre pasa a ser una fila flexible: el nombre con `min-width: 0` y "…", y a su derecha `formatRating(rating)` con `flex: none` y un margen izquierdo (sin `gap`). Sin valoración, el nombre ocupa toda la línea como hoy. El año no se muestra (FR-012b).
- [X] T019 [US1] En `progressCard` de `src/app/screens/Home.tsx` (depende de T018), rellenar `rating` desde la película o la serie del catálogo (`getItem`), con la misma regla (> 0). Revisar si `src/app/screens/` tiene otras tarjetas de película o serie que no pasen por `itemToCard` y aplicar lo mismo.
  - **Anotado al implementar**: `progressCard` era la única tarjeta que no pasaba por `itemToCard`; las dos usan ahora `cardRating` (en `Card.tsx`).

### Pantallas

- [X] T020 [US1] Desplegable en `src/app/screens/Category.tsx` ("Ver más", depende de T017):
  - **Anotado al implementar**: el botón de orden va en la misma zona de botones que "Buscar en esta categoría" (una sola fila, → pasa de uno a otro) y no en una zona aparte, para que el foco no salte de lado a lado al pulsar ↓.
  - Solo si la categoría es de películas o series (no en Canales).
  - El `SortButton` en la misma fila que "Buscar en esta categoría", detrás de él.
  - La lista que se pinta es `useMemo(() => sortItems(items, orden), [items, orden])`: mover el foco no vuelve a ordenar.
  - La rejilla lleva `key` con el orden para que, al cambiarlo, se vea desde el primer título; el foco se queda en el botón.
  - ↓ desde el botón baja a la lista y ↑ desde la primera fila sube a él.
- [X] T021 [US1] Desplegable en `SideView` de `src/app/screens/Home.tsx` (depende de T017 y T019):
  - Solo para una categoría (`side` que empieza por `cat:`) de Películas o Series. No en `fav`, `continue` ni en la pestaña Canales ni en Todo (FR-002).
  - El `SortButton` en una fila propia entre el título (`side-view-title`) y la rejilla.
  - `items` ordenados con `useMemo` y `sortItems`; la rejilla con `key` que incluya el orden. Con la lista vacía o de un título, el botón se ve igual.
  - Revisar que el foco inicial al entrar desde el menú lateral (`sideFocus`) sigue yendo a la rejilla.
- [X] T022 [US1] Desplegable en `SearchResults` de `src/app/screens/Search.tsx` (depende de T017):
  - **Anotado al implementar**: con la barra de orden, `.screen-search` compacta su título y el margen del campo (bloque `007` de `app.css`) para que la rejilla de 800 px no quede cortada abajo. Comprobarlo en 3.16.
  - Aparece en cuanto hay texto aplicado, aunque no haya resultados (no aparece y desaparece al escribir). Sin texto, no.
  - Solo si la búsqueda es de películas o series: la general (lupa del menú superior) y "Buscar en Películas", "Buscar en Series" o "Buscar en esta categoría" de Películas o Series. No en "Buscar en Canales".
  - Debajo del campo de texto, encima de los resultados.
  - En la búsqueda general, ordenar cada grupo (películas y series) por separado, **después** de separarlos como hoy (FR-009). Los canales de la búsqueda general, si los hay, no se ordenan.
  - `useMemo` con dependencias en resultados, orden y texto; `key` con el orden en las filas o la rejilla.
- [X] T023 [US1] Ejecutar `npm test`, `npm run typecheck` y `npm run build`, y revisar un cuadro de confirmación de los que ya existen (por ejemplo, salir del reproductor o cerrar sesión) para comprobar que la variante en columna no ha cambiado nada.

### Validación

- [ ] T024 [US1] Validar en local con el proveedor simulado (`npm run mock`, `npm run service:dev`, `npm run dev:windows`) [quickstart.md](./quickstart.md) §3, puntos 3.1 a 3.16, con teclado y con ratón. Corregir lo que falle antes de seguir.
- [ ] T025 [US1] 👤 🚦 **PUERTA**: empaquetar e instalar en la TV (`npm run package:webos`, `npm run install:webos`), hacer Ajustes → Actualizar contenido y rellenar la tabla "Rapidez en la TV (SC-003)" de [quickstart.md](./quickstart.md) §3 con el proveedor real (categoría más grande y búsqueda "a"). Si algún cambio pasa de 2 s o la app se queda colgada, aplicar la alternativa de research D-04 (ordenar en trozos sin bloquear la pantalla) antes de dar la historia por buena. Repetir 3.4 (SC-001) y 3.7 (SC-002) en la TV.

**Punto de control**: US1 funciona y se puede entregar sola (MVP).

---

## Fase 4: Historia 2 – Ver qué estoy reproduciendo (P2)

**Objetivo**: el nombre de la película, o la serie con temporada, capítulo y título del episodio, arriba a la izquierda junto a los controles.

**Prueba independiente**: reproducir una película, pulsar una tecla y leer su nombre bajo "← Atrás"; repetir con un episodio y con el paso al siguiente episodio.

- [X] T026 [P] [US2] En `src/app/player/Controls.tsx` y `src/styles/app.css` ([contracts/pantallas.md](./contracts/pantallas.md) §3):
  - `ControlsTopProps.title?: string`.
  - Si `title` no está vacío, una línea de texto **debajo** de los botones de `ControlsTop` (no entre ellos: `player-top` sigue siendo una sola zona de `Buttons`), alineada a la izquierda con "← Atrás", no enfocable, que ocupa el ancho de la franja, en una línea y cortada con "…" (`white-space: nowrap`, `overflow: hidden`, `text-overflow: ellipsis`).
  - No cambia el sitio ni el tamaño de "← Atrás" ni de "Audio y subtítulos" (FR-016). Si `title` está vacío, no se pinta nada.
- [X] T027 [US2] En `src/app/screens/Player.tsx` (depende de T006 y T026), pasar a `ControlsTop` `title={nowPlayingTitle(...)}` calculado en cada repintado:
  - película: `{ kind: 'movie', title: params.title }`;
  - episodio: `{ kind: 'episode', seriesTitle: params.seriesTitle, episode }`, con el estado `episode` de `Player.tsx`, no con `episodeRef.current`. `playNextEpisode` actualiza los dos a la vez, con el botón o con la cuenta atrás, y solo el cambio de estado repinta la pantalla, así que el título cambia al momento (FR-015).
  - No cambiar `contentName()` ni la banda del directo (FR-017). `ControlsTop` ya solo se pinta con los controles visibles, sin la ventana de pistas y fuera de la cuenta atrás: no tocar esa condición.
- [ ] T028 [US2] Ejecutar `npm run typecheck` y `npm run build` y validar en local [quickstart.md](./quickstart.md) §4, puntos 4.1 a 4.9, con los episodios simulados de T014 (con título, sin título y "Episodio 4").
- [ ] T029 [US2] 👤 En la TV y con el proveedor real, [quickstart.md](./quickstart.md) §4 y SC-005: 5 películas y 5 episodios distintos, y el paso al siguiente episodio con el botón y con la cuenta atrás.

**Punto de control**: US2 funciona sola.

---

## Fase 5: Historia 3 – Marcar un canal como favorito desde su panel (P3)

**Objetivo**: un botón en el panel del canal, delante de "Programación", que añade o quita el canal de Favoritos sin reproducirlo.

**Prueba independiente**: en Canales, seleccionar un canal que no es favorito, pulsar ↑ y OK, abrir "Favoritos" en el menú lateral de Canales y verlo; quitarlo desde el panel y ver que desaparece.

- [X] T030 [US3] En `src/app/components/ChannelPanel.tsx` ([contracts/pantallas.md](./contracts/pantallas.md) §4, research D-12):
  - Nueva prop opcional `onFavoriteChange?: (id: string, isFavorite: boolean) => void`.
  - En la fila `channel-panel-guide`, un botón **delante** de "Programación": `t('detail.removeFromList')` si el canal seleccionado está en la lista `fav` del perfil en uso (la misma comprobación que usa `src/app/screens/ChannelGuide.tsx`), y `t('detail.addToList')` si no.
  - Al pulsarlo: `toggle(perfil, 'live', item.id)` de `src/core/mylist.ts`, repintar el panel (el texto cambia al momento y el foco sigue en el botón), llamar a `onFavoriteChange(item.id, ahoraEsFavorito)` y **no** abrir el reproductor (FR-020).
  - Desactivado si no hay canal seleccionado o no hay perfil en uso.
  - Revisar si `toggle` devuelve una promesa o avisa a la sincronización, y hacerlo igual que en la Guía (mismo almacenamiento y misma sincronización: FR-021).
  - El panel también se usa en `src/app/screens/Category.tsx` y `src/app/screens/Section.tsx`: ahí basta con el botón, sin `onFavoriteChange`. Comprobar que siguen funcionando.
- [X] T031 [US3] En `SideView` de `src/app/screens/Home.tsx` (depende de T030; no a la vez que T021), la selección al quitar un favorito (FR-022a, data-model §5):
  - Guardar la posición del canal enfocado en la rejilla además del canal (`onFocusItem`).
  - Pasar `onFavoriteChange` al `ChannelPanel` solo si `side === 'fav'` y la pestaña es Canales.
  - Al quitar un canal: repintar (la lista se vuelve a leer y ya no lo tiene) y seleccionar en el panel el canal que queda en la misma posición, o el anterior si era el último; que la rejilla tenga esa posición al bajar el foco.
  - Si la lista se queda vacía: el aviso de hoy (`side.emptyFavorites`) y el foco a la pestaña activa del menú superior con `onEmpty()`.
  - Al añadir un canal desde el panel fuera de Favoritos no cambia nada en la vista.
- [ ] T032 [US3] Ejecutar `npm test`, `npm run typecheck` y `npm run build` y validar en local [quickstart.md](./quickstart.md) §5, puntos 5.1 a 5.10 (5.10 con el ratón en Windows).
- [ ] T033 [US3] 👤 En la TV, [quickstart.md](./quickstart.md) §5 con el mando: SC-006 (↑ y OK, 2 pulsaciones, sin que empiece a reproducirse) y la sincronización con Windows de un favorito añadido desde el panel (una sola conexión de IPTV: de dispositivo en dispositivo).

**Punto de control**: las tres historias funcionan cada una por su lado.

---

## Fase 6: Cierre

**Objetivo**: validar el conjunto y dejar la feature lista para publicar.

- [ ] T034 [P] 👤 Con la app en inglés, [quickstart.md](./quickstart.md) §6 (SC-007): 3.2, 3.13, 4.3 y 5.1, en Windows y en la TV. Ningún texto nuevo en español.
- [X] T035 [P] Revisar con `grep` que no queda en `src/` ningún texto nuevo escrito a mano fuera de `t(...)` (salvo `'✓ '`, `'★ '` y `' · '`) y que `tools/mock-data/catalog.json` no tiene nada del proveedor real.
- [ ] T036 👤 [quickstart.md](./quickstart.md) §7: todo en Windows y en la TV; cerrar sesión, volver a entrar y comprobar que el orden es "Orden de siempre" (Principio V).
- [X] T037 Repasar la tabla "Comprobación de la constitución" de [plan.md](./plan.md) contra lo construido y anotar en ella cualquier desviación. Ejecutar por última vez `npm test`, `npm run typecheck` y `npm run build` y apuntar el número de pruebas frente a la línea base de T001. Si todo está bien, cambiar **Status** de `spec.md` a "Terminada (<fecha>)", como en la spec 006.
  - **Cierre (2026-12-21)**: la spec se da por terminada y la 1.3.0 está publicada para Windows y la TV (`v1.3.0`). 631 pruebas frente a las 573 de la línea base; `typecheck` y `build` en verde. Quedan sin hacer las validaciones con la app y en la TV (T024, T025, T028, T029, T032, T033, T034 y T036): se cierra la spec por decisión del propietario, sin haberlas hecho. La rapidez de ordenar en la TV (SC-003, incluida la vista "Ver todo") sigue sin medir.

- [X] T038 [US1] **Añadido a petición del usuario (2026-12-21)**: "Ver todo en Películas" / "Ver todo en Series" en cada pestaña, con todos sus títulos en una rejilla y el desplegable de orden. `allItems(kind)` en `catalog.ts`; `Category` con `all`; botón en `Section.tsx`; texto `section.viewAll` en los dos idiomas. Validar en la TV con la lista completa (unos 24 000 títulos): se suma a la puerta T025.

---

## Dependencias y orden de ejecución

### Entre fases

- **Fase 1** (T001): sin dependencias.
- **Fase 2** (T002–T015): después de la Fase 1. **Bloquea todas las historias.**
- **Fase 3, US1** (T016–T025): después de la Fase 2. Su puerta (T025) es la rapidez en la TV.
- **Fase 4, US2** (T026–T029): después de la Fase 2. Solo usa `now-playing.ts` (T006). Independiente de US1 y US3.
- **Fase 5, US3** (T030–T033): después de la Fase 2. Independiente de US1 y US2, pero T031 y T021 tocan el mismo `SideView` de `Home.tsx`: no a la vez.
- **Fase 6** (T034–T037): cuando estén las historias que se vayan a entregar.

### Dentro de la Fase 2

```text
T002 ──► T003 ──► T011
     └─► T004 ──► T009
             └──► T013 (con T007, T008)
T005 ──► T006 ──► T010
     └─► T012
T007, T008, T014: libres
Todo ──► T015
```

### Dentro de US1

```text
T016 ──► T017 ──► T020
              ├─► T021 (también tras T019)
              └─► T022
T018 ──► T019
T020, T021, T022 ──► T023 ──► T024 ──► T025 🚦
```

### Dentro de US2 y US3

- US2: T026 ──► T027 ──► T028 ──► T029.
- US3: T030 ──► T031 ──► T032 ──► T033.

## Oportunidades de trabajo en paralelo

- **Fase 2**: T003, T004 y T005 a la vez tras T002; T007, T008 y T014 en cualquier momento; las pruebas T009 a T013 a la vez, cada una tras su módulo.
- **US1**: T018 (tarjetas) a la vez que T016–T017 (diálogo y botón). T020 y T022 a la vez (ficheros distintos); T021 después de T019, porque los dos tocan `Home.tsx`.
- **Entre historias**: US2 entera se puede hacer a la vez que US1 o US3 (solo toca `Controls.tsx`, `Player.tsx` y estilos del reproductor). US1 y US3 no a la vez por `Home.tsx`.
- **Pruebas en la TV** (👤): una sola conexión de IPTV, así que T025, T029, T033 y T034 se hacen de uno en uno.

### Ejemplo: Fase 2 en paralelo

```text
Tarea: "T003 Año del catálogo en src/core/xtream.ts"
Tarea: "T004 Módulo de orden en src/core/sort.ts"
Tarea: "T005 Textos y formatRating en src/core/i18n/"
Tarea: "T014 Casos nuevos en tools/mock-data/catalog.json"
```

### Ejemplo: US1 en paralelo

```text
Tarea: "T016 Variante en columna en src/app/components/Dialog.tsx"
Tarea: "T018 Valoración en src/app/components/Card.tsx"
# y, cuando esté T017:
Tarea: "T020 Desplegable en src/app/screens/Category.tsx"
Tarea: "T022 Desplegable en src/app/screens/Search.tsx"
```

## Estrategia de implementación

### Primero el MVP (solo US1)

1. Fase 1 y Fase 2.
2. Fase 3 (US1) hasta la puerta T025 en la TV.
3. **Parar y validar**: si la rapidez no llega, aplicar D-04 antes de seguir.
4. Se puede publicar una versión solo con US1.

### Entrega por partes

1. Base común → US1 (MVP, se puede publicar).
2. US2 → validar → publicar.
3. US3 → validar → publicar.
4. Cierre (Fase 6) con todo junto.

Cada historia añade valor sin romper las anteriores. US2 es la más pequeña: si se quiere algo visible pronto, se puede hacer justo después de la Fase 2, antes que US1.

## Notas

- Cada tarea con 👤 necesita la TV, la cuenta de IPTV real o una decisión del propietario.
- Hacer un commit por tarea o por grupo lógico, en la rama de la feature; nada se sube a GitHub sin el visto bueno del usuario.
- Si una tarea descubre que el código no es como lo describe el plan (por ejemplo, otra pantalla que pinta tarjetas o usa el panel del canal), seguir la intención del contrato y anotarlo en la tarea.
