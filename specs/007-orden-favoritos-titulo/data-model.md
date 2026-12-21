# Modelo de datos: ordenar el contenido, canales favoritos desde el panel y título en el reproductor

**Feature**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md) · **Fecha**: 2026-12-21

Esta feature solo añade dos datos guardados: el orden elegido por cada perfil (§1) y un campo opcional en los títulos del catálogo (§2). El resto se calcula al pintar. El servicio de cuentas no cambia.

**Regla de compatibilidad** (spec 006, data-model §7): lo guardado solo se amplía. Una versión anterior de la app tiene que poder leer lo que guarde esta versión. Las dos novedades lo cumplen: una clave nueva que las versiones anteriores no leen y un campo opcional que ignoran.

---

## 1. Preferencia de orden (nueva)

El orden elegido por un perfil en este dispositivo (FR-010).

| Campo | Valor |
|---|---|
| Clave | `mytv.v1.sort.<perfil>`, con `<perfil>` el identificador del perfil en uso |
| Valor | Uno de estos textos, en JSON: `"default"`, `"rating"`, `"year-asc"`, `"year-desc"` o `"name"` |
| Por defecto | `"default"`, si falta la clave o el valor no es uno de los cinco |

```ts
type SortOrder = 'default' | 'rating' | 'year-asc' | 'year-desc' | 'name';
```

**Correspondencia con lo que ve el usuario** (FR-003):

| Valor | Opción del desplegable |
|---|---|
| `rating` | Valoración |
| `year-asc` | Fecha: más antigua primero |
| `year-desc` | Fecha: más reciente primero |
| `name` | Alfabético A–Z |
| `default` | Orden de siempre |

**Ciclo de vida**:

- **Nace**: la primera vez que el perfil elige una opción del desplegable. Elegir "Orden de siempre" guarda `"default"`, no borra la clave.
- **Se lee**: al pintar una categoría o una búsqueda de películas o series. La misma preferencia sirve para todas (FR-010).
- **Se borra**:
  - al cerrar sesión, con todas las demás (`signOutLocal` borra el prefijo `sort.`);
  - al eliminar el perfil (`removeProfile`).
- **No se sincroniza** entre dispositivos (spec, Assumptions).

## 2. Título del catálogo: año de estreno (campo nuevo)

`CatalogItem` ([types.ts](../../src/core/types.ts)) gana un campo opcional:

| Campo | Tipo | Significado |
|---|---|---|
| `year` | `number` (opcional) | Año de estreno según **un campo del catálogo** del proveedor. Solo películas y series. Ausente si el proveedor no lo da o no es válido. |

**De dónde sale** (FR-005a, research D-01):

- Series: el año de `releaseDate` de `get_series`, el 97,5 % con el proveedor actual.
- Películas: `year`, `releasedate` o `releaseDate` de `get_vod_streams`. El proveedor actual no envía ninguno.

**Validación**: el valor puede llegar como texto (`"2023-05-14"`) o como número (`1999`): se convierte a texto y el año son sus cuatro primeras cifras seguidas. Vale si es 1900 o posterior. No hay tope por arriba, porque el catálogo puede traer estrenos ya anunciados. Si no, el campo no se guarda.

### Año de estreno efectivo (calculado, no se guarda)

`releaseYear(item)` es el año que se usa al ordenar por fecha:

1. `item.year` si existe;
2. si no, el **último** grupo de cuatro cifras del nombre que esté entre 1900 y el año actual y no forme parte de un número más largo;
3. si no, `null`: sin año de estreno.

| Nombre (sin `year` en el catálogo) | Año efectivo |
|---|---|
| `Harry Potter y la piedra filosofal (2001) 1080p` | 2001 |
| `Los niños del mar - 2019` | 2019 |
| `1917 - 2019` | 2019 |
| `2012 (2009)_1080p_x264` | 2009 |
| `Blade Runner 2049` | `null`, porque 2049 es posterior al año actual |
| `2012` | 2012 |
| `Street Food: Asia 1080p` | `null`, porque 1080 es anterior a 1900 |
| `Peli 4K 2160p` | `null` |

**Catálogos ya guardados**: los guardados por una versión anterior no tienen `year` hasta la siguiente actualización, como mucho en 24 h. Mientras tanto se usa el año del nombre (research D-02).

## 3. Tarjeta de película o serie (cambio en `CardData`)

`CardData` ([Card.tsx](../../src/app/components/Card.tsx)) gana un campo opcional:

| Campo | Tipo | Regla |
|---|---|---|
| `rating` | `number` (opcional) | Solo en tarjetas de películas y series, y solo si la valoración del catálogo es mayor que 0 (FR-012a). |

- **Quién lo rellena**:
  - `itemToCard(item)`, desde `item.rating`;
  - la tarjeta de Seguir viendo (`progressCard` en [Home.tsx](../../src/app/screens/Home.tsx)), desde la película o la serie del catálogo.
- **Canales**: nunca lo llevan.
- **Texto que se ve**: `formatRating(rating)`, por ejemplo "★ 7,0" en español y "★ 7.0" en inglés. El año no se muestra (FR-012b).

## 4. Título en reproducción (calculado, no se guarda)

Lo que se ve arriba a la izquierda mientras están los controles (FR-013 a FR-016).

| Contenido | Datos de entrada | Texto |
|---|---|---|
| Película | `params.title` (nombre del catálogo) | `Harry Potter y la piedra filosofal (2001) 1080p` |
| Episodio con título | `params.seriesTitle`, `episode.season`, `episode.number`, `episodeTitle(episode.title)` | `Veep 1080p · T1 E2 · Yogur helado` |
| Episodio sin título | ídem, con `episodeTitle(...) === null` | `Trinity (2026) 1080p · T1 E1` |
| Sin nombre conocido | `params.title` o `params.seriesTitle` vacíos | No se muestra ninguna línea |

- **El código**: `T<t> E<e>` sale de `player.episodeCode`. En inglés es `S<t> E<e>`.
- **El separador**: ` · ` en los dos idiomas.
- **El episodio**: es el que se está reproduciendo en cada momento. Al pasar al siguiente, el texto cambia solo (FR-015).
- **`episodeTitle(raw)`**: reglas en [research D-11](./research.md#d-11--qué-es-el-título-del-episodio) y casos en [contracts/orden.md](./contracts/orden.md) §4.

## 5. Favorito de canal (sin cambios)

Es el registro de siempre de la lista `fav` del perfil, con la clave `live:<id del canal>` ([mylist.ts](../../src/core/mylist.ts), spec 004 data-model §2). Se guarda en el dispositivo y se sincroniza con la cuenta MyTv.

Esta feature solo añade otro sitio desde el que se llama a `toggle(perfil, 'live', id)`: el panel del canal. Por eso los favoritos son los mismos que los de la Guía (FR-021).

### Selección en "Favoritos" de Canales al quitar uno (FR-022a)

No se guarda. Es el estado de la vista (`SideView`):

| Antes | Se quita | Después |
|---|---|---|
| Lista `[A, B, C]`, seleccionado B (posición 1) | B | `[A, C]`, seleccionado C (posición 1) |
| Lista `[A, B, C]`, seleccionado C (posición 2) | C | `[A, B]`, seleccionado B (posición 1) |
| Lista `[A]`, seleccionado A | A | `[]`: aviso "Aún no tienes favoritos", y el foco pasa a la pestaña activa |
