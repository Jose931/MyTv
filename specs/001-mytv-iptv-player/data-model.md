# Modelo de datos (Fase 1): MyTv

**Fecha**: 2026-12-09 | **Plan**: [plan.md](./plan.md) | **Spec**: [spec.md](./spec.md)

Todo se guarda **solo en el dispositivo** (FR-004, FR-035). No hay servidor propio. Los datos del
proveedor se obtienen con la API descrita en [contracts/xtream-api.md](./contracts/xtream-api.md).

## Almacenamiento

| Dónde | Clave | Contenido | Ámbito |
|-------|-------|-----------|--------|
| localStorage | `mytv.v1.session` | `Session` activa (o ausente) | dispositivo |
| localStorage | `mytv.v1.accounts` | `AccountRecord[]` conocidas (sin contraseña) | dispositivo |
| localStorage | `mytv.v1.prefs` | `DevicePrefs` | dispositivo |
| localStorage | `mytv.v1.errorlog` | `ErrorLogEntry[]` (máx. 50) | dispositivo |
| localStorage | `mytv.v1.acc.<accountId>.progress` | `WatchProgress[]` | cuenta |
| localStorage | `mytv.v1.acc.<accountId>.mylist` | `MyListItem[]` | cuenta |
| IndexedDB `mytv` / store `catalog` | `<accountId>` | `CatalogSnapshot` | cuenta |

- `accountId` = `normalizedServer + "|" + username`, codificado con `encodeURIComponent`.
  Identifica la cuenta para FR-027: misma pareja servidor + usuario → mismos datos.
- El prefijo `v1` permite cambiar el formato en el futuro sin leer datos incompatibles.

---

## Account (Cuenta)

La cuenta con la que se accede. Se compone de dos registros: `AccountRecord` (persistente, sin
contraseña) y `Session` (la cuenta activa, con contraseña).

**AccountRecord**

| Campo | Tipo | Notas |
|-------|------|-------|
| `id` | string | `accountId` |
| `server` | string | servidor normalizado, p. ej. `http://proveedor.tv:8080` |
| `username` | string | |
| `lastLoginAt` | number (ms) | |

**Session**

| Campo | Tipo | Notas |
|-------|------|-------|
| `accountId` | string | |
| `server` | string | normalizado |
| `username` | string | |
| `password` | string | solo aquí; se borra al cerrar sesión (FR-008) |
| `expiresAt` | number (ms) \| null | de `user_info.exp_date`; `null` = sin caducidad |
| `status` | `'active' \| 'expired' \| 'rejected'` | ver transiciones |
| `maxConnections` | number | de `user_info.max_connections` |
| `liveFormat` | `'m3u8' \| 'ts'` | elegido de `allowed_output_formats` (R-06) |

El cierre del aviso de caducidad **no se guarda**: vive en memoria hasta que se cierra la app,
así que el aviso vuelve a salir en cada apertura (FR-006).

**Validación / normalización del servidor** (edge case "servidor mal escrito"):

1. Quitar espacios al principio y al final.
2. Si no empieza por `http://` o `https://`, anteponer `http://`.
3. Quitar barras finales y cualquier ruta `player_api.php` o `get.php` que se haya pegado.
4. Debe quedar una URL válida con host; si no, "Revisa la dirección del servidor".

Usuario y contraseña: obligatorios, se recortan espacios exteriores.

**Transiciones de estado**

```text
(sin sesión) ──Entrar OK──▶ active
active ──exp_date pasado / status≠Active / auth=0──▶ expired | rejected
expired | rejected ──mensaje + pantalla de acceso──▶ (sin sesión)   [se conservan Mi lista,
                                                                     Seguir viendo, idioma]
active ──Cerrar sesión (confirmado)──▶ (sin sesión)                  [se borra la contraseña]
```

- `expired`: `exp_date` en el pasado o `status = "Expired"`. Mensaje: "Tu servicio caducó el
  dd/mm/aaaa".
- `rejected`: `auth = 0` o `status` en `Banned`/`Disabled`. Mensaje: "El proveedor ha rechazado
  tus credenciales".
- Aviso de caducidad (FR-006): al abrir la app, si `expiresAt - ahora ≤ 7 días` y `> 0`.

## Category (Categoría)

| Campo | Tipo | Notas |
|-------|------|-------|
| `id` | string | `category_id` del proveedor |
| `kind` | `'live' \| 'movie' \| 'series'` | |
| `name` | string | `category_name` |
| `order` | number | posición en la respuesta del proveedor (FR-012) |

- Las categorías **sin títulos no se muestran** (edge case).
- Un título cuyo `category_id` no existe o es nulo va a una categoría "Sin categoría"/"Uncategorized"
  (texto traducido), al final.

## CatalogItem (Película, Serie, Canal en directo)

Forma compacta común, pensada para 50.000 elementos en memoria.

| Campo | Tipo | Película | Serie | Canal |
|-------|------|:-:|:-:|:-:|
| `id` | string (`stream_id` / `series_id`) | ✓ | ✓ | ✓ |
| `kind` | `'movie' \| 'series' \| 'live'` | ✓ | ✓ | ✓ |
| `name` | string | ✓ | ✓ | ✓ |
| `search` | string (nombre en minúsculas sin acentos) | ✓ | ✓ | ✓ |
| `categoryId` | string | ✓ | ✓ | ✓ |
| `image` | string \| null (carátula o logotipo) | ✓ | ✓ | ✓ |
| `addedAt` | number (s) \| null (`added` / `last_modified`) | ✓ | ✓ | – |
| `rating` | number \| null | ✓ | ✓ | – |
| `ext` | string (`container_extension`) | ✓ | – | – |
| `num` | number (orden del proveedor) | – | – | ✓ |
| `epgId` | string \| null (`epg_channel_id`) | – | – | ✓ |

**Ordenación** (FR-011, FR-012): canales por `num` (o posición del proveedor); películas y series
por `addedAt` descendente, y alfabéticamente (`localeCompare` en español) si el proveedor no da la
fecha.

**CatalogSnapshot** (IndexedDB, uno por cuenta)

| Campo | Tipo |
|-------|------|
| `accountId` | string |
| `fetchedAt` | number (ms) — "última actualización" para la regla de 24 h (FR-013) |
| `categories` | `Category[]` |
| `live`, `movies`, `series` | `CatalogItem[]` |

Al actualizar, la instantánea **se sustituye completa** solo si las 6 descargas terminan bien; si
alguna falla, se conserva la anterior.

## Ficha (bajo demanda, no se guarda)

**MovieDetail** (`get_vod_info`): `plot`, `year` (de `releasedate`), `rating`, `cover`, `duration`,
`genre`. Los campos que falten no se muestran (edge case de títulos sin datos).

**SeriesDetail** (`get_series_info`): `plot`, `year`, `rating`, `cover`, y
`seasons: Season[]`.

**Season**: `number`, `name`, `episodes: Episode[]` (ordenados por `episode_num`).

**Episode**

| Campo | Tipo | Notas |
|-------|------|-------|
| `id` | string | id del episodio (para la URL de reproducción) |
| `seriesId` | string | |
| `season` | number | |
| `number` | number | `episode_num` |
| `title` | string | |
| `durationSec` | number \| null | |
| `ext` | string | `container_extension` |

"Episodio siguiente" = siguiente en la misma temporada; si es el último, el primero de la
temporada siguiente; si no hay, ninguno (FR-022b, FR-025).

## EpgProgram (Programa de la guía de TV)

| Campo | Tipo |
|-------|------|
| `channelId` | string |
| `title` | string (decodificado de Base64) |
| `start`, `end` | number (ms) |

Se guarda en memoria 15 minutos por canal. "Actual" = el que cumple `start ≤ ahora < end`;
"siguiente" = el primero con `start ≥ end del actual`. Sin datos → "Sin información de
programación" (US7-3). Nunca se registra como error (FR-033).

## WatchProgress (Progreso de visionado) — por cuenta

| Campo | Tipo | Notas |
|-------|------|-------|
| `key` | string | `movie:<id>` o `episode:<id>` |
| `kind` | `'movie' \| 'episode'` | |
| `itemId` | string | id de película o episodio |
| `seriesId` | string \| null | episodios |
| `season`, `episode` | number \| null | episodios |
| `title` | string | para pintar la fila sin la ficha |
| `image` | string \| null | |
| `ext` | string | para construir la URL |
| `positionSec` | number | |
| `durationSec` | number | |
| `updatedAt` | number (ms) | orden de la fila (FR-024) |

**Reglas**

- Se guarda cada 10 s durante la reproducción y al salir del reproductor.
- No se guarda si `positionSec < 10` (no aparece algo apenas empezado).
- `positionSec / durationSec > 0,95` → terminado: se elimina (FR-025). Si es un episodio con
  siguiente, se crea la entrada del siguiente con `positionSec = 0` y `updatedAt = ahora`
  (US6-3).
- Una sola entrada por serie en la fila: al guardar un episodio se elimina cualquier otra entrada
  de la misma `seriesId`.
- Los canales en directo no tienen progreso.
- Tras actualizar el catálogo se eliminan las entradas cuya película o serie ya no existe (US6-6).

## MyListItem (Elemento de Mi lista) — por cuenta

| Campo | Tipo |
|-------|------|
| `kind` | `'movie' \| 'series' \| 'live'` |
| `itemId` | string |
| `addedAt` | number (ms) |

Único por (`kind`, `itemId`). Se muestra del más reciente al más antiguo. Tras actualizar el
catálogo se eliminan los que ya no existen (US6-6).

## DevicePrefs (Preferencias)

| Campo | Tipo | Notas |
|-------|------|-------|
| `language` | `'es' \| 'en'` | por defecto `'es'` (FR-031); se conserva al cerrar sesión (FR-007) |

La "fecha de la última actualización del catálogo" de la spec es `CatalogSnapshot.fetchedAt`, por
cuenta.

## ErrorLogEntry (Entrada del registro de errores) — por dispositivo

| Campo | Tipo | Notas |
|-------|------|-------|
| `at` | number (ms) | fecha y hora |
| `type` | `ErrorType` | ver lista |
| `username` | string \| null | usuario con el que ocurrió, si había (FR-034b) |
| `content` | string \| null | nombre del contenido afectado (nunca una URL) |
| `message` | string | el mismo texto que se mostró, en el idioma de ese momento |

**ErrorType**: `no_connection`, `server_timeout`, `server_unreachable`, `bad_credentials`,
`account_expired`, `account_rejected`, `not_playable`, `connection_limit`, `playback_lost`.

**Reglas** (FR-033 – FR-035)

- Solo se añade una entrada cuando la app **muestra un mensaje de error**. Única puerta de entrada:
  la función que muestra errores (`showError`) es la que registra. Los fallos silenciosos
  (actualización automática, guía, imagen, reconexión recuperada) no pasan por ella.
- Máximo 50: al añadir la 51.ª se elimina la más antigua.
- Se muestra de la más reciente a la más antigua.
- Antes de guardar, `content` y `message` pasan por un saneado que sustituye la contraseña de la
  sesión activa (si apareciera) por `***` y elimina cualquier URL. Nunca se guardan URLs de
  reproducción.
- Se conserva al cerrar sesión, al caducar y al cambiar de cuenta; solo "Borrar registro" la vacía.

## Estado del reproductor (en memoria)

```text
loading ──primer fotograma──▶ playing ⇄ paused
playing ──sin datos > 5 s / error de red──▶ reconnecting ──recupera (≤ 60 s)──▶ playing
reconnecting ──60 s sin éxito──▶ failed(playback_lost)
loading | playing ──error de contenido──▶ (consulta cuenta, R-08) ──▶ failed(not_playable |
                                           connection_limit) | cuenta expired/rejected
playing ──fin (episodio con siguiente)──▶ countdown(10 s) ──0──▶ loading (siguiente episodio)
countdown ──Atrás──▶ cerrado (pantalla de origen)
playing ──fin (película / último episodio)──▶ cerrado (pantalla de origen)
failed ──mensaje──▶ cerrado (pantalla de origen)
```

Canal en directo: no hay `paused` ni fin; Arriba/Abajo (o Canal±) pasa al canal anterior/siguiente
de la misma categoría, con vuelta al principio/final (US7-5).
