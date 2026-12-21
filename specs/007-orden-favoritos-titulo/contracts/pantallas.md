# Contrato: desplegable de orden, tarjetas, reproductor, panel del canal y textos

**Feature**: [spec.md](../spec.md) · **Decisiones**: [research.md](../research.md) · **Lógica**: [orden.md](./orden.md)

Amplía los contratos de interfaz anteriores ([spec 001 ui-navigation.md](../../001-mytv-iptv-player/contracts/ui-navigation.md), [spec 003](../../003-mytv-side-menu/contracts/) y [spec 005 reproductor.md](../../005-reproduccion-video/contracts/reproductor.md)). Lo que no se menciona sigue igual.

## 1. Desplegable de orden

### Botón

- **Texto**: `Orden: <opción activa>`, por ejemplo "Orden: Valoración" o "Orden: Orden de siempre". Siempre muestra la activa (FR-012).
- **Es un botón normal** de [Buttons.tsx](../../../src/app/components/Buttons.tsx): se enfoca con las flechas y se pulsa con OK, Intro o clic.

### Ventana de opciones

Es un cuadro de [Dialog.tsx](../../../src/app/components/Dialog.tsx) en su variante nueva, en columna:

| Parte | Contenido |
|---|---|
| Encabezado | "Ordenar por" |
| Opciones, en columna y en este orden | Valoración · Fecha: más antigua primero · Fecha: más reciente primero · Alfabético A–Z · Orden de siempre |
| Marca | `✓ ` delante de la opción activa |
| Foco al abrir | En la opción activa |

| Tecla o gesto | Efecto |
|---|---|
| ↑ / ↓ | Se mueve entre las opciones, sin dar la vuelta al llegar al principio o al final |
| OK, Intro o clic en una opción | Guarda esa opción para el perfil, cierra la ventana y reordena (§1.3) |
| Atrás o Esc | Cierra sin cambiar nada (FR-011). El foco vuelve al botón |
| ← / → | Nada |

Cambios en `Dialog.tsx`, compatibles con los cuadros que ya hay:

- `DialogSpec.layout?: 'row' | 'column'`. Por defecto `'row'`, como hoy.
- `DialogSpec.initialFocus`, que ya existe, indica la opción activa.

### Al elegir una opción

1. Se guarda con `setSortOrder(perfil, orden)`.
2. La lista se vuelve a pintar desde el principio, ya ordenada (research D-08).
3. El foco queda en el botón del desplegable, que ya muestra el orden nuevo.
4. Elegir la opción que ya estaba activa no cambia nada.

### Dónde aparece (FR-001, FR-002, research D-07)

| Pantalla | Posición | Notas |
|---|---|---|
| "Ver todo en Películas" o "Ver todo en Series" (botón junto a "Buscar en…" en la pestaña) | Misma fila que "Buscar en {pestaña}", detrás de él | Todos los títulos de la pestaña en una rejilla; el título es el nombre de la pestaña |
| Categoría ("Ver más") de Películas o Series | Misma fila que "Buscar en esta categoría", detrás de él | En Canales, no |
| Categoría de Películas o Series elegida en el menú lateral | Fila propia entre el título y la rejilla | En Favoritos y Seguir viendo, no |
| "Buscar en Películas", "Buscar en Series" o "Buscar en esta categoría" (de Películas o Series) | Bajo el campo de texto, encima de los resultados, en cuanto hay texto aplicado | En "Buscar en Canales", no |
| Lupa del menú superior | Encima de los resultados, en cuanto hay texto aplicado | Ordena cada fila (Películas, Series) por separado (FR-009) |

**Navegación**: el botón va antes que la lista en la página, así que ↓ desde él baja a la lista y ↑ desde la primera fila de la lista sube a él.

**Lista vacía o de un título**: el botón se ve y funciona igual.

## 2. Tarjetas de películas y series

| Línea | Hoy | Con esta feature |
|---|---|---|
| 1 | Nombre, cortado con "…" | Nombre, cortado con "…", y a la derecha la valoración (`★ 7,0`), sin cortar |
| 2 | Tipo · categoría (o T1 E2 en Seguir viendo) | Sin cambios |

- **En qué tarjetas**: todas las de películas y series de cualquier pantalla (inicio, categorías, búsquedas, Favoritos y Seguir viendo), sea cual sea el orden (FR-012a).
- **Sin valoración o con valoración 0**: no hay nada a la derecha y el nombre ocupa toda la línea.
- **Canales**: sin cambios.
- **El año**: no se muestra (FR-012b).
- **Estilo**: la línea del nombre pasa a ser una fila flexible, con el nombre que se encoge (`min-width: 0`, "…") y la valoración fija (`flex: none`). Funciona en Chromium 53: no usa `gap`.

## 3. Título en el reproductor (películas y episodios)

En la franja superior de los controles (`ControlsTop`):

```text
┌────────────────────────────────────────────────────────────────────┐
│ [← Atrás]                                    [Audio y subtítulos]  │
│ The Office · T2 E5 · Halloween                                     │
│                                                                    │
```

- **Visibilidad**: se ve exactamente cuando se ve la franja superior, es decir, con los controles visibles, sin la ventana de pistas y fuera de la cuenta atrás. Se oculta con ella (FR-013).
- **Posición**:
  - una línea debajo de los botones, alineada a la izquierda con "← Atrás";
  - no es enfocable;
  - no cambia el sitio ni el tamaño de los botones (FR-016).
- **Tamaño**: ocupa el ancho de la franja y, si no cabe, se corta con "…" en una sola línea.
- **Texto**: `nowPlayingTitle(...)` ([orden.md](./orden.md) §4). Si devuelve `''`, no se pinta la línea.
- **Siguiente episodio**: el texto cambia en cuanto cambia el episodio, con el botón o con la cuenta atrás (FR-015).
- **Canales en directo**: sin cambios. Su banda ya muestra el nombre (FR-017).

## 4. Panel del canal

Fila de botones del panel, en el orden nuevo:

| Posición | Botón | Desactivado si |
|---|---|---|
| 1 | "Añadir a Favoritos" o "Quitar de Favoritos", según el estado del canal seleccionado en el perfil en uso | No hay canal seleccionado o no hay perfil |
| 2 | "Programación" (abre la Guía, sin cambios) | No hay canal seleccionado |

- **Pulsar el botón de favoritos**:
  - añade o quita el canal con `toggle(perfil, 'live', id)`;
  - cambia el texto del botón al momento y el foco sigue en él;
  - no reproduce nada (FR-020);
  - avisa a la pantalla con `onFavoriteChange(id, ahoraEsFavorito)`.
- **La Guía** muestra el mismo estado, porque lee la misma lista (FR-021).
- **OK sobre un canal** de la rejilla o de las filas lo reproduce al momento, como hoy (FR-022).
- **En "Favoritos" de Canales**, al quitar un canal se aplica la tabla de [data-model §5](../data-model.md#selección-en-favoritos-de-canales-al-quitar-uno-fr-022a).

Pulsaciones (SC-006), con un canal seleccionado en la rejilla: ↑ lleva al primer botón del panel y OK lo pulsa. Son 2.

## 5. Textos nuevos

Van en `src/core/i18n/es.json` y `en.json`. La prueba de paridad de `tests/unit/i18n.test.ts` lo comprueba.

| Clave | Español | Inglés |
|---|---|---|
| `sort.button` | Orden: {orden} | Sort: {orden} |
| `sort.title` | Ordenar por | Sort by |
| `sort.rating` | Valoración | Rating |
| `sort.yearAsc` | Fecha: más antigua primero | Date: oldest first |
| `sort.yearDesc` | Fecha: más reciente primero | Date: newest first |
| `sort.name` | Alfabético A–Z | Alphabetical A–Z |
| `sort.default` | Orden de siempre | Default order |
| `player.episodeCode` | T{t} E{e} | S{t} E{e} |

**Formato de la valoración**: `formatRating`, con coma en español y punto en inglés ([orden.md](./orden.md) §3).

**Se reutilizan**: `detail.addToList` (Añadir a Favoritos / Add to Favorites) y `detail.removeFromList` (Quitar de Favoritos / Remove from Favorites).
