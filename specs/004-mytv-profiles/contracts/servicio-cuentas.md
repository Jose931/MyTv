# Contrato: servicio de cuentas

**Feature**: [spec.md](../spec.md) · **Datos**: [data-model.md](../data-model.md) · **Decisiones**: [research.md](../research.md)

API HTTPS entre la app y el servicio propio de MyTv. Cuerpos y respuestas en JSON.

## 1. Reglas comunes

- **Sesión**: cabecera `Authorization: Bearer <código>` en las operaciones marcadas con 🔒. Sin sesión válida: `401 SESSION_REVOKED`.
- **Origen**: todas las respuestas llevan `Access-Control-Allow-Origin: *`. Se responde a `OPTIONS` permitiendo `Authorization` y `Content-Type`, con validez de 24 horas.
- **Aislamiento (FR-035)**: la cuenta sale siempre de la sesión, nunca de lo que envía la app. Un perfil o biblioteca de otra cuenta se trata como inexistente.
- **Errores**: `{ "error": "<CÓDIGO>" }`, más los campos indicados. Nunca incluyen contraseñas ni datos de la IPTV, y el servicio no los escribe en sus registros.
- **Correo**: se quitan los espacios de los extremos y se pasa a minúsculas.

| Código | HTTP | Significado |
|---|---|---|
| `SESSION_REVOKED` | 401 | La sesión ya no vale: se cambió o recuperó la contraseña |
| `WRONG_PASSWORD` | 403 | Contraseña de MAIN incorrecta |
| `LOCKED` | 429 | Cuenta bloqueada. Incluye `retryAfterSec` |
| `NO_ACCOUNT` | 404 | No hay cuenta con ese correo |
| `EMAIL_TAKEN` | 409 | Ya hay una cuenta con ese correo |
| `EMAIL_NOT_ALLOWED` | 403 | Correo no autorizado |
| `INVALID` | 400 | Falta un dato o no tiene el formato correcto. Incluye `field` |
| `MAIL_FAILED` | 502 | No se pudo enviar el correo |
| `ASK_PROVIDER` | 409 | Falta saber si la IPTV nueva es del mismo proveedor |
| `NAME_TAKEN` | 409 | Otro perfil usa ese nombre |
| `MAX_PROFILES` | 409 | Ya hay 5 perfiles |
| `LAST_PROFILE` | 409 | No se puede eliminar el único perfil |
| `PROFILE_GONE` | 404 | El perfil ya no existe |

Cualquier otro fallo (sin respuesta, 5xx, límite diario agotado) se trata en la app como **servicio sin conexión**.

## 2. Cuenta

| Operación | Cuerpo | Respuesta | Errores |
|---|---|---|---|
| `POST /v1/signup` | `{ email, password }` | `201 { token }` | `INVALID`, `EMAIL_TAKEN`, `EMAIL_NOT_ALLOWED` |
| `POST /v1/login` | `{ email, password }` | `200 { token }` | `NO_ACCOUNT`, `WRONG_PASSWORD`, `LOCKED` |
| `POST /v1/logout` 🔒 | — | `204` | — |
| `POST /v1/password/verify` 🔒 | `{ password }` | `204` | `WRONG_PASSWORD`, `LOCKED` |
| `POST /v1/password/change` 🔒 | `{ current, next }` | `204` | `INVALID`, `WRONG_PASSWORD`, `LOCKED` |
| `POST /v1/password/forgot` | `{ email, lang }` | `204` | `NO_ACCOUNT`, `MAIL_FAILED` |

- `signup`: primero se mira si el correo ya tiene cuenta y después si está autorizado. Contraseña de 8 caracteres o más.
- El quinto fallo seguido responde ya `LOCKED`.
- `change`: cierra todas las sesiones menos la que hace la petición.
- `forgot`: `lang` es `es` o `en`. Un enlace nuevo anula el anterior. Si se envió uno hace menos de 1 minuto, responde `204` sin enviar otro.

### Página de recuperación

| Operación | Qué hace |
|---|---|
| `GET /reset?token=…&lang=…` | Muestra el formulario (contraseña dos veces), o "El enlace ha caducado o ya se ha usado". No gasta el enlace |
| `POST /reset` | Comprueba el enlace y la contraseña. Guarda la nueva, anula el enlace, cierra **todas** las sesiones y pone los fallos a 0 |

La página va en el idioma de `lang`, se adapta al móvil y no carga nada de otros sitios.

## 3. IPTV

### `PUT /v1/iptv` 🔒

```json
{ "server": "http://proveedor.tv:8080", "username": "…", "password": "…", "sameProvider": true }
```

La app **ya ha comprobado** los datos con el proveedor (FR-013) y envía el servidor normalizado (`normalizeServer`).

| Situación | Resultado |
|---|---|
| No había IPTV | Se enlaza y se crea su biblioteca |
| Mismo servidor y usuario | Se actualiza la contraseña |
| Otro servidor o usuario, sin `sameProvider` | `409 ASK_PROVIDER`. No se guarda nada |
| Otro, `sameProvider: true` | La biblioteca actual pasa a la IPTV nueva |
| Otro, `sameProvider: false` | Se usa la biblioteca de esa IPTV, o una vacía |

Respuesta: `204`. Todo en una sola transacción.

## 4. Perfiles

| Operación | Cuerpo | Respuesta | Errores |
|---|---|---|---|
| `POST /v1/profiles` 🔒 | `{ name, avatar? }` | `201 { id }` | `INVALID`, `NAME_TAKEN`, `MAX_PROFILES` |
| `PATCH /v1/profiles/:id` 🔒 | `{ name?, avatar? }` | `204` | `INVALID`, `NAME_TAKEN`, `PROFILE_GONE` |
| `DELETE /v1/profiles/:id` 🔒 | — | `204` | `LAST_PROFILE`, `PROFILE_GONE` |

`avatar: null` lo quita. Si no se envía, no cambia.

Después de cualquier cambio correcto en §3 y §4, la app sincroniza para actualizar su copia.

## 5. Sincronización

### `POST /v1/sync` 🔒

```json
{
  "library": "id o null",
  "since": 41,
  "changes": [
    { "profile": "…", "list": "fav", "key": "movie:10", "data": {}, "changedAt": 1797331200000 },
    { "profile": "…", "list": "progress", "key": "series:7", "data": null, "changedAt": 1797331201000 }
  ]
}
```

```json
{
  "now": 1797331205000,
  "rev": 43,
  "email": "…",
  "library": "id o null",
  "iptv": { "server": "…", "username": "…", "password": "…", "library": "…" },
  "profiles": [ { "id": "…", "name": "Ana", "avatar": null } ],
  "entries": [ { "profile": "…", "list": "fav", "key": "movie:10", "data": {}, "changedAt": 1797331200000 } ]
}
```

1. Si hay cambios, sube `rev` y los fusiona (data-model §3) en la misma transacción.
2. `iptv` y `profiles` solo aparecen si cambiaron después de `since`. `profiles` llega completo, con avatares. `iptv` es `null` si no hay ninguna enlazada.
3. `entries` trae los registros de la biblioteca posteriores a `since`, también los quitados.
4. **Biblioteca**: se usa la pedida si es de la cuenta. Si es `null` o ya no existe, se usa la actual, se ignoran los cambios y se responde como si `since` fuera 0. La app ve que `library` no coincide con la suya y sustituye sus listas.

| Regla | Valor |
|---|---|
| Tamaño de la petición | 1 MB como máximo; la app envía como mucho 500 cambios por petición |
| `changedAt` futuro | Se recorta a la hora del servicio, y `entries` lo devuelve ya recortado |
| Cambios de un perfil eliminado | Se ignoran |

## 6. Casos que deben cubrir las pruebas

| # | Caso | Resultado |
|---|---|---|
| S-01 | Alta con correo autorizado, no autorizado y repetido | `201`, `EMAIL_NOT_ALLOWED`, `EMAIL_TAKEN` |
| S-02 | Correo autorizado escrito con mayúsculas y espacios | `201` |
| S-03 | 5 contraseñas incorrectas y después la correcta | 4 × `WRONG_PASSWORD`, `LOCKED`, `LOCKED` |
| S-04 | Lo mismo, 15 minutos después | `200` |
| S-05 | 4 fallos, un acierto y 4 fallos | Nunca `LOCKED` |
| S-06 | Cambio de contraseña con dos sesiones | La que cambia sigue; la otra recibe `SESSION_REVOKED` |
| S-07 | Recuperación: enlace válido, usado dos veces y caducado | Correcto, rechazado, rechazado. Se conservan IPTV, perfiles y listas |
| S-08 | Dos altas a la vez con 4 perfiles | Una `201` y una `MAX_PROFILES` |
| S-09 | Nombres "Ana" y " ana " | El segundo, `NAME_TAKEN` |
| S-10 | Eliminar el único perfil | `LAST_PROFILE` |
| S-11 | Cuenta A usa un perfil o una biblioteca de B | `PROFILE_GONE`, o cambios ignorados. B no cambia |
| S-12 | Quitar un favorito y recibir después un alta más antigua | Sigue quitado |
| S-13 | Dos dispositivos cambian elementos distintos | Se conservan los dos |
| S-14 | IPTV A → B ("sí") con cambios pendientes de otro dispositivo en la biblioteca de A | Aparecen en B |
| S-15 | IPTV A → B ("no") → A ("no") | B vacía; al volver, A tiene sus listas |
| S-16 | La base de datos tras enlazar una IPTV | No contiene servidor, usuario ni contraseña legibles |
| S-17 | Cambio fechado en el futuro | Se guarda y se devuelve con la hora del servicio |
