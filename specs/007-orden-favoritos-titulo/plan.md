# Plan de implementación: MyTv – Ordenar el contenido, canales favoritos a mano y título en el reproductor

**Rama**: `feat/007-orden-favoritos-titulo` (carpeta de la feature: `specs/007-orden-favoritos-titulo`) | **Fecha**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

**Entrada**: especificación de la feature en `/specs/007-orden-favoritos-titulo/spec.md`

## Resumen

Tres mejoras pequeñas sobre lo que ya hay:

1. Un desplegable para ordenar películas y series en categorías y búsquedas, recordado por perfil, y la valoración en todas las tarjetas.
2. El nombre de lo que se está viendo arriba a la izquierda, junto a los controles.
3. Un botón en el panel del canal para marcarlo como favorito sin reproducirlo.

Enfoque técnico ([research.md](./research.md)):

- **El año de estreno sale de lo que ya se descarga.**
  - En las series, del campo `releaseDate` de la lista: el 97,5 % lo trae.
  - En las películas, del nombre: el proveedor no da el año en la lista, pero el 95,7 % lo lleva en el nombre.
  - No se abre ninguna ficha ni se usa ningún servicio nuevo (D-01, D-02).
- **Un módulo de orden puro** (`src/core/sort.ts`) que usan igual las categorías y las búsquedas. Está pensado para la TV: claves calculadas una vez y orden solo al cambiar algo (D-03, D-04).
- **El desplegable reutiliza el cuadro de diálogo** que ya existe, con una variante en columna (D-06).
- **El título del episodio se extrae** del texto del proveedor, que nunca lo da limpio: "Veep 1080p - S01E02 - Yogur helado" (D-11).
- **El favorito del panel** llama a la misma función que la Guía. No cambian ni el almacenamiento ni el servicio (D-12, D-13).
- **Sin dependencias nuevas** y sin cambios en el servicio de cuentas.

## Contexto técnico

**Lenguaje y versión**: TypeScript 5.x en la app. JavaScript en el proceso principal de Electron, que no cambia.

**Dependencias principales**: las ya existentes (`preact`, `electron`, mpv incluido). Ninguna nueva.

**Almacenamiento** ([data-model.md](./data-model.md)):

- Una clave nueva por perfil en el dispositivo, `mytv.v1.sort.<perfil>` (§1).
- Un campo opcional nuevo en los títulos del catálogo guardado, `year` (§2).
- Los favoritos de canales no cambian (§5).

**Pruebas**:

- Vitest para la lógica: orden, año, título del episodio, valoración, mapeo del proveedor y borrado al cerrar sesión y al eliminar el perfil ([contracts/orden.md](./contracts/orden.md)).
- Validación final usando la app con [quickstart.md](./quickstart.md), en Windows y en la TV.

**Plataformas**: TV LG webOS 4.0+ (Chromium 53) y Windows 10/11 (Electron y mpv).

**Tipo de proyecto**: app de TV y de escritorio. El servicio de cuentas no se toca.

**Objetivos de rapidez**:

- La lista se ve reordenada en menos de 2 s en la TV, también en la categoría más grande (8 621 películas) y en una búsqueda muy general (unos 33 000 títulos) (SC-003).
- Mover el foco por una lista ordenada va igual de fluido que hoy: no se vuelve a ordenar.

**Restricciones**:

- Chromium 53:
  - `Array.prototype.sort` no es estable;
  - sin CSS Grid, `gap` ni `sticky`;
  - `localeCompare` es lento.
- Lo guardado solo se amplía (spec 006): una versión anterior debe poder leerlo.
- La cuenta de IPTV admite una sola conexión: las pruebas se hacen de dispositivo en dispositivo.

**Alcance**:

- 1 módulo nuevo de lógica, `sort.ts`, y otro pequeño, `now-playing.ts`;
- 8 componentes o pantallas con cambios;
- 8 textos nuevos en dos idiomas.

## Comprobación de la constitución

*PUERTA: debe cumplirse antes de la Fase 0 y volver a comprobarse tras la Fase 1.*

| Principio | Cómo se cumple | Estado |
|-----------|----------------|--------|
| **I. Simplicidad ante todo** | Sin dependencias ni cambios en el servicio. Se reutilizan el cuadro de diálogo, los botones, las tarjetas y `toggle` de favoritos. El año del nombre no se guarda. No se construye ordenar en trozos mientras la TV no lo pida (D-04). La complejidad que añade se justifica abajo. | ✅ (con justificaciones) |
| **II. Español de España, con opción de inglés** | Los 8 textos nuevos y el formato de la valoración están en los dos idiomas ([contracts/pantallas.md](./contracts/pantallas.md) §5). La prueba de paridad los comprueba. La abreviatura del episodio también se traduce ("T2 E5" / "S2 E5"). | ✅ |
| **III. Cero alcance fantasma** | Solo lo que pide la spec. No se limpian etiquetas como "1080p" de los nombres, no se ordenan canales ni Favoritos, y no hay filtros ni atajos del mando. La regla de "Episodio N" (D-11) es una forma de entender "título del episodio", y la ha confirmado el usuario. | ✅ |
| **IV. Verificable por una persona no técnica** | [quickstart.md](./quickstart.md) §3–§6 recorre los 7 criterios de éxito con pasos "hago / veo". | ✅ |
| **V. Respeto por los datos del usuario** | El único dato nuevo es el orden elegido. Se queda en el dispositivo y se borra al cerrar sesión o eliminar el perfil (spec, Assumptions). La medición del proveedor se hizo en modo lectura, con `.env.local`, y no se ha guardado nada en el repositorio. | ✅ |
| Restricciones: dependencias con motivo | Ninguna nueva. | ✅ |

**Resultado antes de la Fase 0**: SE CUMPLE.

**Nueva comprobación tras la Fase 1**: SE CUMPLE. El diseño solo guarda la preferencia de orden (FR-010) y un campo del catálogo que ya enviaba el proveedor.

**Confirmado con el usuario (2026-12-21)**:

- SC-003 pasa de "3 pulsaciones o menos" a "6 pulsaciones como mucho", porque con cinco opciones en columna la más lejana cuesta 6 ([research.md, nota sobre SC-003](./research.md#nota-sobre-sc-003)).
- Se mantiene la regla de "Episodio N" (D-11).

**Desviaciones al implementar (2026-12-21)**: ninguna toca un principio.

- El botón de orden de `Category` comparte zona con "Buscar en esta categoría" (Principio I: no se añade una zona más).
- `.screen-search` compacta título y margen para dejar sitio al botón (maquetación, sin texto ni función nueva).
- El proveedor simulado quita `releasedate` de la lista de películas, como el real.

## Estructura del proyecto

### Documentación (esta feature)

```text
specs/007-orden-favoritos-titulo/
├── spec.md
├── plan.md                      # Este fichero
├── research.md                  # Fase 0: mediciones del proveedor y decisiones D-01 … D-15
├── data-model.md                # Fase 1: preferencia de orden, año, tarjeta y título en reproducción
├── quickstart.md                # Fase 1: preparar y validar usando la app
├── contracts/
│   ├── orden.md                 # sort.ts, año, mapeo, valoración, now-playing.ts y casos de prueba
│   └── pantallas.md             # Desplegable, tarjetas, reproductor, panel del canal y textos
├── checklists/
│   └── requirements.md
└── tasks.md                     # Fase 2 (/speckit-tasks; este comando no lo crea)
```

### Código fuente (raíz del repositorio)

Solo se listan los ficheros nuevos (➕) o modificados (✏️).

```text
src/
├── core/
│   ├── sort.ts                  ➕ SortOrder, releaseYear, yearFromName, sortItems, get/setSortOrder
│   ├── now-playing.ts           ➕ episodeTitle y nowPlayingTitle
│   ├── types.ts                 ✏️ CatalogItem.year
│   ├── xtream.ts                ✏️ mapMovies y mapSeries leen el año del catálogo
│   ├── account-store.ts         ✏️ signOutLocal borra el prefijo sort.
│   ├── profiles.ts              ✏️ removeProfile borra el orden del perfil
│   └── i18n/ (index.ts, es.json, en.json)   ✏️ formatRating y textos nuevos
├── app/
│   ├── components/
│   │   ├── SortButton.tsx       ➕ botón "Orden: …" y apertura de la ventana de opciones
│   │   ├── Dialog.tsx           ✏️ variante en columna (layout: 'column')
│   │   ├── Card.tsx             ✏️ CardData.rating; itemToCard la rellena; línea del nombre con la valoración
│   │   └── ChannelPanel.tsx     ✏️ botón de favoritos delante de "Programación"; onFavoriteChange
│   ├── player/Controls.tsx      ✏️ ControlsTop recibe y pinta el título
│   └── screens/
│       ├── Category.tsx         ✏️ desplegable en Películas y Series; lista ordenada
│       ├── Search.tsx           ✏️ SearchResults: desplegable y orden por grupo
│       ├── Home.tsx             ✏️ SideView: desplegable en categorías; selección al quitar un favorito; progressCard con valoración
│       └── Player.tsx           ✏️ pasa nowPlayingTitle a ControlsTop
└── styles/app.css               ✏️ línea del nombre con valoración, título del reproductor y diálogo en columna

tools/mock-data/catalog.json     ✏️ saga con año en el nombre, años engañosos, releaseDate en la lista y episodios con el formato real
tests/unit/                      ➕ sort, now-playing   ✏️ xtream-mapping, i18n, account-store, profiles
```

**Decisión de estructura**: se mantiene el reparto actual. La lógica que se puede probar sin pantalla va a `src/core/`, y las pantallas solo la usan. `service/`, `webos/`, `windows/` y `src/platform/` no cambian.

## Orden de implementación (guía para /speckit-tasks)

1. **Base común**:
   - `sort.ts` y `now-playing.ts`, con sus pruebas;
   - `CatalogItem.year` en el mapeo;
   - `formatRating` y textos nuevos;
   - borrado de la preferencia;
   - datos del proveedor simulado.
2. **US1 – Ordenar**:
   - variante en columna de `Dialog`;
   - `SortButton`;
   - desplegable en las tres pantallas (Category, SideView y SearchResults);
   - valoración en las tarjetas.

   **Puerta**: la prueba de rapidez en la TV (quickstart §3, SC-003) antes de dar la historia por buena. Si no se cumple, se aplica la alternativa de D-04.
3. **US2 – Título en el reproductor**: `ControlsTop` y `Player.tsx`. Solo necesita `now-playing.ts`.
4. **US3 – Favorito desde el panel**: `ChannelPanel` y la selección en `SideView` (FR-022a). Es independiente de US1 y US2.
5. **Cierre**: validación completa con [quickstart.md](./quickstart.md) y revisión contra la constitución.

**Dependencias entre historias**: ninguna, salvo la base común.

- US2 y US3 se pueden hacer en cualquier orden.
- US1 y US3 tocan `Home.tsx` (`SideView`), así que conviene no hacerlas a la vez.

## Riesgos conocidos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Ordenar 8 600 o 33 000 títulos tarda más de 2 s en la TV | Se incumple SC-003 y la app parece colgada | Claves calculadas una vez, nada de `localeCompare` y orden solo al cambiar algo (D-04). Se mide en la TV antes de cerrar US1. Si no basta, ordenar en trozos |
| El proveedor cambia el formato de los nombres o de los títulos de los episodios | Años o títulos de episodio mal sacados | La regla del año acierta con todos los casos medidos. Si no se reconoce un código `S01E01`, se muestra el título tal cual (D-11) |
| Catálogo guardado por la versión anterior, sin `year` | Hasta 24 h con el orden por fecha de las series casi sin año | Ajustes → Actualizar contenido tras instalar (quickstart §2) |
| Las valoraciones son enteras | Muchos empates; "★ 7,0" en vez de "★ 7" | Desempate alfabético (FR-007). El formato es el que pide FR-012a |
| Cambios en `Dialog.tsx`, que usan todos los cuadros | Regresiones en las confirmaciones | La variante en columna es opcional y por defecto todo sigue igual. Se revisa un cuadro de confirmación al cerrar |

## Complejidad justificada

> Complejidad añadida que exige justificación (Principio I).

| Complejidad | Por qué hace falta | Alternativa más simple descartada porque |
|-------------|--------------------|------------------------------------------|
| Sacar el año del nombre de las películas | El proveedor no envía el año de las películas en la lista (0 de 24 354) | Solo el campo del catálogo dejaría sin año al 100 % de las películas. Abrir cada ficha está descartado en la spec |
| Extraer el título del episodio del texto del proveedor | Ningún episodio de la muestra trae el título limpio (419 de 419 llevan `S01E01` dentro) | Mostrarlo tal cual repite la serie y el código: "Veep 1080p · T1 E2 · Veep 1080p - S01E02 - Yogur helado" |
| Claves calculadas una vez y desempate por posición | La TV es lenta y su `sort` no es estable | Un `sort` directo con `localeCompare` puede pasar de 2 s en la TV y dar órdenes distintos en cada pantalla |
| Variante en columna del cuadro de diálogo | Cinco opciones con textos largos no caben en una fila | Un componente nuevo de lista repetiría la gestión del foco, de Atrás y del ratón que ya tiene `Dialog` |
