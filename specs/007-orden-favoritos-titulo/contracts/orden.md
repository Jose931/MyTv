# Contrato: lógica de orden, año de estreno y título en reproducción

**Feature**: [spec.md](../spec.md) · **Decisiones**: [research.md](../research.md) · **Datos**: [data-model.md](../data-model.md)

Funciones puras o casi puras de `src/core/`, sin interfaz. Las pantallas solo las usan. Cada tabla de casos es una prueba de Vitest.

## 1. `src/core/sort.ts` (nuevo)

```ts
export type SortOrder = 'default' | 'rating' | 'year-asc' | 'year-desc' | 'name';

/** Opciones del desplegable, en el orden en que se muestran (FR-003, spec US1-2). */
export const SORT_ORDERS: SortOrder[]; // ['rating', 'year-asc', 'year-desc', 'name', 'default']

/** Año de estreno efectivo (data-model §2): campo del catálogo, si no el del nombre, si no null. */
export function releaseYear(item: CatalogItem, currentYear?: number): number | null;

/** Año del nombre: el último de 4 cifras entre 1900 y currentYear que no forme parte de un número más largo. */
export function yearFromName(name: string, currentYear?: number): number | null;

/** Lista nueva ordenada. No modifica `items`. 'default' devuelve una copia en el mismo orden. */
export function sortItems(items: CatalogItem[], order: SortOrder, currentYear?: number): CatalogItem[];

/** Preferencia del perfil (data-model §1). 'default' si no hay o no es válida. */
export function getSortOrder(profileId: string): SortOrder;
export function setSortOrder(profileId: string, order: SortOrder): void;
```

`currentYear` es para las pruebas. Por defecto es el año de la fecha del dispositivo.

### Reglas de `sortItems`

| Orden | Clave principal | Sin dato (al final) | Desempate |
|---|---|---|---|
| `default` | Posición de entrada | — | — |
| `rating` | `rating`, de mayor a menor | `rating` es `null` o ≤ 0 | `search` A→Z y después posición de entrada |
| `year-asc` | `releaseYear`, de menor a mayor | `releaseYear` es `null` | ídem |
| `year-desc` | `releaseYear`, de mayor a menor | `releaseYear` es `null` | ídem |
| `name` | `search` A→Z | — | Posición de entrada |

- Los títulos sin dato van todos detrás de los que lo tienen y, entre ellos, se ordenan con el desempate.
- `search` se compara carácter a carácter (`<` y `>`). Ya está en minúsculas y sin tildes, así que "Ábaco" va junto a "abaco".
- **Desempate final**: la posición de entrada, para no depender de que `Array.prototype.sort` sea estable. No lo es en Chromium 53.
- **Rapidez**: la clave de cada título se calcula una sola vez por llamada, no en cada comparación (research D-04).

### Casos de prueba (`tests/unit/sort.test.ts`)

`currentYear = 2026`. En los títulos, `r` es la valoración, `y` el campo `year` y `n` el nombre.

| # | Entrada (en este orden) | Orden | Resultado esperado |
|---|---|---|---|
| S-01 | Saga HP con nombres "… (2005) 1080p", "… (2001) 1080p", "… (2011) 1080p", "… (2002) 1080p" | `year-asc` | 2001, 2002, 2005, 2011 |
| S-02 | ídem | `year-desc` | 2011, 2005, 2002, 2001 |
| S-03 | "B (2005)", "A (2005) x265", "C" (sin año) | `year-asc` | "A (2005) x265", "B (2005)", "C" |
| S-04 | ídem | `year-desc` | "A (2005) x265", "B (2005)", "C": sin año, al final también en este sentido |
| S-05 | r=7 "Zeta", r=null "Alfa", r=9 "Beta", r=0 "Gamma", r=7 "Delta" | `rating` | Beta, Delta, Zeta, Alfa, Gamma |
| S-06 | "Ñandú", "árbol", "Barco", "Árbol 2" | `name` | árbol, Árbol 2, Barco, Ñandú (con `search`, ñ → n) |
| S-07 | `y=2019`, nombre "Serie (2023)" | `year-asc` con otra de 2020 | La de `y=2019` va primero: manda el campo |
| S-08 | `[]` y lista de 1 título | todos | `[]` y la misma lista, sin error |
| S-09 | Cualquier lista | `default` | El mismo orden; además, `items` no ha cambiado tras cualquier orden |
| S-10 | Dos títulos con el mismo nombre y la misma valoración | `rating` | En el mismo orden de entrada |
| S-11 | 30 000 títulos generados | cada orden | Termina (umbral orientativo en el ordenador: < 300 ms) |

### Casos de `yearFromName`

| Nombre | Resultado |
|---|---|
| `Harry Potter y la piedra filosofal (2001) 1080p` | 2001 |
| `Los niños del mar - 2019` | 2019 |
| `1917 - 2019` | 2019 |
| `2012 (2009)_1080p_x264` | 2009 |
| `Entre Ellas (2017) (2017)_720p x264` | 2017 |
| `Blade Runner 2049` | `null` |
| `2012` | 2012 |
| `Street Food: Asia 1080p` | `null` |
| `Peli 4K 2160p` | `null` |
| `Código 12019` | `null`, porque es parte de un número más largo |
| `Sin año` | `null` |

### Preferencia (`getSortOrder` / `setSortOrder`)

| # | Situación | Resultado |
|---|---|---|
| P-01 | Perfil sin clave | `default` |
| P-02 | `setSortOrder('p1', 'rating')` y después `getSortOrder('p1')` | `rating` |
| P-03 | Lo mismo, pero se lee el perfil `p2` | `default`: cada perfil tiene la suya |
| P-04 | Valor guardado `"foo"` o un número | `default` |
| P-05 | `signOutLocal()` | Ya no queda ninguna clave `sort.` |

## 2. `src/core/xtream.ts` (cambios)

- **`mapSeries`**: añade `year` a partir de `releaseDate` (o `releasedate`, `year`).
- **`mapMovies`**: añade `year` a partir de `year`, `releasedate` o `releaseDate`.
- **En los dos**: solo si el año es válido (data-model §2). Si no, el campo no aparece.

Casos en `tests/unit/xtream-mapping.test.ts`:

| Entrada | `year` |
|---|---|
| Serie con `releaseDate: "2023-05-14"` | 2023 |
| Serie con `releaseDate: ""`, `null` o sin el campo | ausente |
| Serie con `releaseDate: "0000-00-00"` | ausente |
| Película con solo `name` y `added` (proveedor actual) | ausente |
| Película con `year: "1999"` | 1999 |
| Película con `year: 1999` (número) | 1999 |

## 3. `src/core/i18n/index.ts` (cambio)

```ts
/** "★ 7,0" (es) o "★ 7.0" (en). Un decimal, redondeado. */
export function formatRating(rating: number): string;
```

| Idioma | Entrada | Resultado |
|---|---|---|
| es | 7 | `★ 7,0` |
| es | 8.14 | `★ 8,1` |
| en | 8.1 | `★ 8.1` |
| en | 10 | `★ 10.0` |

## 4. `src/core/now-playing.ts` (nuevo)

```ts
/** Título del episodio sacado del texto del proveedor, o null si no lo hay (research D-11). */
export function episodeTitle(raw: string): string | null;

/** Línea del reproductor (data-model §4). '' si no se conoce el nombre: entonces no se pinta. */
export function nowPlayingTitle(
  p: { kind: 'movie'; title?: string } | { kind: 'episode'; seriesTitle?: string; episode?: Episode },
): string;
```

Casos de `episodeTitle` (`tests/unit/now-playing.test.ts`):

| `raw` | Resultado |
|---|---|
| `Trinity (2026) 1080p S01E01` | `null` |
| `Veep 1080p - S01E02 - Yogur helado` | `Yogur helado` |
| `Copia de Las Voces De Auschwitz - S01E01 - La Persécution [1080p TV h264]` | `La Persécution` |
| `Faraones - S01E01 - Episodio 1 [1080p WEB-DL]` | `null` |
| `Wataha 720p - S01E01 - Episodio 1` | `null` |
| `Show - s02e05: Halloween` | `Halloween` |
| `S1 E2` | `null` |
| `Doble agente` | `Doble agente` |
| `En el corredor de la muerte(720p_x264) - S01E01 - 1993-1994` | `1993-1994` |
| `` (vacío) | `null` |

Casos de `nowPlayingTitle`, en español:

| Entrada | Resultado |
|---|---|
| película, `title: "Harry Potter y la piedra filosofal (2001) 1080p"` | `Harry Potter y la piedra filosofal (2001) 1080p` |
| episodio, `seriesTitle: "The Office"`, T2 E5, `title: "The Office - S02E05 - Halloween"` | `The Office · T2 E5 · Halloween` |
| episodio, `seriesTitle: "The Office"`, T2 E5, `title: "The Office S02E05"` | `The Office · T2 E5` |
| episodio sin `seriesTitle` | `''` |
| película sin `title` | `''` |
| ídem en inglés, con título | `The Office · S2 E5 · Halloween` |
