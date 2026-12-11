# Contract: Puente de actualización y pantalla `Updating`

**Feature**: [../spec.md](../spec.md) · Decisiones en [../research.md](../research.md) (U-01 … U-04, U-09)

Amplía el contrato de plataforma de la spec 001
([../../001-mytv-iptv-player/contracts/platform-adapter.md](../../001-mytv-iptv-player/contracts/platform-adapter.md)).

---

## 1. Interfaz `Platform` (src/platform/types.ts)

Se añade un campo **opcional**. En webOS es `undefined`: la TV está fuera de alcance.

```ts
export type UpdateCheck =
  | { status: 'none' }
  | { status: 'available'; version: string };      // ej. "1.1.0"

export type UpdateResult = 'installing' | 'cancelled' | 'failed';

export interface Updater {
  /** Nunca falla: cualquier error, falta de red o más de 10 s → { status: 'none' }. */
  check(): Promise<UpdateCheck>;
  /** Descarga e instala la versión de check(). percent: 0–100. Nunca falla: devuelve el resultado. */
  download(onProgress: (percent: number) => void): Promise<UpdateResult>;
  /** Cancela la descarga en curso (botón "Omitir"). download() resuelve 'cancelled'. */
  cancel(): void;
  /** Avisa si quitAndInstall falla al lanzar el instalador (canal update:failed).
   *  La pantalla Updating lo trata como 'failed'. Devuelve la función para darse de baja. */
  onInstallFailed(cb: () => void): () => void;
}

export interface Platform {
  // … campos de la spec 001 …
  updates?: Updater;
}
```

`src/platform/windows/` implementa `Updater` sobre `window.mytvNative.updates` (§2).

## 2. Puente `window.mytvNative.updates` (windows/preload.js)

| Método | Canal IPC | Dirección | Respuesta |
|--------|-----------|-----------|-----------|
| `check()` | `update:check` (invoke) | interfaz → principal | `{ status: 'none' }` o `{ status: 'available', version }` |
| `download(onProgress)` | `update:download` (invoke) + `update:progress` (eventos) | interfaz → principal; progreso principal → interfaz | `'installing'`, `'cancelled'` o `'failed'` |
| `cancel()` | `update:cancel` (send) | interfaz → principal | — |
| `onFailed(cb)` | `update:failed` (evento) | principal → interfaz | Devuelve la función para darse de baja |

`download` se suscribe a `update:progress` y se da de baja cuando resuelve. El puente no expone
nada más: ni URLs ni rutas de fichero.

## 3. Proceso principal (windows/main.js)

Reglas que debe cumplir el manejador (el código va en la implementación):

| Regla | Requisito |
|-------|-----------|
| Si `!app.isPackaged` y no hay `MYTV_UPDATE_FEED` → `check()` devuelve `none`. | Desarrollo |
| Si `MYTV_UPDATE_FEED` está definida y apunta a `localhost` o `127.0.0.1` → `setFeedURL({ provider: 'generic', url })`. Cualquier otra dirección se ignora. Solo para pruebas (U-11). | FR-014 |
| Si `!net.isOnline()` → `none` al momento. | FR-016 |
| `checkForUpdates()` compite con un temporizador de 10 s. Si gana el temporizador → `none`. | FR-016 |
| Cualquier excepción en la comprobación → `none`, sin aviso. | FR-009, FR-016 |
| `available` solo si `updateInfo.version` > `app.getVersion()` (lo hace electron-updater con `allowDowngrade = false`). | FR-009 |
| `downloadUpdate(cancellationToken)` y reenvío de `download-progress.percent` redondeado. | FR-010 |
| `update:cancel` → `cancellationToken.cancel()` → `'cancelled'`. | FR-024 |
| Error de descarga o de SHA-512 → `'failed'`. | FR-013, FR-017 |
| Descarga correcta → responde `'installing'` y, ~1 s después (para que se vea "Instalando…"), `autoUpdater.quitAndInstall(true, true)`. | FR-012 |
| Si `quitAndInstall` lanza error → se avisa a la interfaz con `update:failed` y esta trata el caso como `'failed'`. | FR-017 |
| `app.requestSingleInstanceLock()`: la segunda instancia se cierra y la primera trae su ventana al frente. | FR-019 |
| `autoDownload = false`, `autoInstallOnAppQuit = false`, `disableDifferentialDownload = true`. | U-01 |

## 4. Arranque (src/main.tsx + src/core/update.ts)

`src/core/update.ts` contiene la decisión, sin interfaz, para poder probarla con Vitest:

```ts
export type BootUpdateOutcome =
  | { kind: 'continue' }                    // seguir con el arranque normal, sin aviso
  | { kind: 'continue-with-notice' }        // seguir y mostrar "No se ha podido actualizar…"
  | { kind: 'installing' };                 // no seguir: la app se va a cerrar
```

Secuencia en `boot()`:

1. `const [check, snapshot] = await Promise.all([updates ? updates.check() : none, loadSnapshot(...)])`
   (en paralelo, U-03). Si no hay sesión, el catálogo no se carga, pero la comprobación se hace igual.
2. `check.status === 'available'` → `router.resetTo('Updating', { version })`. La pantalla llama a
   `download` y, al terminar, a `onUpdateFinished(result)`.
3. `'cancelled'` → arranque normal. `'failed'` → arranque normal + `showDialog` con el aviso.
   `'installing'` → no hace nada más.

## 5. Pantalla `Updating` (src/app/screens/Updating.tsx)

| Elemento | Texto ES | Texto EN | Clave i18n |
|----------|----------|----------|------------|
| Título | Actualizando a la versión {version}… | Updating to version {version}… | `update.title` |
| Barra de progreso | `ProgressBar` con {percent} % | igual | — |
| Estado final | Instalando… | Installing… | `update.installing` |
| Botón | Omitir | Skip | `update.skip` |
| Aviso tras fallo (diálogo con "Aceptar") | No se ha podido actualizar. Se abrirá la versión actual. | The update could not be completed. The current version will open. | `update.failed` |
| Ajustes | Versión {version} | Version {version} | `settings.version` |

- El foco empieza en "Omitir". Intro o clic lo pulsan. **Atrás/Esc equivale a "Omitir"**, para que
  la tecla de volver no quede sin efecto.
- En `installing` el botón "Omitir" desaparece: ya no se puede cancelar.
- La pantalla no tiene botón "← Atrás", porque no hay pantalla anterior.
- Las claves nuevas existen en `es.json` y `en.json` (lo comprueba la prueba de paridad, Principio II).
