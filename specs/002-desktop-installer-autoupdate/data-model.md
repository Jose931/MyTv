# Data Model: Instalador de escritorio y actualización automática al iniciar

**Feature**: [spec.md](./spec.md) · **Research**: [research.md](./research.md)

Esta feature **no guarda datos nuevos** en el ordenador del usuario. Usa información que ya existe
(la versión de la app y las versiones publicadas), define un estado temporal mientras dura el
arranque y fija dónde están y cómo se protegen los datos del usuario de la spec 001.

---

## 1. Versión publicada

Entrega de MyTv que el responsable publica en las *Releases* del repositorio público
`Jose931/MyTv` (U-10). La app la lee de `latest.yml`, que electron-builder genera y sube con cada
publicación.

| Campo | Origen | Regla |
|-------|--------|-------|
| `version` | `latest.yml → version` | Formato `mayor.menor.parche` (ej. `1.1.0`). La etiqueta de la *Release* es `v<version>`. |
| `files[0].url` | `latest.yml` | `MyTv-Setup-<version>.exe`, en la misma *Release*. |
| `files[0].sha512` | `latest.yml` | Huella del instalador. Si la descarga no coincide, no se instala (FR-013). |
| `files[0].size` | `latest.yml` | Tamaño en bytes. Sirve para calcular el progreso. |
| `releaseDate` | `latest.yml` | Informativo. No se muestra. |

**Validación** (la hace electron-updater, U-01):

- Solo cuenta la *Release* más reciente que no sea borrador ni versión de prueba.
- Si no tiene `latest.yml` (por ejemplo, una versión solo para TV en el futuro), se trata como "no
  hay actualización" (Edge Case, FR-009).
- Solo es "versión nueva" si `version` > versión instalada (comparación semver). Igual o menor →
  no hay actualización (FR-009, no se vuelve atrás).
- Si hay varias versiones nuevas, la más reciente es siempre la que indica `latest.yml`. Se salta
  directamente a ella (FR-011).

## 2. Versión instalada

| Campo | Origen | Uso |
|-------|--------|-----|
| `version` | `package.json → version`, empaquetado en `MyTv.exe` (`app.getVersion()`) | Se compara con la versión publicada. |
| `__APP_VERSION__` | Mismo valor, inyectado en la interfaz al compilar (U-09) | Se muestra en Ajustes: "Versión 1.1.0" (FR-021). |

`package.json` es la **única fuente** del número de versión en Windows. El `appinfo.json` de webOS
queda fuera de esta feature.

## 3. Estado de la actualización (solo en memoria, durante el arranque)

No se guarda en disco. En cada arranque se empieza desde `checking` (FR-018).

```text
                 ┌──────────── sin red / >10 s / error / igual o menor ───────────┐
                 │                                                                ▼
 [arranque] → checking ──── versión nueva ────► downloading(percent) ──► installing ──► (la app se cierra,
                                                   │        │                          el instalador /S
                                                   │        │                          actualiza y la reabre)
                                         "Omitir"  │        │ fallo de descarga, verificación
                                                   ▼        ▼ o arranque del instalador
                                              cancelled   failed
                                                   │        │
                                                   ▼        ▼
                                     arranque normal   arranque normal + aviso
                                     (sin aviso)       "No se ha podido actualizar…"
                 none ───────────────────────────────► arranque normal (sin aviso)
```

| Estado | Lo que ve el usuario | Siguiente |
|--------|----------------------|-----------|
| `checking` | Lo mismo que hoy al arrancar (fondo de la app). Como mucho 10 s. | `none` o `available` |
| `none` | Nada nuevo. | Arranque normal (`Home` o `Login`). |
| `available` → `downloading` | Pantalla `Updating`: "Actualizando a la versión X…", barra con %, botón "Omitir". | `installing`, `cancelled` o `failed` |
| `installing` | "Instalando…" en la misma pantalla. Después la app se cierra. | La app se reabre en la versión nueva (FR-012). |
| `cancelled` | Nada (fue decisión del usuario). | Arranque normal (FR-024). |
| `failed` | Arranque normal y diálogo "No se ha podido actualizar. Se abrirá la versión actual." | Se reintenta en el siguiente inicio (FR-017, FR-018). |

**Regla de avisos**: solo `failed` muestra aviso. Los fallos de `checking` (sin red, tiempo
agotado, feed caído, *Release* sin `latest.yml`) acaban en `none` y no muestran nada (FR-016).

## 4. Datos del usuario: dónde están y cuándo se tocan

Los datos son los de la spec 001 (sesión con servidor, usuario y contraseña, Mi lista, Seguir
viendo, preferencias, catálogo y registro de errores). En Windows están en la carpeta de datos de
Electron.

| Carpeta | Contenido | Instalar / actualizar | Desinstalar con "No" | Desinstalar con "Sí" |
|---------|-----------|-----------------------|----------------------|----------------------|
| `%APPDATA%\mytv` | localStorage + IndexedDB (todo lo anterior) | Se conserva (FR-007) | Se conserva | Se borra (FR-027) |
| `%LOCALAPPDATA%\mytv-updater` | Instaladores descargados por el actualizador | electron-updater la gestiona | Se conserva | Se borra |
| Carpeta de instalación (por defecto `%LOCALAPPDATA%\Programs\MyTv`) | Programa (`MyTv.exe`, recursos, mpv) | Se sustituye en la misma carpeta (FR-026) | Se borra | Se borra |

**Invariantes**:

- Una actualización automática nunca borra ni pregunta por los datos (FR-027, `${isUpdated}`, U-07).
- El `name` de `package.json` (`mytv`) no se cambia, porque decide la carpeta de datos (U-07).
- No se guarda ninguna clave de publicación en el ordenador del usuario ni en la app. `GH_TOKEN`
  solo existe en el ordenador del responsable (FR-028).
