# Contrato: API Xtream Codes que consume MyTv

**Tipo**: interfaz externa (la ofrece el proveedor; MyTv solo la consume).
**Referencias**: [research.md R-07, R-08, R-09](../research.md) · [data-model.md](../data-model.md)

`{S}` = servidor normalizado (p. ej. `http://proveedor.tv:8080`), `{U}` = usuario, `{P}` =
contraseña, ambos con `encodeURIComponent`. Todas las peticiones son `GET` y devuelven JSON.

> Las URLs llevan la contraseña: **nunca** se escriben en el registro de errores, en la consola de
> producción ni en ningún sitio fuera de la petición misma (FR-035).

## 1. Acceso y estado de la cuenta

`GET {S}/player_api.php?username={U}&password={P}`

Campos que se usan:

```jsonc
{
  "user_info": {
    "auth": 1,                         // 0 → credenciales rechazadas
    "status": "Active",                // "Active" | "Expired" | "Banned" | "Disabled" | ...
    "exp_date": "1796083200",          // segundos Unix como texto, o null → sin caducidad
    "max_connections": "1",
    "active_cons": "0",
    "allowed_output_formats": ["m3u8", "ts"]
  },
  "server_info": { "url": "...", "port": "8080", "server_protocol": "http" }
}
```

| Respuesta | Resultado en la app | Tipo de error registrado |
|-----------|---------------------|--------------------------|
| JSON con `auth = 1` y `status = "Active"` y `exp_date` futuro o nulo | acceso correcto | – |
| JSON con `auth = 0`, o HTTP 401/403, o cuerpo vacío/`[]` | "Usuario o contraseña incorrectos" (en el acceso) / "El proveedor ha rechazado tus credenciales" (con sesión) | `bad_credentials` / `account_rejected` |
| `status = "Expired"` o `exp_date` pasado | "Tu servicio caducó el dd/mm/aaaa" | `account_expired` |
| `status` = `Banned`/`Disabled`/otro | "El proveedor ha rechazado tus credenciales" | `account_rejected` |
| Sin red en el dispositivo | "No hay conexión a internet" | `no_connection` |
| 30 s sin recibir datos | "El servidor del proveedor no responde" | `server_timeout` |
| DNS/conexión rechazada/respuesta no JSON | "No se puede conectar con el servidor. Revisa la dirección." | `server_unreachable` |

Los valores numéricos pueden venir como número o como texto: se convierten siempre con
`Number(...)`; los vacíos o no numéricos se tratan como `null`.

## 2. Catálogo

| Acción | Petición (`{S}/player_api.php?username={U}&password={P}&action=…`) | Campos usados |
|--------|------------------|---------------|
| Categorías de canales | `get_live_categories` | `category_id`, `category_name` |
| Categorías de películas | `get_vod_categories` | ídem |
| Categorías de series | `get_series_categories` | ídem |
| Canales | `get_live_streams` | `stream_id`, `name`, `num`, `category_id`, `stream_icon`, `epg_channel_id` |
| Películas | `get_vod_streams` | `stream_id`, `name`, `category_id`, `stream_icon`, `added`, `rating`, `container_extension` |
| Series | `get_series` | `series_id`, `name`, `category_id`, `cover`, `last_modified`, `rating` |

- Las 6 peticiones se lanzan en paralelo; el indicador de progreso avanza por cada una terminada.
- Respuestas que no sean un array se tratan como lista vacía.
- Elementos sin `stream_id`/`series_id` o sin `name` se descartan.
- `stream_icon`/`cover` vacíos → `null` (se pinta la imagen genérica).

## 3. Fichas (bajo demanda)

`…&action=get_vod_info&vod_id={id}` →
`info.plot`, `info.releasedate` (o `info.year`), `info.rating`, `info.movie_image`/`info.cover_big`,
`info.duration_secs`, `info.genre`.

`…&action=get_series_info&series_id={id}` →
`info.plot`, `info.releaseDate`, `info.rating`, `info.cover`, `seasons[]` (`season_number`,
`name`), y `episodes` = objeto `{ "<número de temporada>": [ { id, episode_num, title,
container_extension, info.duration_secs } ] }`.

Si la ficha falla, se muestra con los datos del catálogo (nombre, carátula, categoría) y el botón
Reproducir sigue disponible en películas. No se registra como error.

## 4. Guía de TV (bajo demanda)

`…&action=get_short_epg&stream_id={id}&limit=10` →
`epg_listings[]` con `title` (**Base64**, UTF-8), `start_timestamp`, `stop_timestamp` (segundos
Unix). Fallo o lista vacía → "Sin información de programación" (no es un error registrado).

## 5. URLs de reproducción

| Contenido | URL |
|-----------|-----|
| Canal | `{S}/live/{U}/{P}/{stream_id}.{m3u8 \| ts}` (formato según R-06) |
| Película | `{S}/movie/{U}/{P}/{stream_id}.{container_extension}` |
| Episodio | `{S}/series/{U}/{P}/{episode_id}.{container_extension}` |

Estas URLs se entregan directamente al reproductor (`<video>` en webOS, mpv en Windows) y no se
guardan en ningún almacenamiento.

## 6. Tiempos

- Cualquier petición: se aborta tras **30 s sin recibir datos** (no 30 s totales) → `server_timeout`.
- Sin reintentos automáticos en peticiones de API: el usuario tiene "Reintentar".
