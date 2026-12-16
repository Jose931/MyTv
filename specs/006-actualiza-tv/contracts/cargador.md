# Contrato: el cargador de la TV

**Feature**: [../spec.md](../spec.md) · Decisiones en [../research.md](../research.md) · Datos en [../data-model.md](../data-model.md)

---

## 1. Qué lleva el paquete de la TV

| Fichero | Qué es | ¿Cuenta para la huella? |
|---|---|---|
| `index.html` | Página del cargador, con `<div id="app">` para la app y los estilos del cargador | Sí |
| `loader.js` | El cargador | Sí |
| `appinfo.json`, `icon.png`, `largeIcon.png` | Ficha e iconos de la app | Sí |
| `service/` | Servicio JS, sin cambios | Sí |
| `installed.js` | Versión incluida y huella | No |
| `app.js` | Versión incluida, con los estilos dentro | No |

**Huella**: SHA-256 de los ficheros marcados, en orden alfabético. De cada uno entran su ruta y su contenido. En los de texto se cambian antes los finales de línea `CRLF` por `LF`.

**Regla**: `src/loader/` no importa nada de `src/app/`, `src/core/` ni `src/platform/` (D-05).

## 2. Entre el cargador y la app

El cargador crea `window.mytvLoader` antes de ejecutar cualquier versión:

```ts
interface MytvLoader {
  /** La app ya ha pintado su primera pantalla. Solo cuenta la primera llamada. */
  ready(): void;
  /** Aviso que toca en esta apertura. */
  readonly notice: 'failed' | 'manual' | null;
  /** Versión pendiente de instalar desde el ordenador. */
  readonly manual: string | null;
  /** El usuario ha aceptado el aviso 'manual'. */
  manualSeen(): void;
}
```

- **Este contrato no se puede romper.** Las versiones nuevas se ejecutan sobre cargadores ya instalados. Si cambia, cambia la huella y hay que instalar a mano.
- **Tampoco los datos guardados**: su formato solo se amplía, y `mytv.v1.prefs` no cambia (data-model §7).
- La app lo lee a través de `Platform.loader`, un campo opcional que solo existe en webOS. En Windows no cambia nada.
- En webOS, `Platform.updates` sigue sin definir: la app no comprueba versiones por su cuenta.

**Qué hace la app**:

1. Llama a `ready()` cuando la primera pantalla ya está pintada, sea la que sea: el acceso, la elección de perfil u otra.
2. Si hay `notice`, muestra el cuadro encima de esa pantalla. Con `manual`, llama a `manualSeen()` al pulsar Aceptar o Atrás.
3. En Ajustes muestra la versión y, si `manual` no es `null`, la pendiente.

## 3. Al abrir MyTv

1. Leer y revisar el estado (data-model §3).
2. Si esta carga viene de un arranque fallido (`sessionStorage`, clave `mytv.loader.failed`), borrar la marca e ir al paso 4. La marca vale `notice` si la versión se ha descartado, y entonces sale el aviso, o `retry` si hay que reintentar `good`, sin aviso.
3. Comprobar si hay versión nueva y, si la hay, descargarla (data-model §6).
4. Elegir la versión, esperar a que MyTv esté a la vista y ejecutarla.
5. Con `ready()`: quitar la pantalla del cargador, dar la versión por buena y borrar las que sobran.

**Red de seguridad**: si el propio cargador falla en cualquier punto, ejecuta la versión incluida. También si el almacén de la TV (IndexedDB) no contesta en 5 segundos. Una vez ejecutada una versión, ya no actúa: en cada carga se ejecuta una sola.

## 4. Comprobar y descargar

| Regla | Requisito |
|---|---|
| Direcciones: `https://jose931.github.io/MyTv/tv/version.json?<hora>` y `https://jose931.github.io/MyTv/tv/<sha256>.js`. Fijas en el cargador; `version.json` no puede indicar otras | FR-026 |
| Se rechaza la respuesta si su dirección final (`responseURL`) no es la pedida | FR-026 |
| Sin cookies, sin cabeceras propias y sin ningún dato del usuario | FR-028 |
| Si `navigator.onLine` es falso, no se comprueba | FR-006 |
| La comprobación completa dura 10 s como mucho | FR-006 |
| 30 s sin recibir datos durante la descarga: se cancela y cuenta como fallo | FR-012 |
| El tamaño y el SHA-256 se comprueban antes de guardar. Si no coinciden, es un fallo | FR-027 |
| Primero se guarda el código y después el estado | FR-013 |

## 5. Pantalla de actualización

Solo aparece mientras se descarga y mientras arranca la versión recién descargada. Durante la comprobación se ve el fondo de la app, como hoy.

| Elemento | Español | Inglés |
|---|---|---|
| Título | Actualizando a la versión {version}… | Updating to version {version}… |
| Progreso | Barra y {percent} % | igual |
| Ayuda, solo durante la descarga | Pulsa Atrás para omitir | Press Back to skip |

- Mismo aspecto que la de Windows.
- **Atrás durante la descarga** la cancela y abre la versión que había, sin aviso.
- **Atrás en cualquier otro momento** no hace nada hasta que arranca la app.
- El cargador deja de escuchar el mando justo antes de ejecutar la versión.

## 6. Salir y volver

| Qué pasa | Qué hace el cargador |
|---|---|
| MyTv se oculta mientras arranca una versión descargada | `starting` vuelve a `new`, y `starting-again` a `again`. Los 30 s se paran |
| Vuelve antes de 30 minutos | Si estaba arrancando, se anota otra vez y los 30 s empiezan de cero |
| Vuelve a los 30 minutos o más | Vuelve a cargar la página |
| Se oculta durante la descarga | Sigue si la TV lo permite; si no, se aplica la regla de los 30 s sin datos |

Al volver a los 30 minutos, el cargador oculta la página antes de recargarla, para que no se vea ninguna pantalla intermedia.

## 7. Textos nuevos de la app

En `src/core/i18n/es.json` y `en.json`. Lo comprueba la prueba de paridad.

| Clave | Español | Inglés |
|---|---|---|
| `update.manual` | Hay una versión nueva de MyTv, la {version}, que hay que instalar desde el ordenador. Mientras tanto, puedes seguir usando esta. | There is a new version of MyTv, {version}, that has to be installed from the computer. You can keep using this one in the meantime. |
| `settings.manualPending` | La versión {version} está pendiente de instalar desde el ordenador. | Version {version} is waiting to be installed from the computer. |

Ya existen y se reutilizan: `update.failed`, `settings.version` y `common.accept`.

## 8. Casos de prueba (Vitest)

| # | Situación | Resultado |
|---|---|---|
| L-01 | Sin estado y sin `version.json` | Se abre la incluida, sin aviso |
| L-02 | Publicada igual o menor que la incluida | No se descarga |
| L-03 | Publicada mayor, misma huella | Se descarga, pasa a `next` y se abre |
| L-04 | Publicada dos versiones por delante | Va directamente a la publicada |
| L-05 | 1.9.0 en la TV y 1.10.0 publicada | Se descarga |
| L-06 | `version.json` con un campo mal, o texto que no es JSON | No hay versión nueva, sin aviso |
| L-07 | La respuesta llega de otra dirección | Se rechaza |
| L-08 | No responde en 10 s | Se abre la guardada, sin aviso |
| L-09 | SHA-256 o tamaño distintos | No se guarda nada; aviso `failed` |
| L-10 | 30 s sin datos a mitad | Igual que L-09 |
| L-11 | Atrás durante la descarga | Se abre la anterior, sin aviso |
| L-12 | No se puede guardar (sin sitio) | Igual que L-09 |
| L-13 | `next` llama a `ready()` | Pasa a `good` y se borran las demás |
| L-14 | `next` da un error mientras se ejecuta | `failed`, se recarga y se abre `good` con aviso, sin comprobar versiones |
| L-15 | `next` no llama a `ready()` en 30 s | Igual que L-14 |
| L-16 | Al abrir, `next` sigue en `starting` | Se abre `good`, sin aviso. `next` queda en `again` |
| L-17 | Al abrir, `next` sigue en `starting-again` | `failed` y aviso |
| L-18 | Me voy mientras arranca `next` o `good` | Vuelve a `new`; no cuenta como intento |
| L-19 | Publicada igual a `failed` | No se descarga |
| L-20 | Publicada mayor que `failed` | Se descarga |
| L-21 | `good` no arranca dos veces seguidas (error o 30 s) | `failed`, y se abre la incluida con aviso |
| L-22 | Publicada mayor con otra huella | No se descarga, `manual` es esa versión y sale el aviso |
| L-23 | Se abre otra vez tras aceptar el aviso | Sin aviso; `manual` sigue puesta |
| L-24 | Sale otra versión mayor, también con otra huella | Aviso nuevo, con el número nuevo |
| L-25 | Aparece el aviso y se abre sin internet | `manual` se conserva |
| L-26 | Se instala a mano la pendiente | `manual` pasa a `null` y el estado empieza vacío |
| L-27 | Incluida mayor que `good`, misma huella | Se abre la incluida |
| L-28 | Incluida menor que `good`, misma huella | Se abre `good` |
| L-29 | Estado dañado o imposible de leer | Se abre la incluida |
| L-30 | Falta el código de `good` en IndexedDB | Se abre la incluida; la próxima comprobación la descarga |
| L-31 | 29 minutos fuera / 30 minutos fuera | No pasa nada / se recarga |
| L-32 | Huella con `CRLF` y con `LF`, y con otra versión incluida | Siempre la misma |
| L-33 | Huella tras cambiar el servicio, la ficha, un icono o el cargador | Distinta en los cuatro casos |
| L-34 | Importaciones de `src/loader/` | Ninguna fuera de su carpeta |
| L-35 | `good` no arranca una vez (error o 30 s) | `again`. Se recarga y se reintenta, sin aviso y sin comprobar versiones |
| L-36 | Al abrir, `good` sigue en `starting` | Queda en `again` y se vuelve a abrir, sin aviso |
| L-37 | Al abrir, `good` sigue en `starting-again` | `failed`, y se abre la incluida con aviso |
| L-38 | `good` falla una vez y después arranca | Vuelve a `new`: el siguiente fallo cuenta como el primero |
| L-39 | Me voy durante la descarga y vuelvo | Si han seguido llegando datos, termina y arranca al volver. Si no, igual que L-10 |
