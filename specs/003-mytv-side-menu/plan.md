# Plan de implementación: MyTv – Menú lateral por pestaña y nuevo menú superior con búsqueda

**Rama**: `feat/003-menu-mytv` (carpeta de la feature: `specs/003-mytv-side-menu`) | **Fecha**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

**Entrada**: especificación de la feature en `/specs/003-mytv-side-menu/spec.md`

## Resumen

La pantalla de inicio de MyTv cambia de menú, en la TV y en Windows:

- **Menú superior**: `🔍 Buscar · Todo · Películas · Series · Canales en directo · Ajustes`. Se abre en **Todo**. La lupa abre un campo **dentro de la barra** y busca películas y series de todo el catálogo **sin cambiar de pestaña**. Al cerrar la búsqueda, todo queda como estaba.
- **Menú lateral** en Todo, Películas, Series y Canales en directo, también en las fichas, en "Ver todo" y en "Buscar en…":
  - cerrado muestra **♥**, **▶**, abreviaturas de 2–3 letras o, en Series, el **logo oficial** de la plataforma;
  - al recibir el foco (← desde el contenido) o el ratón, se despliega **por encima** del contenido con los nombres;
  - elegir una entrada muestra solo eso en una **rejilla**.
- **"Mi lista" pasa a llamarse "Favoritos"**, sin tocar los datos guardados.

Enfoque técnico ([research.md](./research.md)):

- **Un único componente `SideMenu`**. Lo pintan la pantalla de inicio y la raíz de la app (para las pantallas apiladas). Las opciones son siempre las de la pestaña activa (D-01). Elegir desde una ficha cierra las pantallas de encima con `router.popToRoot` (D-02).
- **Tres añadidos pequeños a la navegación espacial**: zonas que no se alcanzan saltando (`hop: false`), zonas ocultas ignoradas y `previous()` para devolver el foco (D-03). Más un manejador de teclas propio del menú lateral (D-04).
- **La lupa no desmonta la pestaña**: la oculta mientras hay resultados. Así la vista, el desplazamiento y el foco se conservan solos (D-06). La pantalla de resultados se reutiliza de la búsqueda actual (D-14).
- **Lógica pura y probada** en `src/core/side-menu.ts`: abreviaturas, reconocimiento de plataformas por palabras completas, entradas por pestaña y filtros de Favoritos y Seguir viendo (D-07, D-08, D-11).
- **Logos oficiales** en `assets/platforms/`, metidos en `app.js` al compilar, con su procedencia anotada (D-09).

## Contexto técnico

**Lenguaje y versión**: TypeScript 5.x (interfaz y lógica), igual que las specs 001 y 002. CSS sin preprocesador.

**Dependencias principales**:

- Ya existentes: `preact`, `esbuild` y `vitest` (y `electron` para Windows).
- **No se añade ninguna.**

**Almacenamiento**: sin datos nuevos.

- Favoritos usa la clave `mylist` y Seguir viendo la clave `progress`, como hasta ahora ([data-model.md](./data-model.md) §5).
- El estado de la pantalla de inicio (pestaña, entrada elegida, texto buscado) vive en la pila de pantallas mientras la app está abierta.

**Pruebas**:

- Vitest para `src/core/side-menu.ts`, con la tabla de ejemplos de [contracts/menu-lateral-logica.md](./contracts/menu-lateral-logica.md), y la paridad de textos ES/EN que ya existe.
- Servidor Xtream simulado ampliado con categorías de prueba.
- Validación final usando la app con [quickstart.md](./quickstart.md), en Windows y en la TV.

**Plataformas**:

- TV LG webOS: Chromium 53, con el mando.
- Windows 10/11: Electron, con teclado y ratón.
- Interfaz fija de 1920×1080. El CSS solo usa flexbox y márgenes (sin Grid, `gap` ni `sticky`).

**Tipo de proyecto**: app de TV y de escritorio, dentro del proyecto único de la spec 001.

**Objetivos de rapidez**:

- El menú lateral muestra los nombres en menos de 0,5 s (SC-003); la transición dura unos 150 ms.
- Desde la vista general, cualquiera de las 10 primeras categorías está a 11 pulsaciones como mucho (SC-002 pide ≤ 12).
- Los resultados de la lupa aparecen 300 ms después de la última tecla, como hoy.

**Restricciones**:

- No mover ni redimensionar el contenido al desplegar el menú (FR-017).
- Los logos van incluidos en la app; no se descargan (Supuestos).
- No guardar datos nuevos ni recordar la entrada elegida entre sesiones.
- Todos los textos, en español y en inglés.

**Alcance**:

- 1 componente nuevo (`SideMenu`) y 1 módulo de lógica nuevo.
- 2 pantallas modificadas (inicio y búsqueda) y 4 piezas de navegación con cambios pequeños.
- 7 textos nuevos o cambiados, y 10 logos.

## Comprobación de la constitución

*PUERTA: debe cumplirse antes de la Fase 0 y volver a comprobarse tras la Fase 1.*

| Principio | Cómo se cumple | Estado |
|-----------|----------------|--------|
| **I. Simplicidad ante todo** | Sin dependencias nuevas. Un único componente de menú para todas las pantallas. Se reutilizan la rejilla, las filas, los botones, el campo de texto, las tarjetas y la pila de pantallas. La búsqueda de la lupa reutiliza la actual. La navegación espacial solo gana tres añadidos pequeños, justificados abajo. Los logos van dentro de `app.js` con una línea de configuración, sin copiar carpetas. | ✅ (con justificaciones) |
| **II. Español de España, con opción de inglés** | Los 7 textos nuevos o cambiados están en `es.json` y `en.json` ([contracts/navegacion.md](./contracts/navegacion.md) §8). La prueba de paridad que ya existe lo comprueba. SC-010 se valida en [quickstart.md](./quickstart.md) §8.3. | ✅ |
| **III. Cero alcance fantasma** | Solo lo que piden la spec y sus aclaraciones. Las tres interpretaciones necesarias quedan escritas en [research.md](./research.md) D-15. No se reordenan ni ocultan categorías, no se cambian fichas, reproductor ni Ajustes, y los canales no entran en la lupa. | ✅ |
| **IV. Verificable por una persona no técnica** | [quickstart.md](./quickstart.md) §4–§8 recorre cada historia y cada criterio de éxito con pasos "hago / veo" usando la app. Solo §1–§3 son preparación para el responsable. | ✅ |
| **V. Respeto por los datos del usuario** | No se pide ni se guarda nada nuevo. Favoritos conserva los datos de Mi lista sin migración (SC-009). No hay secretos en el código. | ✅ |
| Restricciones: dependencias con motivo | No se añade ninguna. | ✅ |
| Restricciones: URLs y credenciales del usuario | Sin cambios: las sigue introduciendo el usuario. | ✅ |

**Resultado antes de la Fase 0**: SE CUMPLE.

**Nueva comprobación tras la Fase 1**: SE CUMPLE. El modelo de datos confirma que no hay datos nuevos. Los contratos no añaden funciones fuera de la spec. Los textos nuevos de los mensajes de vacío son los que da la propia spec (FR-028).

## Estructura del proyecto

### Documentación (esta feature)

```text
specs/003-mytv-side-menu/
├── spec.md
├── plan.md                      # Este fichero
├── research.md                  # Fase 0: decisiones D-01 … D-16
├── data-model.md                # Fase 1: entradas, plataformas, estado del inicio y transiciones
├── quickstart.md                # Fase 1: preparar datos y validar usando la app
├── contracts/
│   ├── navegacion.md            # Menú superior, lupa, menú lateral, teclas, ratón, piezas de navegación, textos
│   └── menu-lateral-logica.md   # abbreviate, detectPlatform, sideEntries, favoritesFor, continueFor + ejemplos
├── checklists/
│   └── requirements.md
└── tasks.md                     # Fase 2 (/speckit-tasks; este comando no lo crea)
```

### Código fuente (raíz del repositorio)

Solo se listan los ficheros nuevos (➕) o modificados (✏️) por esta feature.

```text
src/
├── core/
│   ├── side-menu.ts             ➕ abbreviate, detectPlatform, KNOWN_PLATFORMS, sideEntries,
│   │                               favoritesFor, continueFor (contracts/menu-lateral-logica.md)
│   └── i18n/ (es.json, en.json) ✏️ Favoritos en home.myList y detail.*; side.favorites, side.continue,
│                                   side.emptyFavorites, side.emptyContinue
├── app/
│   ├── App.tsx                  ✏️ SideMenu y clase has-side en Category, Search, MovieDetail,
│   │                               SeriesDetail y ChannelGuide (research D-01)
│   ├── components/
│   │   ├── SideMenu.tsx         ➕ zona side-menu (hop: false), distintivos, apertura, desplazamiento,
│   │   │                           manejador de teclas, ratón (research D-04, D-05)
│   │   └── platform-logos.ts    ➕ id de plataforma → imagen (research D-09)
│   ├── nav/
│   │   ├── router.ts            ✏️ root(), popToRoot(patch, focus?)
│   │   ├── spatial.ts           ✏️ hop: false, zonas ocultas ignoradas, previous()
│   │   ├── useZone.ts           ✏️ pasa hop
│   │   └── keys.ts              ✏️ Atrás en un campo de texto llega a los manejadores
│   └── screens/
│       ├── Home.tsx             ✏️ menú superior nuevo, campo de la lupa, estado {tab, side, query},
│       │                           SideView (rejilla de la entrada), contenido oculto durante la búsqueda
│       └── Search.tsx           ✏️ SearchResults reutilizable, useDebounced; fuera `embedded`
├── styles/app.css               ✏️ menú lateral (cerrado/abierto, transición, distintivos, logos),
│                                   has-side, campo de la lupa en la barra
└── globals.d.ts                 ✏️ módulos *.svg y *.png

assets/platforms/                ➕ netflix, hbomax, disney, prime, appletv, movistar, skyshowtime,
                                    paramount, filmin, atresplayer (.svg o .png) + LEEME.md (procedencia)

tools/
├── build.mjs                    ✏️ loader dataurl para .svg y .png
└── mock-data/catalog.json       ✏️ categorías de prueba (research D-16)

tests/unit/side-menu.test.ts     ➕
```

**Decisión de estructura**: se mantiene el proyecto único de las specs 001 y 002.

- La lógica sin interfaz va en `src/core/` y se prueba con Vitest.
- La interfaz va en `src/app/`.
- Las imágenes incluidas van en `assets/`, igual que el logo de la app.

No se toca nada de `webos/` ni de `windows/`: el cambio es solo de la interfaz, común a las dos plataformas.

## Orden de implementación (guía para /speckit-tasks)

1. **Base**:
   - lógica `src/core/side-menu.ts` con sus pruebas;
   - textos ES/EN;
   - datos de prueba del servidor simulado.
2. **Navegación**: `router.root` y `router.popToRoot`; `hop: false`, zonas ocultas y `previous()` en spatial; Atrás en los campos de texto.
3. **US2 – Menú superior y lupa**: nuevo orden de pestañas y fuera la pestaña "Buscar"; `SearchResults` y `useDebounced`; campo en la barra; contenido oculto durante la búsqueda; devolución del foco.
4. **US1 – Menú lateral**:
   - `SideMenu` con abreviaturas y su manejador de teclas;
   - `SideView` con la rejilla;
   - el menú en las pantallas apiladas;
   - ratón en Windows;
   - CSS.
5. **US3 – Todo**: Favoritos y Seguir viendo de todas las pestañas.
6. **US4 – Logos**: conseguir y revisar los 10 logos oficiales, anotar su procedencia en `LEEME.md`, compilación con `dataurl`, `platform-logos.ts` y distintivo de logo en Series.
7. **Favoritos**: comprobar el cambio de nombre en toda la app.
8. **Cierre**: validación completa con [quickstart.md](./quickstart.md) en Windows y en la TV, y revisión contra la constitución.

## Riesgos conocidos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| No hay un logo oficial limpio (SVG) de alguna plataforma, o su licencia no permite incluirlo | US4 incompleta para esa plataforma | Se usa el PNG oficial de su kit de prensa. Cada fichero se revisa y se anota en `LEEME.md`. Si alguno no se puede incluir, se avisa al usuario antes de seguir (no se sustituye por otra cosa sin preguntar) |
| Los logos oscuros no se ven sobre el fondo oscuro | Logos poco reconocibles | Caja de fondo claro redondeado detrás de cada logo (research D-09) |
| `offsetParent` no detecta como oculta alguna zona en Chromium 53 | El foco podría saltar a contenido oculto durante la búsqueda | El contenido se oculta con `display: none`, el caso más fiable. Se comprueba en la TV (quickstart §4.5) |
| Mantener montada la pestaña durante la búsqueda gasta memoria en la TV | Lentitud con catálogos grandes | Las filas y la rejilla ya solo pintan lo visible. Lo oculto no se pinta |
| El teclado virtual de webOS se queda con la tecla Atrás | La primera pulsación solo cierra el teclado | Es el comportamiento del sistema. La segunda pulsación cierra la búsqueda. Se anota en quickstart §4.6 si ocurre |
| Proveedor con cientos de categorías | El menú lateral tarda en pintarse | Cada entrada es un elemento ligero. Si en la TV se nota lentitud, se pintan solo las visibles, como en las filas (se decide al validar, sin hacerlo antes por si acaso) |
| El ratón da el foco al menú al pasar por encima y se pierde la posición anterior | El foco no vuelve a su sitio al sacar el ratón | La posición se guarda al entrar el ratón, antes de enfocar la entrada (research D-05). Se prueba en quickstart §5.26 |

## Complejidad justificada

> Complejidad añadida que exige justificación (Principio I).

| Complejidad | Por qué hace falta | Alternativa más simple descartada porque |
|-------------|--------------------|------------------------------------------|
| 10 logos oficiales + loader `dataurl` en la compilación | La spec pide el logo de cada plataforma, incluido en la app (FR-021, Supuestos), y el usuario eligió los oficiales | Dibujar distintivos con texto: descartado por el usuario. Copiar la carpeta a `dist`: obliga a cuidar las rutas en webOS y en Electron |
| Opción `hop: false` en las zonas | Sin ella, la flecha abajo desde el menú superior podría caer en el menú lateral (FR-018a) | Una capa propia para el menú: bloquearía el contenido y el menú superior |
| Zonas ocultas ignoradas + `previous()` | Para que, al cerrar la lupa, vista, desplazamiento y foco queden como estaban (FR-007, SC-005) | Desmontar y reconstruir la pestaña: se pierde el desplazamiento y hay que guardarlo a mano en cada tipo de lista |
| `router.popToRoot` | Elegir una entrada desde una ficha la cierra y muestra la rejilla (FR-010a) | Llamar a `back()` varias veces: pinta cada pantalla intermedia y mueve el foco por ellas |
