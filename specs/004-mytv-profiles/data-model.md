# Modelo de datos: cuenta MAIN y perfiles sincronizados

**Feature**: [spec.md](./spec.md) · **Decisiones**: [research.md](./research.md) · **Contratos**: [contracts/](./contracts/)

Todas las fechas son milisegundos Unix. Los identificadores son UUID.

---

## 1. En el servicio (D1)

```text
accounts 1 ──< sessions
accounts 1 ──< libraries          accounts.library_id → la biblioteca en uso
accounts 1 ──< profiles (0–5)
profiles × libraries ──< entries
```

### `accounts` · Cuenta MAIN

| Campo | Tipo | Notas |
|---|---|---|
| `id` | texto, clave | |
| `email` | texto, único | Sin espacios alrededor y en minúsculas |
| `pass_hash`, `pass_salt`, `pass_iter` | texto, texto, entero | research D-04. La contraseña nunca se guarda |
| `fails`, `locked_until` | entero, entero o nulo | Bloqueo tras 5 fallos (D-06) |
| `iptv_enc` | texto o nulo | `{ server, username, password }` cifrado con AES-GCM (D-08). Nulo: sin IPTV enlazada |
| `library_id` | texto o nulo | Biblioteca en uso |
| `rev` | entero | Contador de cambios de la cuenta (D-13) |
| `iptv_rev`, `profiles_rev` | entero | Valor de `rev` en el último cambio de la IPTV y de los perfiles |
| `reset_hash`, `reset_expires`, `reset_sent_at` | texto o nulo, entero o nulo | Enlace de recuperación: solo su huella, vale 1 hora (D-03) |

### `sessions` · Dispositivo con la sesión abierta

| Campo | Notas |
|---|---|
| `token_hash` (clave) | SHA-256 del código del dispositivo |
| `account_id` | |

### `libraries` · Biblioteca de listas

| Campo | Notas |
|---|---|
| `id` (clave) | |
| `account_id`, `iptv_key` | Únicos en conjunto. `iptv_key` es la huella de servidor + usuario (D-08) |

### `profiles` · Perfil

| Campo | Validación |
|---|---|
| `id` (clave), `account_id` | |
| `name` | De 1 a 20 caracteres, ya sin espacios alrededor |
| `name_key` | `name` en minúsculas. Único dentro de la cuenta (FR-019) |
| `avatar` | Nulo, o `data:image/jpeg;base64,…` de 100 KB como máximo (D-17) |
| `created_at` | Orden en la elección de perfil |

- **Máximo 5** y **mínimo 1** (una vez creado el primero): la condición va dentro de la propia instrucción de alta o de baja, así que dos dispositivos a la vez no pueden saltársela.
- Al eliminar un perfil se borran también sus registros de `entries`, en todas las bibliotecas.

### `entries` · Favoritos y Seguir viendo

Clave: `profile_id` + `library_id` + `list` + `item_key`.

| Campo | Notas |
|---|---|
| `list` | `fav` o `progress` |
| `item_key` | Ver la tabla siguiente |
| `data` | JSON, o **nulo si se quitó** (D-11) |
| `changed_at` | Fecha del cambio. Nunca posterior a la hora del servicio |
| `rev` | Valor de `accounts.rev` al guardarse. Índice por `library_id` + `rev` |

| `list` | `item_key` | `data` |
|---|---|---|
| `fav` | `movie:<id>`, `series:<id>` o `live:<id>` | `{}`. La fecha en que se añadió es `changed_at` |
| `progress` (película) | `movie:<id>` | `WatchProgress` sin `updatedAt` ni `image` |
| `progress` (episodio) | `series:<id de la serie>` | Igual. Una sola entrada por serie |

### Configuración del servicio

| Nombre | Tipo | Para qué |
|---|---|---|
| `ALLOWED_EMAILS` | variable | Correos autorizados, separados por comas |
| `MAIL_FROM` | variable | Remitente verificado en Brevo |
| `PEPPER`, `DATA_KEY`, `BREVO_API_KEY` | secretos | D-04, D-08 y D-02. Nunca en el repositorio |

---

## 2. En el dispositivo (`localStorage`, prefijo `mytv.v1.`)

| Clave | Contenido | Se borra al cerrar sesión |
|---|---|---|
| `main` 🆕 | `MainAccount` | Sí |
| `iptv` 🆕 | `Session` de la IPTV en uso | Sí |
| `lists.<profileId>` 🆕 | `ListEntry[]` de la biblioteca en uso | Sí |
| `prefs` | Idioma | No |
| `errorlog` | Registro de errores | No |
| `session`, `accounts`, `acc.*` ❌ | De versiones anteriores | Se eliminan en **cada arranque** si existen (FR-032) |

El catálogo sigue en IndexedDB. Se vacía al cerrar sesión, al enlazar otra IPTV y al migrar desde una versión anterior.

```ts
interface MainAccount {
  email: string;
  token: string;
  /** Hora del servicio menos hora del dispositivo (D-12). */
  clockOffset: number;
  /** Último `rev` recibido. */
  rev: number;
  /** Biblioteca a la que pertenecen las listas guardadas. */
  library: string | null;
  /** Lo último que dice la cuenta. Puede ser más nuevo que `Session` hasta reabrir la app (D-15). */
  iptv: { server: string; username: string; password: string; library: string } | null;
  profiles: Profile[];
}

interface Profile { id: string; name: string; avatar: string | null }

interface ListEntry {
  list: 'fav' | 'progress';
  key: string;
  data: object | null;
  changedAt: number;
  /** Falta enviarlo al servicio. */
  pending?: true;
}
```

- `Session` conserva sus campos. `accountId` sigue siendo la clave del catálogo, pero ya no la de las listas.
- **El perfil en uso solo vive en memoria**: al abrir la app siempre se elige (FR-016).

---

## 3. Fusión de listas

La misma regla en los dos lados:

```text
recibido.changedAt >  local.changedAt  → se guarda el recibido
recibido.changedAt <= local.changedAt  → se queda el local
```

Al terminar un envío, se quita `pending` solo si `changedAt` sigue siendo el que se envió. Si el elemento cambió mientras tanto, queda pendiente para el siguiente.

**Excepción en el dispositivo**: si el elemento se acaba de enviar y no ha cambiado mientras tanto, se adopta la versión que devuelve el servicio, aunque su fecha sea anterior. Ocurre cuando el servicio recorta una fecha futura (D-12).

El servicio ignora sin error los cambios de perfiles que ya no existen.

---

## 4. Estados

### Arranque

```text
Borrar restos de versiones anteriores
  │
  ├─ sin `main` ───────────────────────────────► Acceso de MAIN
  └─ con `main` → sincronizar (5 s como mucho)
        ├─ SESSION_REVOKED ────► aviso, borrar datos ► Acceso de MAIN
        ├─ sin conexión ───────► última copia + aviso (una vez)
        └─ correcto
              │
              ├─ IPTV sin enlazar ─────────────► Acceso de la IPTV
              ├─ sin perfiles ─────────────────► Crear el primer perfil
              └─ con perfiles ─────────────────► Elección de perfil
                                                    └─ elegir ► ¿catálogo listo? ─ sí ► Inicio
                                                                                └ no ► Carga ► Inicio
```

Este mismo recorrido resuelve la app cerrada a medio alta: continúa en el paso pendiente.

### IPTV enlazada

| Desde | Suceso | Hasta |
|---|---|---|
| Sin enlazar | El proveedor acepta los datos | Enlazada, biblioteca nueva |
| Enlazada | Mismo servidor y usuario, otra contraseña | Enlazada, misma biblioteca |
| Enlazada | Otro servidor o usuario, "sí, es el mismo" | Enlazada, misma biblioteca |
| Enlazada | Otro servidor o usuario, "no" | Enlazada, biblioteca propia de esa IPTV |
| Enlazada | Caduca o el proveedor la rechaza | Sigue enlazada. Se muestra el acceso de la IPTV |

No existe ningún paso de "enlazada" a "sin enlazar" (FR-014).

### Contraseña

| Estado | Suceso | Resultado |
|---|---|---|
| Normal, 0–3 fallos | Fallo | Suma 1 |
| Normal, 4 fallos | Fallo | Bloqueada 15 minutos |
| Normal | Acierto | Fallos a 0 |
| Bloqueada | Cualquier intento | Rechazado; indica cuánto falta |
| Bloqueada | Pasan 15 minutos o se recupera la contraseña | Normal, 0 fallos |
