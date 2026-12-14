# Modelo de datos: menú lateral por pestaña y nuevo menú superior con búsqueda

**Feature**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md) · **Investigación**: [research.md](./research.md)

Esta feature **no guarda ningún dato nuevo** del usuario. Todo lo de aquí se calcula al vuelo a partir del catálogo, de Favoritos (antes "Mi lista") y de Seguir viendo, que ya existen. Lo único que vive más que una pantalla es el estado de la pantalla de inicio, guardado en la pila de pantallas mientras la app está abierta.

---

## 1. Pestaña (`Tab`)

```ts
type Tab = 'all' | 'movie' | 'series' | 'live' | 'settings';
```

| Valor | Texto en el menú superior | ¿Tiene menú lateral? |
|-------|---------------------------|----------------------|
| `all` | Todo | Sí |
| `movie` | Películas | Sí |
| `series` | Series | Sí |
| `live` | Canales en directo | Sí |
| `settings` | Ajustes | No (FR-010) |

- El valor `search` desaparece: la búsqueda deja de ser una pestaña (FR-002).
- "🔍 Buscar" es un botón del menú superior, no una pestaña.

## 2. Entrada del menú lateral (`SideEntry`)

```ts
interface SideEntry {
  /** 'fav' | 'continue' | 'cat:<categoryId>' */
  id: string;
  type: 'favorites' | 'continue' | 'category';
  /** Nombre visible: "Favoritos", "Seguir viendo" o el nombre de la categoría. */
  label: string;
  badge: SideBadge;
}

type SideBadge =
  | { type: 'icon'; icon: '♥' | '▶' }
  | { type: 'abbr'; text: string }      // 1–4 caracteres (4 solo con un año), mayúsculas sin tildes
  | { type: 'logo'; platform: PlatformId };
```

**Reglas**

- **Orden y presencia** por pestaña: [research.md](./research.md) D-11 (FR-011 … FR-014).
- **Distintivo** (FR-019 … FR-021):
  - Favoritos lleva `♥` y Seguir viendo lleva `▶`.
  - Una categoría de **Series** cuyo nombre menciona una plataforma conocida lleva `logo`.
  - Cualquier otra categoría lleva `abbr`, calculada con `abbreviate`.
- **La categoría "Sin categoría"** del catálogo (`__none__`) también es una entrada, con su nombre traducido.
- Las abreviaturas repetidas se admiten: el nombre las distingue al desplegar el menú (Edge Cases).

## 3. Plataforma conocida (`KnownPlatform`)

```ts
type PlatformId = 'netflix' | 'hbomax' | 'disney' | 'prime' | 'appletv'
                | 'movistar' | 'skyshowtime' | 'paramount' | 'filmin' | 'atresplayer';

interface KnownPlatform {
  id: PlatformId;
  /** Nombre comercial, para LEEME.md y las pruebas. */
  name: string;
  /** Cada alias es una secuencia de palabras normalizadas, p. ej. ['hbo', 'max']. */
  aliases: string[][];
}
```

- La lista y sus alias están en [research.md](./research.md) D-08.
- Viven en `src/core/side-menu.ts`, sin imágenes.
- La imagen de cada una está en `assets/platforms/<id>.svg` (o `.png`), y la tabla id → imagen en `src/app/components/platform-logos.ts` (D-09).

## 4. Estado de la pantalla de inicio

Guardado en los parámetros de la pantalla de inicio (`router.updateParams`). Se pierde al cerrar la app: la spec pide que no se recuerde entre sesiones (Supuestos). También vuelve a su valor inicial al actualizar el catálogo desde Ajustes, que vuelve a montar la pantalla de inicio en la pestaña Ajustes; por eso la entrada elegida nunca apunta a una categoría que ya no existe.

```ts
interface HomeParams {
  tab: Tab;              // por defecto 'all' (FR-001)
  side: string | null;   // id de la SideEntry elegida; null = vista general
  query: string;         // texto de la lupa; '' = sin resultados en pantalla
  sideFocus?: boolean;   // marca de un solo uso: la entrada se acaba de elegir (SideView pide el foco y la borra)
}
```

Además, mientras está montada, la pantalla de inicio lleva:

- `searchOpen: boolean`: el campo de la lupa está visible. Puede estar abierto con `query` vacío, recién pulsada la lupa.
- `restoreFocus`: la posición del foco guardada al abrir la búsqueda, con `spatial.previous()`; si no hay una posición válida en el contenido, el botón 🔍.

`sideFocus` es un parámetro de pantalla, no un dato guardado.

### Transiciones

| Desde | Acción | Hacia |
|-------|--------|-------|
| Arranque con sesión | Se abre la app | `tab: 'all'`, `side: null`, `query: ''` (FR-001) |
| Cualquier estado | Pulsar otra pestaña | `tab: nueva`, `side: null`, búsqueda cerrada y `query: ''` (FR-024, Edge Cases) |
| `side` ≠ null | Pulsar la pestaña activa, o Atrás | `side: null`, vista general (FR-027) |
| Cualquier pestaña excepto Ajustes | Elegir una entrada del menú lateral | `side: id`, `sideFocus: true`, foco en el primer elemento de la rejilla (FR-025); si la entrada está vacía, foco en la pestaña activa del menú superior (research D-15) |
| Pantalla apilada (ficha, "Ver todo", "Buscar en…") | Elegir una entrada del menú lateral | `router.popToRoot({ side: id, query: '', sideFocus: true })`, sin foco: se cierran las pantallas de encima, se muestra la rejilla y `SideView` pide el foco igual que en la fila anterior (FR-010a) |
| Búsqueda cerrada | Pulsar 🔍 | `searchOpen: true`, foco en el campo; la pestaña no cambia (FR-004) |
| `searchOpen`, `query` vacío | Escribir | `query: texto`; tras 300 ms, resultados en lugar del contenido; menú lateral oculto (FR-006) |
| `query` ≠ '' | Borrar todo el texto, o Atrás | `searchOpen: false`, `query: ''`; contenido y foco como estaban (FR-007) |
| `searchOpen`, `query` vacío | Atrás | `searchOpen: false`; foco donde estaba |
| `side: null`, búsqueda cerrada | Atrás | Lo de siempre: en la TV sale de la app; en Windows no hace nada |

## 5. Datos guardados del usuario (sin cambios)

| Dato | Dónde | Cambio |
|------|-------|--------|
| Favoritos (antes Mi lista) | `mylist` por cuenta ([mylist.ts](../../src/core/mylist.ts)) | Ninguno. Solo cambia el texto visible (FR-029, SC-009) |
| Seguir viendo | `progress` por cuenta ([progress.ts](../../src/core/progress.ts)) | Ninguno. Ahora también se filtra por pestaña (`continueFor`) |
| Catálogo y categorías | Instantánea en IndexedDB ([catalog-store.ts](../../src/core/catalog-store.ts)) | Ninguno. Las categorías se muestran también en el menú lateral |

## 6. Filtros por pestaña

| Función | Todo | Películas | Series | Canales en directo |
|---------|------|-----------|--------|--------------------|
| `favoritesFor` | Todos | `kind = 'movie'` | `kind = 'series'` | `kind = 'live'` |
| `continueFor` | Todos | `kind = 'movie'` | `kind = 'episode'` | — (no hay entrada) |

El orden es el mismo que hoy:

- Favoritos: del más reciente al más antiguo.
- Seguir viendo: por última vez visto.
