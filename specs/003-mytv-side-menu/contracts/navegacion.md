# Contrato: navegación del menú superior y del menú lateral

**Feature**: [spec.md](../spec.md) · **Decisiones**: [research.md](../research.md) D-01 … D-06, D-12 y D-13 · **Datos**: [data-model.md](../data-model.md)

Describe lo que ve y hace la persona usuaria con el mando, el teclado y el ratón, y las piezas de navegación que cambian en el código. Funciona igual en la TV y en Windows (FR-030). El ratón de Windows y el puntero del mando de la TV se comportan igual.

---

## 1. Menú superior

- **Orden fijo** (FR-002): `🔍 Buscar · Todo · Películas · Series · Canales en directo · Ajustes`. Es una sola zona de botones (`home-tabs`).
- **Al entrar** con la sesión ya iniciada, la pestaña activa es **Todo** (FR-001).
- **Pestaña activa** (FR-003): fondo de acento (`is-active`), también mientras la lupa está abierta.
- **Pulsar 🔍**: el botón se sustituye por un campo de texto (zona `global-search`) con el foco en él. En Windows se escribe directamente; en la TV, OK abre el teclado del sistema (FR-004). Las teclas del campo están en §5.
- **Pulsar otra pestaña**: cierra la búsqueda, quita la entrada elegida del menú lateral y muestra la vista general de esa pestaña (FR-024).
- **Pulsar la pestaña activa**: si hay una entrada elegida, vuelve a la vista general (FR-027).

## 2. Búsqueda de la lupa

| Situación | Qué se ve |
|-----------|-----------|
| Campo abierto y vacío | El contenido de la pestaña, como estaba, con su menú lateral |
| Campo con texto, 300 ms después de la última tecla | Filas "Películas" y "Series" con los resultados de **todo** el catálogo (sin canales). El contenido de la pestaña y el menú lateral se ocultan (FR-005, FR-006, Edge Cases) |
| Sin coincidencias | "No se han encontrado resultados" (FR-008) |
| Borrar todo el texto, o Atrás | El campo se cierra. La pestaña, su vista, la entrada del menú lateral y el foco quedan como estaban antes de buscar (FR-007, SC-005) |

Los botones "Buscar en Películas", "Buscar en Series" y "Buscar en Canales en directo" siguen abriendo la pantalla de búsqueda acotada de siempre (FR-009).

## 3. Dónde aparece el menú lateral (FR-010)

| Pantalla | ¿Menú lateral? | Opciones |
|----------|----------------|----------|
| Inicio en Todo, Películas, Series o Canales en directo (vista general o rejilla de una entrada) | Sí | Las de la pestaña activa |
| Inicio en Ajustes | No | — |
| Inicio con resultados de la lupa en pantalla | No | — |
| "Ver todo" de una categoría, "Buscar en…", ficha de película, ficha de serie, guía del canal | Sí | Las de la pestaña activa del inicio que hay debajo |
| Reproductor, registro de errores, carga, inicio de sesión, actualización | No | — |

## 4. Aspecto (FR-015 … FR-017, FR-019 … FR-023)

- **Cerrado**: una columna de unos 112 px a la izquierda, desde 120 px del borde de arriba hasta abajo. Solo muestra los distintivos de 72×72:
  - `♥` para Favoritos;
  - `▶` para Seguir viendo;
  - la abreviatura de cada categoría;
  - o, en Series, el logo de la plataforma.
- **Abierto**: unos 460 px, con el nombre al lado de cada distintivo. Los nombres largos se cortan con "…". Se pone **encima** del contenido sin moverlo y tarda unos 150 ms en abrirse.
- **Entrada elegida**: marcada con fondo de acento, distinto del marco amarillo del foco.
- **Muchas entradas**: la lista se desplaza para que la enfocada siempre se vea.
- **Contenido**: con menú lateral empieza a 150 px del borde izquierdo, así que el menú cerrado nunca lo tapa.

## 5. Teclas (mando y teclado)

| Foco en | Tecla | Resultado |
|---------|-------|-----------|
| Contenido (primera columna de filas, rejilla, botones o fichas) | ← | Se guarda la posición. El foco pasa al menú lateral: a la entrada elegida si la hay; si no, a la primera categoría (o a la primera entrada si no hay categorías). El menú se abre (FR-016, SC-002) |
| Contenido, no en la primera columna | ← | Se mueve a la izquierda como siempre |
| Menú lateral | ↑ / ↓ | Entrada anterior o siguiente, sin dar la vuelta (FR-018a) |
| Primera entrada del menú lateral, en el inicio | ↑ | El menú se cierra y el foco va a la pestaña activa del menú superior (FR-018a) |
| Primera entrada del menú lateral, en una ficha | ↑ | Nada (no hay menú superior) |
| Última entrada del menú lateral | ↓ | Nada |
| Menú lateral | → o Atrás | El menú se cierra y el foco vuelve al sitio exacto de donde vino (FR-018, US1-4) |
| Menú lateral | OK | Se elige la entrada: el menú se cierra y aparece la rejilla, con el foco en su primer elemento (FR-025). Si la entrada está vacía, se ve el mensaje de vacío y el foco va a la pestaña activa del menú superior (research D-15). Si se está en una ficha, se cierran las pantallas de encima (FR-010a) |
| Menú superior | ↓ | El foco va al contenido, **nunca** al menú lateral (FR-018a). Excepción: si el contenido no tiene nada que enfocar, va al menú lateral (entrada elegida o primera) |
| Menú superior, en 🔍 | ← | Nada |
| Rejilla de una entrada (inicio) | Atrás | Vuelve a la vista general de la pestaña (FR-027) |
| Campo de la lupa, sin escribir | OK | Empieza a escribir (en la TV abre el teclado del sistema) |
| Campo de la lupa, sin escribir | ↓ | El foco baja a los resultados, o al contenido si aún no hay texto |
| Campo de la lupa, escribiendo | ↓ u OK (Intro) | Sale del campo y el foco baja a los resultados, o al contenido si no hay texto |
| Campo de la lupa, escribiendo o no | Atrás / Esc | Cierra la búsqueda (FR-007) |
| Resultados de la lupa | Atrás | Cierra la búsqueda (FR-007) |

## 6. Ratón (Windows) y puntero del mando (TV)

- Pasar por encima del menú lateral lo abre. Pasar por una entrada le da el foco, como en el resto de la app.
- Si el menú se abrió con el ratón, sacarlo del menú lo cierra y el foco vuelve a donde estaba antes de entrar con el ratón (FR-018).
- Si el menú se abrió con el teclado o el mando (o se ha usado una flecha con él abierto), sacar el ratón no lo cierra: el foco sigue en el menú (FR-018).
- Clic en una entrada = elegirla.
- La rueda sigue moviendo el foco una fila, también dentro del menú.

## 7. Piezas de navegación que cambian

| Pieza | Cambio |
|-------|--------|
| [router.ts](../../../src/app/nav/router.ts) | `root(): ScreenEntry \| null` devuelve la primera pantalla de la pila. `popToRoot(patch, focus?)` deja solo la primera, le aplica `patch` a sus parámetros y la vuelve a montar. Si se indica `focus`, lo pide con `spatial.requestFocus(focus)`; si no, decide la pantalla montada (el menú lateral no lo indica) |
| [spatial.ts](../../../src/app/nav/spatial.ts) | La opción de zona `hop?: boolean` (`false` = ni salto desde otra zona ni foco automático). Las zonas cuyo contenedor no se ve (`offsetParent === null`) se ignoran al saltar y en el foco automático. `previous(): FocusSnapshot \| null` da la posición de la zona que tuvo el foco antes de la actual |
| [useZone.ts](../../../src/app/nav/useZone.ts) | Pasa `hop` a la zona |
| [keys.ts](../../../src/app/nav/keys.ts) | Atrás en un campo de texto: quita el foco del campo y ofrece la tecla a los manejadores registrados (nunca a `router.back()`) |
| `SideMenu` (nuevo) | Zona `side-menu` con `hop: false` y `autofocus: false`. Registra su manejador de teclas (§5) mientras está montado |
| [Home.tsx](../../../src/app/screens/Home.tsx) | Menú superior nuevo, campo de la lupa, estado `{tab, side, query}` y su manejador de Atrás (no actúa si el foco está en `side-menu`) |
| [App.tsx](../../../src/app/App.tsx) | Pinta `SideMenu` y la clase `has-side` en las pantallas apiladas de §3 |

## 8. Textos nuevos o cambiados (FR-031)

| Clave | Español | Inglés |
|-------|---------|--------|
| `home.myList` | Favoritos | Favorites |
| `detail.addToList` | Añadir a Favoritos | Add to Favorites |
| `detail.removeFromList` | Quitar de Favoritos | Remove from Favorites |
| `side.favorites` | Favoritos | Favorites |
| `side.continue` | Seguir viendo | Continue watching |
| `side.emptyFavorites` | Aún no tienes favoritos | You have no favorites yet |
| `side.emptyContinue` | No tienes nada a medias | You have nothing in progress |

- El botón 🔍 usa el texto que ya existe, `tabs.search` ("Buscar" / "Search").
- El campo de la lupa usa `search.field` y `search.placeholder`, que también existen.
