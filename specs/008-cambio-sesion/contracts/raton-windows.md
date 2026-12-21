# Contrato: MyTv en Windows como app de ordenador (ratón, rueda, flechas ‹ › y marca del foco)

**Feature**: [spec.md](../spec.md) · **Decisiones**: [research.md](../research.md) D-10 a D-20 · **Datos**: [data-model.md §2–§4](../data-model.md)

Amplía [spec 001 ui-navigation.md](../../001-mytv-iptv-player/contracts/ui-navigation.md) y [spec 003 navegacion.md](../../003-mytv-side-menu/contracts/navegacion.md). Lo que no se menciona sigue igual. **En la TV nada de esto cambia** (FR-034, §9).

## 1. Modo ratón y modo teclado: [src/app/nav/pointer.ts](../../../src/app/nav/pointer.ts) (nuevo)

```ts
/** Solo en Windows (también en el navegador de desarrollo). Pone `is-desktop` en <html> y escucha el ratón y el router. */
export function installPointer(platform: Platform): void;

/** Windows y fuera del reproductor: pasar el ratón no mueve el foco y el clic lo pone (§2). */
export function desktopMouse(): boolean;

/** Modo ratón y fuera del reproductor. Con él, <html> lleva `is-mouse`. */
export function mouseMode(): boolean;

/** Se ha pulsado una flecha: vuelve el modo teclado. Devuelve true si antes estaba en modo ratón. */
export function useKeys(): boolean;
```

| Regla | Detalle |
|---|---|
| Cuándo pasa a modo ratón | Con un `mousemove` cuya posición en pantalla (`screenX`, `screenY`) es distinta de la última. Los movimientos falsos que genera la página al desplazarse algo debajo de un ratón quieto no cuentan (spec, caso del ratón quieto) |
| Cuándo vuelve al modo teclado | Al pulsar ↑, ↓, ← o → (§3). Intro, Esc, Espacio y el botón "atrás" del ratón no cambian el modo |
| Al abrir la app | Modo teclado |
| Reproductor | Con `router.current().name === 'Player'`, `desktopMouse()` y `mouseMode()` devuelven `false` y se quita `is-mouse`. Se mira en cada cambio de pantalla (`router.subscribe`) (research D-20) |
| En la TV | `installPointer` no se llama. `desktopMouse()` y `mouseMode()` devuelven siempre `false` |

La lógica de estados va en una función pura (`createPointerState`) para poder probarla sin documento (§10).

## 2. Foco y ratón: `spatial.ts` y `useZone.ts`

### [spatial.ts](../../../src/app/nav/spatial.ts)

| Cambio | Detalle |
|---|---|
| `Zone.onFocus(row, col, byMouse?)` | `byMouse` es `true` solo si el foco llega con un clic |
| `focusZone(id, row, col, byMouse?)` | Se lo pasa a `onFocus`. Sin el parámetro, todo sigue como hoy |
| `reveal(): boolean` (nuevo) | Vuelve a avisar a la zona con el foco (`onFocus(row, col, false)`) sin moverlo, y así la zona se desplaza hasta él. Si no hay foco, hace lo mismo que el foco automático. Devuelve si hay foco |
| `hover` | No cambia (lo sigue usando la TV) |

### [useZone.ts](../../../src/app/nav/useZone.ts)

| Función | En Windows, fuera del reproductor (`desktopMouse()`) | En la TV y en el reproductor |
|---|---|---|
| `hover(fila, columna)` | No hace nada. El resaltado es CSS (§8) | Como hoy: `spatial.hover` |
| `select(fila, columna)`, que llaman los clics | `spatial.focusZone(id, fila, columna, true)` y después `onSelect`. El foco queda en lo pulsado (FR-026) | Como hoy: solo `onSelect` |
| `focus` | `{ row, col, byMouse? }`: un objeto nuevo en cada aviso de foco, también con `reveal()` | Igual |

Así cambian a la vez todos los componentes que usan `zone.hover` y `zone.select`:

- `Buttons`, con lo que va dentro: el recuadro del perfil, las pestañas, Ajustes, el panel del canal y el botón de orden;
- `Dialog`, `Profiles` y las tarjetas de `RowList` y `Grid`;
- las entradas del menú lateral, los episodios y "Ver todo".

### [TextInput.tsx](../../../src/app/components/TextInput.tsx)

- El clic en el campo pasa de `activate` a `zone.select(0, 0)`. Así la zona toma el foco y el campo se activa.
- Hoy el clic solo activaba el `<input>`, y como la zona no tenía el foco, se desactivaba al momento.

## 3. Teclado: [keys.ts](../../../src/app/nav/keys.ts)

| Cambio | Detalle |
|---|---|
| Rueda | El manejador global (rueda = mover el foco una fila) solo se instala si `platform.id !== 'windows'`. En Windows, la rueda la gestiona cada zona desplazable (§4, §5). Fuera de ellas y en el reproductor no hace nada (FR-028) |
| Primera flecha después del ratón | Si la tecla es una flecha y `useKeys()` devuelve `true`, hay dos casos:<br>• **fuera de un campo de texto**: `spatial.reveal()`, `preventDefault()` y nada más. El foco no se mueve (research D-12);<br>• **en un campo de texto**: lo de hoy |
| Lo demás | No cambia: campos de texto, manejadores y acción por defecto (FR-031) |

## 4. Filas y rejillas: [Row.tsx](../../../src/app/components/Row.tsx) y [Grid.tsx](../../../src/app/components/Grid.tsx)

### Desplazamiento

- Se guarda como hoy, en referencias. Se vuelve a pintar con un contador de estado cuando lo cambian la rueda o las flechas.
- Se limita con `clampScroll` (§6). Los límites están en [data-model.md §4](../data-model.md).

| Quién lo cambia | Cuándo | Cómo |
|---|---|---|
| El foco | Cuando `zone.focus` es un objeto distinto del último atendido y `!focus.byMouse` (research D-13) | Con las fórmulas de hoy: la fila enfocada entera en la vista y la tarjeta dentro de su fila |
| La rueda (`onWheel` en `.rowlist` o `.grid`, solo con `is-desktop`) | Si el ratón está encima | `RowList`: si `|deltaX| > |deltaY|` y hay fila bajo el ratón, `deltaX` mueve esa fila. Si no, `deltaY` mueve la vista. `Grid`: `deltaY` mueve la vista. El foco no se mueve (FR-028) |
| Las flechas ‹ › (solo `RowList`) | Clic | La fila se mueve `pageStep(1712, 244)` = 1 708 px hacia ese lado, limitada (FR-029) |

- Las filas y carátulas que se pintan salen del desplazamiento, como hoy: las visibles ± 1. Al desplazar no quedan huecos (spec, filas y rejillas muy largas).
- Si el panel táctil manda muchos avisos seguidos y se nota, se junta un solo repintado por fotograma con `requestAnimationFrame`.

### Flechas ‹ ›

| Regla | Detalle |
|---|---|
| Fila bajo el ratón | `mouseenter` y `mouseleave` en cada `.row`, solo con `desktopMouse()` |
| Cuándo se pintan | En la fila bajo el ratón: ‹ si su desplazamiento es mayor que 0, y › si es menor que el máximo. Solo se ven en modo ratón (§8) |
| Aspecto | Una franja a cada lado de la fila de carátulas, encima de ellas, con el carácter ‹ o ›. Sin texto traducible y sin `title` (FR-024) |
| Clic | Mueve la fila. No llega a la carátula de debajo (`stopPropagation`) |

### Panel del canal (FR-032, research D-18)

- `onFocusItem(fila, columna)` en `RowList`, o `onFocusItem(índice)` en `Grid`, se llama también al entrar el ratón en una carátula, solo si `mouseMode()`.
- Con el teclado, el panel sigue al foco como hoy.

## 5. Listas normales: episodios, guía, registro de errores, menú lateral y Ajustes

| Cambio | Detalle |
|---|---|
| Se desplazan con la rueda | Con `is-desktop`, `.episode-list`, `.guide-list`, `.errorlog-list`, `.side-menu` y `.settings` llevan `overflow-y: auto`, con la barra oculta. `.side-menu` mantiene `overflow-x: hidden`, y `.settings` ocupa todo el alto de su hueco. Es el desplazamiento suave del navegador (FR-028) |
| Seguir al foco | En `SeriesDetail`, `ChannelGuide`, `ErrorLog` y `SideMenu`, `ensureVisible` pasa a ejecutarse en `useLayoutEffect(…, [zone.focus])`, solo si `zone.focus && !zone.focus.byMouse`. Hoy se ejecuta en cada pintado, lo que desharía lo movido con la rueda |
| Guía y registro de errores | Sus elementos no se pueden pulsar: en Windows, pasar el ratón no los resalta ni mueve el foco. Antes sí lo movía |

Ajustes no sigue al foco, como hoy. Solo desborda con el aviso de caducidad o con la línea de versión pendiente, y lo que queda fuera es el texto de la versión, que está debajo del último botón. Ningún botón puede quedar oculto al desplazar con la rueda. Se comprueba en tasks T041.

Los desplegables, como la ventana "Ordenar por" (spec 007), caben enteros: la rueda no tiene nada que desplazar.

## 6. Funciones puras de desplazamiento: [scroll.ts](../../../src/app/nav/scroll.ts)

```ts
/** Limita un desplazamiento a [0, content − view]. Si el contenido cabe, 0. */
export function clampScroll(value: number, content: number, view: number): number;

/** Paso de las flechas ‹ ›: las tarjetas enteras que caben en `view`, en píxeles. */
export function pageStep(view: number, pitch: number): number;
```

`ensureVisible` no cambia.

## 7. Menú lateral en Windows: [SideMenu.tsx](../../../src/app/components/SideMenu.tsx) (research D-19)

| Gesto | Con `desktopMouse()` | En la TV y con las teclas |
|---|---|---|
| Entrar el ratón | Solo `setHovering(true)`: el menú se abre, sin guardar ni tomar el foco | Como hoy |
| Salir el ratón | Solo `setHovering(false)`: el menú se cierra si no tiene el foco. No devuelve el foco, porque no lo tomó | Como hoy |
| Pasar por una entrada | La resalta (CSS) | Como hoy (mueve el foco) |
| Clic en una entrada | `zone.select`: el foco va a la entrada y después a la rejilla elegida, como hoy | Como hoy |
| Rueda con el menú abierto | Desplaza la lista (§5) | Como hoy |

## 8. CSS ([app.css](../../../src/styles/app.css))

### Clases en `<html>` (§1)

| Clase | Efecto |
|---|---|
| `is-desktop` | Activa las listas desplazables (§5) y los cursores. No cambia nada más |
| `is-mouse` | **La marca del foco no se ve**: `.is-focused` sin contorno, y `.btn.is-focused` y `.profile.is-focused` con su fondo normal (FR-030).<br>**El resaltado sí se ve**: `:hover` en `.btn`, `.card`, `.card-more`, `.row-title`, `.profile`, `.side-entry`, `.episode`, `.field-box` y `.row-arrow`, con el mismo estilo que hoy tiene `.is-focused` en cada uno (research D-16).<br>**Las flechas ‹ › se ven** |
| Sin `is-mouse` | `:hover` no pinta nada y las flechas ‹ › no se ven. Al pulsar una flecha del teclado desaparece el resaltado y vuelve la marca del foco |

### Cursor (FR-027)

Con `is-desktop`:

- **Mano** (`cursor: pointer`): en `.card`, `.card-more`, `.row-arrow` y el recuadro del perfil, que es un `.btn`. Ya la tenían `.btn`, `.profile`, `.side-entry`, `.row-title`, `.episode`, `.track` y `.controls-bar`.
- **Cursor de escribir**: en los campos de texto (`.field-box`).
- **Flecha normal**: en el resto.

### Recuadro del perfil

`.btn-avatar`: cuadrado, sin el ancho mínimo de `.btn` y con el avatar pequeño dentro. Tiene la misma altura que las pestañas ([inicio-y-salida.md §1](./inicio-y-salida.md)).

## 9. Lo que no cambia

- **TV**:
  - `pointer.ts` no se instala, y `useZone` hace lo de hoy;
  - la rueda mueve el foco;
  - ninguna clase nueva en `<html>`;
  - las listas siguen con `overflow: hidden`.

  `RowList`, `Grid` y las listas siguen al foco cada vez que cambia, que en la TV es lo mismo que hoy.
- **Reproductor en Windows**:
  - pasar el ratón por los controles mueve el foco, que se ve;
  - mover el ratón enseña los controles;
  - el clic en el vídeo hace lo de hoy;
  - la rueda no hace nada (US4-11, FR-033).
- **Teclado de Windows**: igual que hoy (FR-031).
- **Escala**: la interfaz se sigue escalando a la ventana, con bandas si hace falta (FR-033).

## 10. Casos de prueba

### `tests/unit/pointer.test.ts` (nuevo, con `createPointerState`)

| Id | Pasos | Resultado |
|---|---|---|
| P-1 | Estado inicial | Modo teclado |
| P-2 | Mover el ratón a (10, 10) | Modo ratón |
| P-3 | Modo ratón, pulsar una flecha | Modo teclado y `useKeys()` devuelve `true`. Una segunda flecha devuelve `false` |
| P-4 | Modo teclado tras un movimiento a (10, 10), y otro aviso de movimiento en (10, 10) | Sigue en modo teclado: no cuenta como movimiento |
| P-5 | Modo ratón y se abre el reproductor | `mouseMode()` y `desktopMouse()` en `false`. Al salir, vuelven los valores de antes |
| P-6 | Plataforma de la TV | `desktopMouse()` y `mouseMode()` siempre en `false` |

### `tests/unit/spatial.test.ts` (ampliado)

| Id | Pasos | Resultado |
|---|---|---|
| SP-1 | Foco en (0, 2) y `reveal()` | `onFocus(0, 2, false)` otra vez. El foco no se mueve |
| SP-2 | `focusZone('z', 1, 3, true)` | `onFocus(1, 3, true)` |
| SP-3 | Después de SP-2, `move('right')` | `onFocus(1, 4, false)` |
| SP-4 | `reveal()` sin ninguna zona con foco | Foco automático en la primera zona disponible |

### `tests/unit/scroll.test.ts` (nuevo)

| Id | Entrada | Resultado |
|---|---|---|
| S-1 | `clampScroll(-50, 2000, 860)` | 0 |
| S-2 | `clampScroll(5000, 2000, 860)` | 1 140 |
| S-3 | `clampScroll(300, 500, 860)` (cabe) | 0 |
| S-4 | `pageStep(1712, 244)` | 1 708 |
| S-5 | Fila de 50 carátulas (máximo 50 × 244 − 24 − 1 712 = 10 464 px), desde 0 y sumando `pageStep` con `clampScroll` | Llega al máximo en 7 pasos (SC-009) |

Lo demás se comprueba usando la app ([quickstart.md §6](../quickstart.md)).
