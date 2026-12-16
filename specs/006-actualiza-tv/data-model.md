# Modelo de datos: actualización automática en la TV LG

**Feature**: [spec.md](./spec.md) · **Decisiones**: [research.md](./research.md)

---

## 1. Versión publicada (`version.json`)

Está en el sitio de versiones (D-03). La escribe el comando de publicar.

```json
{
  "version": "1.3.0",
  "loader": "5c8a286c0c5a3b43…",
  "sha256": "9f2b1c…",
  "size": 247366
}
```

| Campo | Regla |
|---|---|
| `version` | `mayor.menor.parche`, solo números. El mismo de `package.json` y de Windows |
| `loader` | Huella del cargador que necesita (D-09). 64 caracteres hexadecimales |
| `sha256` | Huella del fichero de la versión. 64 caracteres hexadecimales. También es su nombre: `<sha256>.js` |
| `size` | Bytes del fichero sin comprimir. Entero entre 1 y 5 000 000. Sirve para el progreso |

Si falta un campo o no cumple su regla, es como si no hubiera versión nueva. Las versiones se comparan por números: 1.10.0 es mayor que 1.9.0.

## 2. Versión instalada (`installed.js`)

Va en el `.ipk`, junto a la versión incluida (`app.js`). No cuenta para la huella.

| Campo | Contenido |
|---|---|
| `version` | Número de la versión incluida |
| `loader` | Huella del cargador instalado |

## 3. Estado del cargador

En `localStorage`, clave `mytv.loader`. No usa el prefijo `mytv.v1.` de los datos del usuario: cerrar sesión no lo toca.

| Campo | Tipo | Significado |
|---|---|---|
| `loader` | texto | Huella del cargador que creó este estado |
| `good` | versión o `null` | Versión descargada que ya ha arrancado bien |
| `next` | versión o `null` | Versión descargada que aún no ha arrancado bien |
| `start` | `new`, `starting`, `again`, `starting-again` | En qué punto está `next` (§5) |
| `goodStart` | los mismos cuatro | En qué punto está `good` (§5). `new`: su último arranque terminó bien |
| `failed` | versión o `null` | La mayor versión que no consiguió arrancar |
| `manual` | versión o `null` | Versión publicada que hay que instalar a mano |
| `manualSeen` | versión o `null` | Última versión cuyo aviso se aceptó |

Al abrir se revisa, por este orden:

1. Si no se puede leer, o `loader` no es la huella instalada, se empieza con un estado vacío y se borran las versiones descargadas (D-10).
2. Si la versión incluida es igual o mayor que `good`, `good` pasa a `null`. Igual con `next` y con `manual`.
3. Si falta el código de `good` o de `next`, ese campo pasa a `null`.

## 4. Código descargado

En IndexedDB, base `mytv-loader`, almacén `code`.

| Campo | Contenido |
|---|---|
| `version` (clave) | Número de la versión |
| `code` | Texto del fichero, ya comprobado (D-06) |

- Solo se guarda una versión completa y comprobada.
- Hay dos como mucho: `good` y `next`. Cuando `next` arranca bien, se borran las demás.

## 5. Vida de una versión descargada

```text
 descargada ──► new ──arranca──► starting ──primera pantalla──► good
                 ▲                  │  │
                 └── salgo o apago ─┘  ├── error o 30 s ──────────────► failed + aviso
                                       │
                                       └── al abrir sigue "starting"
                                             esta vez se abre la anterior
                                                     │
                                                     ▼
                                                   again ──arranca──► starting-again ──primera pantalla──► good
                                                     ▲                   │  │
                                                     └── salgo o apago ──┘  └── error, 30 s, o al abrir
                                                                                sigue "starting-again" ──► failed + aviso
```

- `starting` y `starting-again` se escriben **antes** de ejecutar el código.
- Los 30 segundos solo cuentan con MyTv a la vista.
- Un error cuenta solo si salta mientras se ejecuta el código de la versión. Uno posterior puede no impedir que funcione: lo deciden los 30 segundos.

### Una versión que ya funcionaba

`good` también se vigila en cada apertura. Tiene dos intentos seguidos, anotados en `goodStart`, para no bajar de versión por un fallo pasajero o un corte de luz (FR-011, FR-014):

| Qué pasa | Primera vez | Segunda vez seguida |
|---|---|---|
| Da un error, o pasan 30 s | Pasa a `again`. Se recarga y se reintenta al momento, sin aviso y sin comprobar versiones | `failed` y aviso. Se recarga y se abre la incluida |
| Al abrir MyTv sigue en `starting` o `starting-again`: se bloqueó o se fue la luz | Pasa a `again` y se vuelve a abrir | `failed` y aviso. Se abre la incluida |

- Cuando arranca bien, `goodStart` vuelve a `new`. También empieza en `new` cuando `next` pasa a `good`.
- Salir o apagar mientras arranca no cuenta, igual que con `next`.

## 6. Qué se hace al abrir

**Referencia**: la mayor entre la incluida, `good`, `next` y `failed`.

| `version.json` | Qué se hace | `manual` |
|---|---|---|
| No llega, no es válido, o tarda más de 10 s | Nada | No cambia |
| Versión igual o menor que la referencia | Nada | `null` |
| Mayor, con la misma huella | Se descarga y pasa a `next` (`new`) | `null` |
| Mayor, con otra huella | No se descarga | Esa versión |

Si la descarga falla, se avisa. Si se omite, no. En los dos casos `next` no cambia.

**Qué versión se abre**: `next`, si está en `new` o `again`; si no, `good`; si no, la incluida. `next` se salta una vez si al abrir seguía en `starting` (§5), y también al reintentar `good`.

**Qué aviso sale** (uno por apertura como mucho):

1. La descarga ha fallado o una versión se ha descartado → "No se ha podido actualizar…". No sale si en esa misma apertura se ha descargado bien una versión posterior.
2. Hay `manual` y es distinta de `manualSeen` → aviso de instalación a mano.

**En Ajustes**: mientras `manual` no sea `null`, sale como pendiente.

## 7. Datos del usuario

No cambian. El cargador solo lee el idioma, en `mytv.v1.prefs` (`language`: `es` o `en`; si falta, español). No escribe en ninguna clave `mytv.v1.*` ni en la base `mytv`.

| Qué se hace | Datos del usuario | Versiones descargadas |
|---|---|---|
| Actualizar, omitir o volver a la anterior | Se conservan | Según §5 |
| Instalar a mano con el mismo cargador | Se conservan | Se conservan |
| Instalar a mano con otro cargador | Se conservan | Se borran (D-10) |
| Cerrar sesión o cambiar de cuenta | Como en la spec 004 | No cambian |
| Desinstalar MyTv de la TV | Se pierden, como hoy | Se pierden |

Que instalar encima conserva los datos se comprueba en P-6, porque la documentación de LG dice lo contrario.

### Regla para las versiones futuras

Si una versión no arranca, se vuelve a la anterior o a la incluida, que puede ser bastante más antigua, y tienen que encontrar los datos como los dejaron (FR-010). Por eso:

- **El formato de los datos guardados en la TV solo se amplía.** Una versión puede añadir claves o campos, pero no cambiar ni borrar los que leen las anteriores.
- **`mytv.v1.prefs` y su campo `language` no cambian**: los lee el cargador, que no se puede actualizar solo.
- Si algún día hace falta un cambio incompatible, se decide en su propia spec.
