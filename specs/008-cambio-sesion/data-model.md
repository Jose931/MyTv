# Modelo de datos: cambio de perfil desde Inicio, aviso al salir, pantalla completa y manejo de ordenador en Windows

**Feature**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md) · **Fecha**: 2026-12-21

Esta feature guarda un solo dato nuevo: la preferencia de pantalla completa de Windows (§1). Se guarda en un fichero del ordenador, no en la cuenta. Lo demás está en memoria mientras la app está abierta (§2 a §4). El servicio de cuentas, el catálogo y lo que se guarda en `localStorage` no cambian.

**Regla de compatibilidad** (spec 006, data-model §7): lo guardado solo se amplía. El fichero nuevo lo cumple: las versiones anteriores no lo leen, y si la app vuelve a una de ellas, se abre en ventana normal, como siempre.

---

## 1. Preferencia de pantalla completa (nueva, solo Windows)

Si la app se cerró a pantalla completa y en qué monitor (FR-021, spec Key Entities).

| Campo | Valor |
|---|---|
| Dónde | `window-state.json` en la carpeta de datos de la app (`app.getPath('userData')`, es decir, `%APPDATA%\mytv`) |
| Quién lo lee y lo escribe | Solo el proceso principal, con [windows/window-state.js](../../windows/window-state.js). La interfaz no lo ve |
| Formato | JSON (abajo) |
| Por defecto | Ventana normal: si el fichero no existe, no se puede leer o no tiene el formato esperado |

```json
{ "fullscreen": true, "display": { "x": 0, "y": 0, "width": 1920, "height": 1080 } }
```

| Campo | Tipo | Significado |
|---|---|---|
| `fullscreen` | `boolean` | `true` si la app estaba a pantalla completa la última vez que cambió. Cualquier otro valor cuenta como `false` |
| `display` | `{ x, y, width, height }` (números), opcional | Límites del monitor en el que se puso la pantalla completa. Solo se usa si `fullscreen` es `true` |

**Ciclo de vida**:

- **Se escribe**:
  - al entrar en la pantalla completa: `fullscreen: true` y los límites del monitor de la ventana;
  - al salir: `fullscreen: false`, sin `display`.

  Como no se espera al cierre, vale también para Alt+F4, para la actualización automática y para un cierre inesperado.
- **Se lee**: al abrir la app, antes de crear las ventanas.
  - Si `fullscreen` es `true`, la ventana se crea en el monitor que contiene el centro de `display`, o en el principal si ese monitor ya no está. Se pone a pantalla completa antes de enseñarla.
  - Al quitarla, vuelve el tamaño con el que se abre hoy, 1 280 × 720 centrada, porque no hay un tamaño anterior (spec, caso límite).
- **No se borra** al cerrar sesión ni al cambiar de perfil o de cuenta: no está en `localStorage`. Tampoco se sincroniza.
- **Al desinstalar**, sigue la pregunta del desinstalador sobre los datos, como el resto de la carpeta de datos (spec 002).

**Validación**: un fichero dañado o con campos de otro tipo se trata como "ventana normal" y no impide abrir la app.

---

## 2. Modo de manejo (en memoria, solo Windows)

Si se está usando el ratón o el teclado. Lo lleva [src/app/nav/pointer.ts](../../src/app/nav/pointer.ts) (research D-10).

| Estado | Cuándo | Qué se ve |
|---|---|---|
| `keys` (al abrir la app) | Al arrancar y después de pulsar una flecha | La marca del foco. El resaltado del ratón no se ve |
| `mouse` | Después de mover el ratón de verdad, cuando cambia su posición en la pantalla | El resaltado de lo que está bajo el ratón. La marca del foco no se ve |

```text
keys ──(el ratón se mueve)──▶ mouse
mouse ──(se pulsa una flecha)──▶ keys      (fuera de un campo de texto, esa flecha solo enseña el foco, D-12)
```

- **Con el reproductor delante** cuenta siempre como `keys`, y pasar el ratón mueve el foco como hoy (D-20).
- **En la TV** no existe: es siempre como hoy.
- **Clases en `<html>`**:
  - `is-desktop`: siempre en Windows, también en el navegador de desarrollo;
  - `is-mouse`: en modo `mouse` y fuera del reproductor.
- **No se guarda**. Al abrir la app empieza en `keys`.

---

## 3. Foco "por clic" (en memoria)

`ZoneFocus` ([useZone.ts](../../src/app/nav/useZone.ts)) gana un campo opcional:

```ts
interface ZoneFocus {
  row: number;
  col: number;
  /** El foco llegó con un clic del ratón en Windows: la pantalla no se desplaza hasta él (research D-13). */
  byMouse?: boolean;
}
```

- **Se rellena** cuando el clic pone el foco en el elemento antes de pulsarlo (D-11).
- **Lo usan** `RowList`, `Grid` y las listas con `ensureVisible`: solo se desplazan hasta el foco cuando cambia y `byMouse` no es `true`.

---

## 4. Desplazamiento de filas y rejillas (en memoria)

Cada `RowList` y cada `Grid` guardan su desplazamiento mientras están montados, como hoy. La diferencia es que ahora también lo cambian la rueda y las flechas ‹ ›, no solo el foco.

| Componente | Dato | Límites |
|---|---|---|
| `RowList` | Desplazamiento vertical de la vista | De 0 a `filas × 420 − 860`, o 0 si caben todas |
| `RowList` | Desplazamiento horizontal de cada fila | De 0 a `(columnas − 1) × 244 + 220 − 1 712`, o 0 si cabe entera |
| `RowList` | Fila bajo el ratón | Una fila o ninguna. Decide dónde salen ‹ › y qué fila mueve el panel táctil |
| `Grid` | Desplazamiento vertical | De 0 a `filas × 364 + 20 − 800`, o 0 si cabe |

Las medidas son las de hoy en [Row.tsx](../../src/app/components/Row.tsx) y [Grid.tsx](../../src/app/components/Grid.tsx).

- El foco, al moverse con las teclas, puede dejar la fila un poco más allá de su final, como hoy. En ese caso no sale la flecha ›.
- **Al volver a montarse** (por ejemplo, al volver con Atrás) empiezan en 0, y el foco las desplaza hasta él (D-13).
- **No se guardan**.

---

## 5. Perfil en uso en el menú superior (sin datos nuevos)

El recuadro del perfil lee el perfil en uso de lo que ya está guardado: `getCurrentProfile()` y `getMain().profiles`, con su `name` y su `avatar` (spec 004).

- No cambia ningún dato.
- Si el perfil no está en la cuenta, no se pinta (research D-03).
- `HomeParams` no cambia. Las columnas del menú superior se recalculan al pintar.

---

## 6. Textos nuevos

| Clave | Español | Inglés |
|---|---|---|
| `exit.confirm` | ¿Quieres salir de MyTv? | Do you want to exit MyTv? |
| `exit.quit` | Salir | Exit |

"Cancelar" ya existe (`common.cancel`). El recuadro del perfil y las flechas ‹ › no llevan texto visible ni `title` (FR-024).
