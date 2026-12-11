# Contract: Instalador, desinstalador y versiones publicadas

**Feature**: [../spec.md](../spec.md) · Decisiones en [../research.md](../research.md) (U-05 … U-08, U-10)

---

## 1. Asistente de instalación (manual)

Fichero: `MyTv-Setup-<versión>.exe`, descargado de la página *Releases* del repositorio.

| # | Página | Contenido | Requisito |
|---|--------|-----------|-----------|
| 0 | (Windows) | Puede salir "Windows protegió su PC": Más información → Ejecutar de todas formas. | FR-023 |
| 1 | Idioma | Desplegable Español (preseleccionado) / English. Todo lo siguiente sale en ese idioma. | FR-005 |
| 2 | Carpeta | Propuesta `%LOCALAPPDATA%\Programs\MyTv`, con botón Examinar y botón "Siguiente". | FR-025 |
| 2b | (comprobación) | Si no se puede escribir en la carpeta, aparece una página con "No se puede instalar en esta carpeta sin permisos de administrador. Elige otra carpeta." y el botón de avanzar desactivado; con "< Atrás" se vuelve a la página 2. Si se puede, esta página no se ve. | Edge Case |
| 3 | Instalando | Barra de progreso de NSIS (la confirmación es pulsar "Siguiente" en la página 2). | FR-025 |
| 4 | Finalizar | Casilla "Abrir MyTv" / "Open MyTv", marcada. Botón Finalizar. | FR-025 |

Resultado:

- Accesos directos "MyTv" con el icono de televisor en el **escritorio** y en el **menú Inicio** (FR-003).
- Entrada "MyTv" en *Aplicaciones instaladas*, con icono, versión y desinstalador (FR-006).
- Nunca pide permisos de administrador (`perMachine: false`, `allowElevation: false`) (FR-002).
- Instalar encima de otra versión conserva los datos (FR-007).

Textos propios del instalador (`windows/build/installer.nsh`, `LangString` en es y en):

| Id | ES | EN |
|----|----|----|
| `mytvOpen` | Abrir MyTv | Open MyTv |
| `mytvDirNotWritable` | No se puede instalar en esta carpeta sin permisos de administrador. Elige otra carpeta. | MyTv cannot be installed in this folder without administrator permissions. Please choose another folder. |
| `mytvDeleteData` | ¿Borrar también tus datos (cuenta, Mi lista, Seguir viendo y preferencias)? | Also delete your data (account, My list, Continue watching and preferences)? |

## 2. Desinstalador

- Se abre desde *Aplicaciones instaladas*, en el idioma elegido al instalar.
- Pregunta `mytvDeleteData` con botones Sí/No, **"No" por defecto** (FR-027):
  - **No** → quita el programa y los accesos directos. Conserva `%APPDATA%\mytv`.
  - **Sí** → además borra `%APPDATA%\mytv` y `%LOCALAPPDATA%\mytv-updater`.
- Si lo ejecuta una actualización (`--updated`) o corre en modo silencioso: **no pregunta y no
  borra datos**.

## 3. Actualización silenciosa (la lanza la app)

- La app ejecuta el instalador descargado con `/S --updated --force-run` (lo hace
  `quitAndInstall(true, true)`).
- Sin ventanas, en la misma carpeta de instalación, sin tocar los datos. Al terminar abre MyTv
  (FR-012, FR-026).

## 4. Icono

Logo del usuario (FR-029): televisor azul claro con un botón de reproducir amarillo sobre un
cuadrado azul oscuro redondeado.

| Fichero | Uso |
|---------|-----|
| `assets/logo/mytv-icon.svg` | Fuente vectorial del logo (aportada por el usuario). |
| `assets/logo/mytv-icon-{16,32,48,64,128,256,512,1024}.png` | Logo dibujado para cada tamaño (aportado por el usuario). |
| `assets/logo/mytv-logo-{light,dark}.png` | Logotipos horizontales. Se guardan; no se usan en esta feature. |
| `windows/build/icon.ico` | Generado una vez con `tools/make-ico.mjs` a partir de los PNG de 16 a 256 px, y versionado. Lo usan el instalador, el desinstalador, los accesos directos y `MyTv.exe`. |
| `MyTv.exe` | `tools/after-pack.cjs` le pone `icon.ico` y la versión con `rcedit` (U-08). La ventana y la barra de tareas lo usan (FR-004). |

## 5. Versión publicada en GitHub

Se publica con `npm run publish:windows` (U-10). Cada *Release* `v<x.y.z>` del repositorio
`Jose931/MyTv` contiene:

| Fichero | Para qué |
|---------|----------|
| `MyTv-Setup-<x.y.z>.exe` | Instalación manual (página 1) y actualización automática. |
| `MyTv-Setup-<x.y.z>.exe.blockmap` | Lo genera electron-builder. La app no lo usa (`disableDifferentialDownload`). |
| `latest.yml` | Lo lee la app: versión, nombre del instalador, SHA-512 y tamaño ([../data-model.md](../data-model.md) §1). |

Reglas:

- La *Release* se publica como definitiva (`releaseType: release`), no como borrador ni versión de
  prueba.
- `x.y.z` es mayor que la versión publicada anterior.
- Para publicar hace falta la variable de entorno de usuario `GH_TOKEN` en el ordenador del
  responsable. El token nunca está en el repositorio (FR-028).
