# Investigación: ordenar el contenido, canales favoritos desde el panel y título en el reproductor

**Feature**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md) · **Fecha**: 2026-12-21

Decisiones técnicas de la Fase 0. Cada una indica qué se elige, por qué y qué se descartó.

Parte del estado actual del proyecto:

- Las películas y las series se guardan ya en el **orden de siempre** ([catalog.ts](../../src/core/catalog.ts), `orderItems`). Las categorías (`getSections`) y la búsqueda (`searchIn`) devuelven los títulos en ese orden.
- Las categorías de Películas y Series se ven en dos sitios: la pantalla "Ver más" ([Category.tsx](../../src/app/screens/Category.tsx)) y la rejilla de una categoría elegida en el menú lateral (`SideView` en [Home.tsx](../../src/app/screens/Home.tsx)).
- Las búsquedas usan siempre `SearchResults` ([Search.tsx](../../src/app/screens/Search.tsx)): desde la lupa del menú superior (general) y desde "Buscar en…" (Películas, Series o una categoría).
- Los favoritos de canales ya existen ([mylist.ts](../../src/core/mylist.ts)) y se marcan desde la Guía ([ChannelGuide.tsx](../../src/app/screens/ChannelGuide.tsx)).

No queda ningún punto marcado como "NEEDS CLARIFICATION".

---

## Lo que se ha medido para este plan (2026-12-21)

Con la cuenta de pruebas de `.env.local`, en modo lectura y desde el ordenador de desarrollo. No se ha guardado nada del proveedor en el repositorio.

### Año de estreno

| Dato | Películas (24 354) | Series (8 978) |
|---|---|---|
| Campos de la lista | `name`, `rating`, `added`, `tmdb_id`… **ninguno con el año** | `releaseDate`, `last_modified`, `rating`, `tmdb_id`… |
| Año en un campo del catálogo | 0 (0 %) | 8 752 (97,5 %), en `releaseDate` |
| Sin campo, pero con año en el nombre | 23 303 (95,7 %) | 74 (0,8 %) |
| Sin año por ninguna vía | 1 051 (4,3 %) | 152 (1,7 %) |
| Campo y nombre con años distintos | — | 47 (manda el campo, FR-005a) |

- Los nombres de las películas llevan el año casi siempre así: `Harry Potter y la piedra filosofal (2001) 1080p`. En 1 222 va sin paréntesis: `Los niños del mar - 2019`.
- 94 nombres llevan más de un año: `1917 - 2019`, `2012 (2009)_1080p_x264`, `Varsovia 1944 (2014)_720p x264`. Con la regla de la spec (el último entre 1900 y el año actual) se acierta en todos los que se han revisado.
- `1080p`, `720p` y `2160p` no se confunden con un año: 1080 y 720 son anteriores a 1900, y 2160 es posterior al año actual.

### Harry Potter (SC-001)

El proveedor tiene las 8 películas de la saga, con el año en el nombre, y también "Regreso a Hogwarts (2022)" y una segunda copia de "El cáliz de fuego (2005) 1080p x265". Por fecha, de la más antigua a la más reciente, salen 2001, 2002, 2004, 2005, 2005, 2007, 2009, 2010 y 2011, y "Regreso a Hogwarts" al final. Las dos de 2005 quedan juntas, por orden alfabético.

### Valoración

| Dato | Películas | Series |
|---|---|---|
| Con valoración mayor que 0 | 22 129 (90,9 %) | 7 686 (85,6 %) |
| Escala | 0–10 | 0–10 |
| Con decimales | **0** | **0** |

El proveedor da números enteros, así que habrá muchos empates. Estos se resuelven por orden alfabético (FR-007).

### Títulos de los episodios (FR-014)

En una muestra de 25 series repartidas por el catálogo (419 episodios), **ningún episodio trae un título limpio**. Todos llevan el código `S01E01` dentro del título:

| Forma | Ejemplo |
|---|---|
| Sin título del episodio | `Trinity (2026) 1080p S01E01` |
| Con título | `Veep 1080p - S01E02 - Yogur helado` |
| Con título y etiquetas | `Copia de Las Voces De Auschwitz - S01E01 - La Persécution [1080p TV h264]` |
| Con un título genérico | `Wataha 720p - S01E01 - Episodio 1` |

Si se muestra tal cual, el reproductor diría "Veep 1080p · T1 E2 · Veep 1080p - S01E02 - Yogur helado". Por eso hace falta [D-11](#d-11--qué-es-el-título-del-episodio).

### Tamaño de las listas y rapidez

| Dato | Películas | Series |
|---|---|---|
| Categorías | 17 | 13 |
| Las más grandes | 8 621, 2 076, 1 968 | 2 519, 2 092, 797 |
| Ordenar toda la lista por nombre en el ordenador | 21–68 ms | 8–17 ms |

La TV es mucho más lenta que el ordenador y su `localeCompare` es el de Chromium 53. La categoría más grande (8 621) y una búsqueda muy general, como "a" (hasta unos 33 000 títulos), son los casos que hay que probar en la TV (SC-003).

---

## D-01 · De dónde sale el año de estreno

- **Decisión**: se aplica la regla de FR-005a tal como está escrita:
  1. Si el catálogo trae un campo con la fecha de estreno, se usa su año. Para las series es `releaseDate`. Para las películas, este proveedor no envía ninguno. Se leen `year`, `releasedate` y `releaseDate` por si otro proveedor sí los envía.
  2. Si no, el último año de cuatro cifras del nombre que esté entre 1900 y el año actual, y que no forme parte de un número más largo.
  3. Si tampoco hay, el título no tiene año.
- **Por qué**: con los datos medidos, se consigue el año del 95,7 % de las películas y del 98,3 % de las series sin abrir la ficha de cada título. Abrir las fichas se descartó en la spec.
- **Alternativas descartadas**:
  - *El primer año del nombre*: falla con `1917 - 2019` y `2012 (2009)`.
  - *Solo el año entre paréntesis*: se pierden los 1 222 nombres con `- 2019`.
  - *Pedir el año a TheMovieDB con `tmdb_id`*: necesita un servicio nuevo y miles de consultas. No hace falta.

## D-02 · Dónde se calcula y se guarda el año

- **Decisión**:
  - Al leer la lista del proveedor (`mapMovies` y `mapSeries` en [xtream.ts](../../src/core/xtream.ts)), el año del campo se guarda en un campo opcional nuevo, `CatalogItem.year`. Solo se guarda si es válido.
  - El año del nombre no se guarda. Se calcula al ordenar, con una función, `releaseYear(item)`.
- **Por qué**:
  - El campo del proveedor solo está disponible al leer la lista, así que tiene que guardarse.
  - El nombre sí está siempre, y calcularlo al ordenar es barato ([D-04](#d-04--que-ordenar-no-cuelgue-la-tv)).
  - El formato guardado solo se amplía (regla de la spec 006, [storage.ts](../../src/core/storage.ts)). Una versión anterior ignora el campo nuevo.
- **Transición**: un catálogo guardado por la versión anterior no tiene `year`. Hasta que se actualice (cada 24 h, o con "Actualizar contenido" en Ajustes), las series usan el año de su nombre, que solo lo lleva el 0,8 %. Las películas no cambian, porque su año ya sale del nombre. No se fuerza ninguna descarga.
- **Alternativa descartada**: *volver a descargar el catálogo al instalar la versión nueva*. Supone más espera y más tráfico por un efecto que dura como mucho un día.

## D-03 · Cómo se ordena

- **Decisión**: un módulo nuevo, `src/core/sort.ts`, con una función pura `sortItems(items, order)`. Devuelve una lista nueva y no toca la original. Reglas (FR-004 a FR-009):

  | Orden | Primero | Al final |
  |---|---|---|
  | `default` (Orden de siempre) | La lista tal como llega, que ya está en el orden de siempre | — |
  | `rating` | Mayor valoración | Sin valoración o con 0 |
  | `year-asc` | Año de estreno más antiguo | Sin año |
  | `year-desc` | Año de estreno más reciente | Sin año |
  | `name` | A → Z | — |

  - **Desempate**, también entre los que van al final: por nombre. Si el nombre coincide, se mantiene el orden en que llegaron.
  - **Comparación de nombres**: se compara el campo `search`, que ya está en minúsculas y sin tildes (Á = A, FR-006), carácter a carácter.
  - **Desempate final explícito**: se usa la posición de entrada. El `sort` de Chromium 53 no es estable en listas de más de 10 elementos, así que no se puede confiar en él.
- **Por qué**: es una sola función sin estado, fácil de probar con Vitest, y la usan igual las categorías y las búsquedas.
- **Alternativas descartadas**:
  - *`localeCompare` o `Intl.Collator` en cada comparación*: en la TV es mucho más lento, y `search` ya resuelve las mayúsculas y las tildes.
  - *Guardar el catálogo ya ordenado de las cinco formas*: multiplica por cinco lo guardado en una TV con poca memoria.

## D-04 · Que ordenar no cuelgue la TV

- **Decisión**:
  - **Claves calculadas una vez.** Antes de ordenar, se calcula la clave de cada título una sola vez (año, valoración y posición) y después se ordena por esas claves. Así la búsqueda del año en el nombre se hace una vez por título y no en cada comparación.
  - **Se ordena solo al cambiar algo.** Cada pantalla guarda el resultado y solo vuelve a ordenar si cambian la lista, el orden o el texto buscado (`useMemo`). Mover el foco por la rejilla no vuelve a ordenar.
  - **"Orden de siempre" no ordena nada**: devuelve la lista tal cual.
- **Por qué**: la peor categoría tiene 8 621 títulos y una búsqueda general puede devolver unos 33 000. SC-003 pide menos de 2 s en la TV.
- **Comprobación**: en la TV, con la categoría más grande y con la búsqueda "a" ([quickstart.md](./quickstart.md) §3).
- **Si no basta**: ordenar en trozos, sin bloquear la pantalla. No se construye mientras no haga falta (Principio I).

## D-05 · Dónde se guarda el orden elegido

- **Decisión**:
  - **Dónde**: una clave por perfil en el almacenamiento del dispositivo, `mytv.v1.sort.<perfil>`, con uno de estos valores: `default`, `rating`, `year-asc`, `year-desc` o `name`. Si falta o el valor no es válido, vale `default` (FR-010).
  - **Cuándo se borra**: al cerrar sesión (`signOutLocal`) y al eliminar el perfil (`removeProfile`).
- **Por qué**: así lo decidió la spec (Assumptions: no se sincroniza). Es lo más simple y sigue la regla de que el formato solo se amplía. Borrarlo con la sesión cumple el Principio V.
- **Alternativas descartadas**:
  - *Dentro de `prefs`*: es de todo el dispositivo, no de un perfil, y lo lee el cargador ([storage.ts](../../src/core/storage.ts)).
  - *Sincronizarlo como Favoritos*: no se ha pedido y obliga a tocar el servicio de cuentas.

## D-06 · Cómo es el desplegable

- **Decisión**:
  - **El botón**: uno solo, "Orden: Valoración". Su texto muestra siempre el orden activo (FR-012).
  - **La ventana**: con OK o con clic se abre una ventana con las cinco opciones en columna. La activa lleva una marca, ✓.
  - **Elegir**: OK sobre una opción la aplica y cierra la ventana.
  - **Cerrar sin cambiar**: con Atrás o Esc (FR-011).
  - **Cómo se hace**: se reutiliza el cuadro de [Dialog.tsx](../../src/app/components/Dialog.tsx) con dos opciones nuevas, botones en columna y foco inicial en la opción activa. Ya atrapa el foco, responde a Atrás y funciona con ratón.
- **Orden de las opciones**: el de la spec, US1-2: Valoración, Fecha: más antigua primero, Fecha: más reciente primero, Alfabético A–Z y Orden de siempre.
- **Alternativas descartadas**:
  - *Un `<select>` del navegador*: en la TV se abre con la interfaz del sistema y no sigue la navegación del mando.
  - *Un componente nuevo de lista desplegable*: repetiría lo que ya hace el cuadro de diálogo.
  - *Un botón que va cambiando de orden en cada pulsación*: no es un desplegable y no deja ver las opciones.
- **Pulsaciones (SC-003)**: llegar al botón, OK, moverse desde la opción activa hasta la elegida, OK. Pasar a una opción contigua cuesta 3 pulsaciones. Con cinco opciones en columna, la más lejana cuesta 6 (OK, 4 flechas, OK), que es el máximo que fija SC-003. Ver [la nota sobre SC-003](#nota-sobre-sc-003) al final.

## D-07 · En qué pantallas aparece el desplegable

| Pantalla | ¿Desplegable? | Dónde |
|---|---|---|
| Categoría de Películas o Series ("Ver más", [Category.tsx](../../src/app/screens/Category.tsx)) | Sí | Junto a "Buscar en esta categoría" |
| Categoría de Películas o Series elegida en el menú lateral (`SideView`) | Sí | Encima de la rejilla, bajo el título |
| "Buscar en…" Películas, Series o una de sus categorías ([Search.tsx](../../src/app/screens/Search.tsx)) | Sí, con texto escrito | Encima de los resultados |
| Lupa del menú superior (búsqueda general) | Sí, con texto escrito | Encima de los resultados |
| Favoritos, Seguir viendo, filas de inicio y filas de cada pestaña | No (FR-002) | — |
| Pestaña Canales: categorías, "Buscar en Canales", Favoritos | No (FR-002) | — |

- **Con texto escrito**: el botón aparece en cuanto hay texto aplicado, aunque no haya resultados, para que no aparezca y desaparezca al escribir. Sin texto no hay lista que ordenar.
- **La regla**: va donde la lista es de películas o series y está dentro de `SearchResults`, `Category` o la vista de una categoría del menú lateral. Esas tres pantallas lo comprueban por el tipo de contenido.

## D-08 · Qué pasa en pantalla al cambiar el orden

- **Decisión**:
  - **La lista vuelve al principio.** La rejilla o las filas se vuelven a crear (`key` con el orden), así que la lista se ve desde el primer título.
  - **El foco** se queda en el botón del desplegable, que ya muestra el orden nuevo.
- **Por qué**: si se mantuviera la posición, se vería un trozo cualquiera de una lista distinta. Lo esperable es ver los primeros, como en SC-002.
- **Búsqueda general (FR-009)**: se ordena cada grupo (películas y series) por separado, después de separarlos como hoy.

## D-09 · La valoración en las tarjetas

- **Decisión**:
  - **Dónde**: `CardData` gana un campo opcional, `rating`. La tarjeta lo pinta a la derecha de la línea del nombre, sin encoger, y el nombre se corta con "…" si no cabe (borde de la spec).
  - **Qué tarjetas**: lo rellenan `itemToCard` y la tarjeta de Seguir viendo (`progressCard`), que toma la valoración de la película o de la serie en el catálogo. Las tarjetas de canales no la llevan.
  - **Formato**: `formatRating(n)` en [i18n](../../src/core/i18n/index.ts) devuelve "★ 7,0" en español y "★ 7.0" en inglés: una estrella, un espacio y un decimal.
  - **Sin valoración o con 0**: no se muestra nada (FR-012a).
- **Efecto con este proveedor**: como solo da enteros, las tarjetas dirán "★ 7,0" o "★ 8,0". Se mantiene el decimal porque así lo pide FR-012a. Si se prefiere "★ 7", es un cambio de una línea, pero habría que cambiar la spec.
- **Alternativa descartada**: *ponerla en la línea de debajo, tras la categoría*. Esa línea ya se corta con "…" cuando la categoría es larga, y la valoración se perdería.

## D-10 · El título en el reproductor

- **Decisión**:
  - **Dónde**: una línea de texto dentro de la franja superior de los controles (`ControlsTop`), debajo de los botones "← Atrás" y "Audio y subtítulos" y alineada a la izquierda con "← Atrás". Ocupa todo el ancho y se corta con "…".
  - **Cuándo**: solo con la franja superior. Aparece y se oculta con ella, así que no sale con la ventana de pistas ni durante la cuenta atrás.
  - **Canales en directo**: no cambian (FR-017).
  - **Qué texto**: lo da una función pura nueva, `nowPlayingTitle(...)`, en `src/core/now-playing.ts`:
    - película: su nombre del catálogo (`params.title`);
    - episodio: `<serie> · T<t> E<e> · <título>`, o `<serie> · T<t> E<e>` sin título ([D-11](#d-11--qué-es-el-título-del-episodio)).
  - **Al pasar de episodio**: el reproductor ya cambia el episodio actual, y el título se calcula en cada repintado a partir de él (FR-015).
  - **Sin nombre**: si no se conoce el nombre de la película ni el de la serie, no hay línea.
- **Por qué debajo y no entre los dos botones**: los dos botones son una sola zona de navegación ([Buttons.tsx](../../src/app/components/Buttons.tsx)). Meter el texto entre ellos obligaría a partirla en dos y a cambiar cómo se mueve el foco. Debajo no los tapa ni los mueve (FR-016), y sigue estando arriba a la izquierda.
- **Nombre de la serie**: el mismo de la tarjeta y la ficha, por ejemplo "Veep 1080p". Limpiar etiquetas como "1080p" del nombre no está en la spec (Principio III).
- **Abreviatura "T/E"**: va en los textos traducidos. En inglés es "S2 E5" (FR-023).

## D-11 · Qué es el título del episodio

- **Decisión**: `episodeTitle(raw)` se queda con lo que hay detrás del código de temporada y episodio:
  1. Si `raw` contiene un código `S<n>E<n>` o `S<n> E<n>` (sin distinguir mayúsculas), se queda con el texto que sigue.
  2. Se quitan los separadores del principio (`-`, `–`, `:`, `·`, `.` y espacios) y las etiquetas entre corchetes del final, como `[1080p WEB-DL]`.
  3. Si no queda nada, o queda solo "Episodio <n>" o "Episode <n>", no hay título.
  4. Si `raw` no tiene código, se usa tal cual, como en el proveedor simulado: "Doble agente".
- **Resultados con los ejemplos medidos**:

  | `raw` | Título |
  |---|---|
  | `Trinity (2026) 1080p S01E01` | — |
  | `Veep 1080p - S01E02 - Yogur helado` | Yogur helado |
  | `Copia de Las Voces De Auschwitz - S01E01 - La Persécution [1080p TV h264]` | La Persécution |
  | `Wataha 720p - S01E01 - Episodio 1` | — |
  | `S1 E2` (lo que pone la app si el proveedor no da título) | — |
  | `Doble agente` | Doble agente |

- **Por qué**: es la única forma de cumplir FR-014 con este proveedor, que no da el título aparte.
- **Sobre "Episodio 1"**: repite el número del capítulo y no dice nada nuevo, así que se trata como si no hubiera título. Lo confirma el usuario (2026-12-21): se ve "Wataha 720p · T1 E1".
- **Alternativa descartada**: *usar `info.name` u otro campo del episodio*. En la muestra no venía ninguno con el título.

## D-12 · El botón de favoritos en el panel del canal

- **Decisión**:
  - **Qué es**: un botón más en la fila del panel ([ChannelPanel.tsx](../../src/app/components/ChannelPanel.tsx)), **delante** de "Programación". Reutiliza los textos de la Guía: "Añadir a Favoritos" y "Quitar de Favoritos" (FR-019).
  - **Qué hace**: llama a `toggle` de [mylist.ts](../../src/core/mylist.ts) con el perfil en uso y repinta el panel. No abre el reproductor (FR-020), y los favoritos son los mismos que los de la Guía (FR-021).
  - **Sin canal seleccionado**: está desactivado, como "Programación".
- **Por qué delante**: al subir desde la rejilla, el foco entra en el primer botón de la fila. Así, marcar el canal cuesta ↑ y OK, 2 pulsaciones (SC-006). Detrás de "Programación" costaría 3 la primera vez.
- **"Guía" en la spec**: en la app el botón se llama "Programación" (`epg.guide`). No se le cambia el nombre.

## D-13 · Quitar un canal estando en "Favoritos" de Canales

- **Decisión**:
  - **Quién se entera**: el panel avisa a quien lo muestra de que ha cambiado un favorito (`onFavoriteChange`). Solo `SideView` con `side === 'fav'` en la pestaña Canales hace algo con ese aviso.
  - **Qué hace `SideView`**:
    1. Vuelve a leer la lista, que ya no tiene el canal.
    2. Selecciona en el panel el canal que ha quedado en la misma posición, o el anterior si era el último (FR-022a).
    3. La rejilla recuerda esa posición, así que al bajar el foco cae en ese canal.
  - **Si la lista se queda vacía**: se ve el aviso de hoy, "Aún no tienes favoritos", y el foco va a la pestaña activa del menú superior, como cuando se entra en una lista vacía (`onEmpty`).
- **Por qué**: hoy la lista se lee en cada repintado, así que basta con repintar y elegir la selección. No hace falta guardar nada más.

## D-14 · Textos nuevos

Se añaden en `es.json` y `en.json`. La prueba de paridad que ya existe comprueba que estén en los dos ([contracts/pantallas.md](./contracts/pantallas.md) §5):

- `sort.button`, `sort.title` y las cinco opciones (`sort.default`, `sort.rating`, `sort.yearAsc`, `sort.yearDesc`, `sort.name`).
- `player.episodeCode`, para "T2 E5" o "S2 E5".
- El formato de la valoración, con coma o punto según el idioma.

El botón del panel reutiliza `detail.addToList` y `detail.removeFromList`.

## D-15 · Cómo se prueba

- **Pruebas automáticas** (Vitest):
  - `sort.test.ts`: reglas, empates, títulos sin dato al final y la lista original sin tocar.
  - `release-year.test.ts`: los ejemplos medidos.
  - `now-playing.test.ts`: la tabla de D-11 y los formatos.
  - Ampliar `xtream-mapping.test.ts` (`year` desde `releaseDate`), `i18n.test.ts` (`formatRating`) y `account-store.test.ts` (se borra el orden al cerrar sesión).
- **Proveedor simulado**:
  - `tools/mock-data/catalog.json` gana una saga con el año en el nombre, nombres con varios años o con números que no son años, series con `releaseDate` en la lista y episodios con el formato real.
  - Así, todo menos la rapidez en la TV se puede validar en local.
- **En la app**: [quickstart.md](./quickstart.md), en Windows y en la TV.

---

## Nota sobre SC-003

SC-003 pide cambiar el orden "en 3 pulsaciones del mando o menos tras llegar al desplegable". Con las cinco opciones que fija la spec (FR-003) en una lista que se recorre con las flechas, eso solo se cumple con la opción contigua a la activa:

- **Mínimo para cualquier opción**: abrir y elegir ya son 2 pulsaciones, así que solo queda una flecha.
- **La más lejana**: cuesta 6 pulsaciones (OK, 4 flechas, OK).

**Resuelto (2026-12-21)**: el usuario acepta la propuesta y SC-003 queda así en la spec: "cambio el orden abriendo el desplegable, moviéndome a la opción y pulsando OK (6 pulsaciones del mando como mucho tras llegar al desplegable)". El resto de SC-003, que la lista se vea reordenada en menos de 2 s, no cambia. El diseño de D-06 ya es el más corto posible sin añadir atajos, como números del mando o una lista circular, que la spec no pide.
