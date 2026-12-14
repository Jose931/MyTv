# Contrato: lógica del menú lateral (`src/core/side-menu.ts`)

**Feature**: [spec.md](../spec.md) · **Decisiones**: [research.md](../research.md) D-07, D-08 y D-11 · **Datos**: [data-model.md](../data-model.md)

Funciones puras, sin interfaz ni almacenamiento. Las prueba `tests/unit/side-menu.test.ts`. Las tablas de ejemplos de este documento **son** los casos de prueba.

---

## 1. `abbreviate(name: string): string`

Devuelve la abreviatura de 1–4 caracteres de una categoría (FR-020; 4 solo con un año), en mayúsculas y sin tildes. La regla completa está en D-07.

| Nombre | Abreviatura | Por qué |
|--------|-------------|---------|
| `ES \| Acción` | `ACC` | Se quita el prefijo "ES \|"; una palabra → 3 letras, sin tilde |
| `Documentales` | `DOC` | Una palabra |
| `Ciencia Ficción` | `CF` | Dos palabras → iniciales |
| `Cine Español` | `CE` | Dos palabras → iniciales |
| `4K UHD` | `4K` | Código corto (hasta 3 caracteres con número): se usa entero |
| `Cine 3D` | `3D` | Código corto: se usa entero |
| `Top 10 Netflix` | `10` | Código corto: se usa entero |
| `Películas 2024` | `2024` | Año (4 cifras que empiezan por 19 o 20): se usa completo |
| `2024` | `2024` | Año, aunque sea la única palabra |
| `1080p HD` | `1H` | "1080p" no es año ni código corto: dos palabras → iniciales |
| `Comedia` | `COM` | Una palabra |
| `Primera temporada` | `PT` | Dos palabras → iniciales |
| `Acciones` | `ACC` | Se admite repetir abreviatura |
| `Series de acción` | `SDA` | Tres palabras → tres iniciales |
| `Una categoría con un nombre muy largo` | `UCC` | Como mucho 3 iniciales |
| `[ES] Drama` | `DRA` | Prefijo entre corchetes |
| `ES - Infantil` | `INF` | Prefijo con guion y espacio |
| `ES: Deportes` | `DEP` | Prefijo con dos puntos |
| `SCI-FI` | `SF` | Guion sin espacio: no es prefijo; dos palabras → iniciales |
| `TV` | `TV` | Una palabra de 2 letras |
| `ES \|` | `ES` | Si al quitar el prefijo no queda texto, no se quita; queda la palabra "es" |
| `★★★` | `★` | Sin letras ni números → primer carácter del nombre |

## 2. `detectPlatform(name: string): PlatformId | null`

Devuelve la plataforma conocida que menciona el nombre, o `null` (FR-021, D-08). Las palabras deben aparecer completas.

| Nombre | Resultado |
|--------|-----------|
| `Series Netflix` | `netflix` |
| `ES \| Netflix` | `netflix` |
| `Series HBO Max` | `hbomax` |
| `HBO` | `hbomax` |
| `Max Originals` | `hbomax` |
| `DISNEY+` | `disney` |
| `Disney Plus` | `disney` |
| `Amazon Prime` | `prime` |
| `Prime Video` | `prime` |
| `Apple TV+` | `appletv` |
| `Movistar+` | `movistar` |
| `Movistar` | `movistar` |
| `SkyShowtime` | `skyshowtime` |
| `Paramount+` | `paramount` |
| `Filmin` | `filmin` |
| `Atresplayer Premium` | `atresplayer` |
| `Netflix y HBO` | `netflix` (la primera que aparece) |
| `Primera temporada` | `null` ("primera" no es "prime") |
| `Maximum` | `null` ("maximum" no es "max") |
| `Comedia` | `null` |
| `Apple` | `null` (el alias es "apple tv") |

## 3. `sideEntries(tab: Tab, sections: Section[], t): SideEntry[]`

- **Entrada**:
  - `sections` son las categorías de la pestaña, tal como las devuelve `getSections(kind)` (orden del proveedor, sin las vacías, "Sin categoría" al final y ya traducida).
  - `t` es la función de traducción, para los nombres de Favoritos y Seguir viendo.
- **Salida**: las entradas en el orden de la tabla.

| `tab` | Resultado |
|-------|-----------|
| `all` | `[fav ♥, continue ▶]` (sin categorías, aunque se pasen) |
| `movie` | `[fav ♥, continue ▶, cat:<id> abbr…]` |
| `series` | `[fav ♥, continue ▶, cat:<id> logo o abbr…]` |
| `live` | `[fav ♥, cat:<id> abbr…]` |
| `settings` | `[]` |

**Casos de prueba**:

- Películas con `[Acción, Comedia]` → 4 entradas, `cat:10` con `abbr` `ACC`.
- Series con `[ES | Netflix, Comedia]` → la primera categoría lleva `logo` `netflix` y la segunda `abbr` `COM`.
- Películas con una categoría llamada `Netflix` → `abbr` `NET`: los logos solo se usan en Series.
- Canales en directo sin categorías → solo `[fav]`.
- Series sin categorías → `[fav, continue]`.

## 4. `favoritesFor(tab: Tab, list: MyListItem[]): MyListItem[]`

Filtra Favoritos según la pestaña. Mantiene el orden recibido (`mylist.list`: del más reciente al más antiguo).

| `tab` | Se queda con |
|-------|--------------|
| `all` | Todo |
| `movie` | `kind === 'movie'` |
| `series` | `kind === 'series'` |
| `live` | `kind === 'live'` |

**Caso de prueba**: lista `[serie s1, película m1, canal c1]`:

- con `all` → los tres, en ese orden;
- con `movie` → `[m1]`;
- con `live` → `[c1]`.

## 5. `continueFor(tab: Tab, list: WatchProgress[]): WatchProgress[]`

Filtra Seguir viendo según la pestaña. Mantiene el orden recibido (`listProgress`).

| `tab` | Se queda con |
|-------|--------------|
| `all` | Todo |
| `movie` | `kind === 'movie'` |
| `series` | `kind === 'episode'` |
| `live`, `settings` | `[]` |

**Caso de prueba**: `[episodio e1, película m1]`:

- con `series` → `[e1]`;
- con `movie` → `[m1]`.

## 6. Lista de plataformas

`KNOWN_PLATFORMS: KnownPlatform[]` se exporta para que las pruebas y `platform-logos.ts` comprueben que hay un logo por cada `id`. Los alias están en [research.md](../research.md) D-08.
