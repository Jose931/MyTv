# Contrato: acabado (sombras, foco, movimiento, tipografía y degradados)

**Feature**: [spec.md](../spec.md) · **Plan**: [plan.md](../plan.md) · **Investigación**: [research.md](../research.md) D-07 … D-14 · **Valores**: [data-model.md §3](../data-model.md)

Cubre la US4 (sombras), la US5 (foco y movimiento) y la US6 (tipografía y degradados), en la TV y en Windows.

---

## 1. Reglas generales

- **Solo cambia cómo se pinta**. Las propiedades que se tocan son `box-shadow`, `transform`, `background` (solo degradados entre variables de la app), `text-shadow`, `letter-spacing`, `font-weight`, `transition` y `animation`.
  - No cambian tamaños de caja, márgenes, posiciones ni el orden (FR-012).
  - Tampoco el ancho de nada del menú superior, salvo el campo de búsqueda ([marca.md §4](./marca.md)).
- **Excepciones de medida, con motivo**:
  - La altura de línea fija de `.card-title` y `.card-meta` (§4). Coincide con la altura normal de su letra: no mueve nada que se vea.
  - `FOCUS_ROOM` en la rejilla (§4): solo cambia dónde se para el desplazamiento al bajar.
- **Compatible con Chromium 53**: nada de `gap`, `grid`, `display: contents` ni `outline` redondeado. Sí hay variables CSS, `transform`, `transition`, `@keyframes`, `box-shadow` múltiple y degradados lineales.
- **Mismo resultado en la TV y en Windows**. La única excepción posible está en §9 (FR-014).
- **Comentarios**: todo lo nuevo va marcado con `/* 009 · … */`, como las specs anteriores.

## 2. Variables

En `:root`, junto a los colores ([data-model.md §3.2](../data-model.md)):

```css
--shadow-1: 0 2px 6px rgba(0, 0, 0, .35);
--shadow-2: 0 6px 16px rgba(0, 0, 0, .45);
--shadow-3: 0 14px 32px rgba(0, 0, 0, .6);
--shadow-4: 0 20px 60px rgba(0, 0, 0, .7);
--ring: 0 0 0 6px var(--focus);
--ring-off: 0 0 0 0 rgba(255, 213, 74, 0);
```

**Regla de las listas**: en un mismo elemento, la sombra en reposo y la del foco tienen siempre **dos** sombras, primero el anillo y después la profundidad (`var(--ring-off), var(--shadow-1)` → `var(--ring), var(--shadow-1)`). Así la transición interpola sombra a sombra.

## 3. Elementos: reposo, foco y ratón

- **Foco** = `.is-focused` con las teclas, en la TV y en Windows.
- **Ratón** = `html.is-mouse …:hover`, solo en Windows. Se pinta igual que el foco (FR-023).
- **Foco con el ratón** = `html.is-mouse … .is-focused`: se pinta como en reposo. La marca del foco no se ve (spec 008, FR-030), pero se conservan la profundidad y, en los botones, el fondo de la pestaña activa.

| Elemento | Dónde va la sombra | Reposo | Foco y ratón | ¿Crece? |
|---|---|---|---|---|
| Carátula (`.card`) | `.card-image` | `--ring-off, --shadow-2` | `--ring, --shadow-3` | Sí: `.card` `scale(1.05)` desde `50% 0`, `z-index: 2` |
| «Ver todo» (`.card.card-more`) | La propia `.card-more` | `--ring-off, --shadow-2` | `--ring, --shadow-3` | Sí, igual que la carátula |
| Perfil (`.profile`) | `.avatar` de `.profile-picture` | `--ring-off, --shadow-2` | `--ring, --shadow-3` | Sí: `.profile-picture` `scale(1.08)` desde el centro. El fondo `--surface-2` del perfil con el foco se queda, como hoy |
| Botón, pestaña, ← Atrás, botones de avisos y del reproductor, recuadro del perfil (`.btn`) | `.btn` | `--ring-off, --shadow-1` | `--ring, --shadow-1`. Fondo `#3a4260`, como hoy, salvo la pestaña activa, que sigue en `--accent` | No |
| Entrada del menú lateral (`.side-entry`) | `.side-entry` | `--ring-off` | `--ring` | No |
| Capítulo (`.episode`), programa de la guía (`.guide-program`), entrada del registro (`.errorlog-entry`) | El propio elemento | `--ring-off, --shadow-1` | `--ring, --shadow-1` | No |
| Pista de audio o subtítulos (`.track`) | `.track` | `--ring-off` | `--ring`, solo con el foco: está en el reproductor, sin `is-mouse` | No |
| Campo de texto (`.field-box`) | `.field-box` | `--ring-off` | `--ring` | No |
| Título de fila (`.row-title`), solo ratón | `.row-title`, con `border-radius: 8px` | — | `--ring` | No |
| Flechas ‹ › (`.row-arrow`), solo ratón | `.row-arrow` | `--ring-off, --shadow-2` | `--ring, --shadow-2` | No |

**Sombras sin foco** (FR-015 a FR-017):

| Elemento | Sombra |
|---|---|
| `.avatar`, salvo `.avatar-small`, que va dentro de un botón (Ajustes, «Editar perfil») | `--shadow-2` |
| `.detail-cover` (portada de la ficha) | `--shadow-2` |
| `.channel-panel` | `--shadow-2` |
| `.player-skip .btn` («Ver siguiente capítulo», «Saltar introducción») | `--ring-off, --shadow-2`. Con el foco: `--ring, --shadow-2`. Sin reglas de ratón: en el reproductor `<html>` no lleva `is-mouse`, así que se ve el anillo del foco |
| `.overlay-box` («Ver siguiente capítulo» a pantalla completa, reconexión) | `--shadow-4` |
| `.tracks-menu` | `--shadow-4` |
| `.dialog` | `--shadow-4` |
| `.side-menu.is-open` | `20px 0 60px rgba(0, 0, 0, .7)`. Hoy es `10px 0 30px rgba(0, 0, 0, .6)`: va hacia la derecha porque el menú está pegado al borde izquierdo |

**Ajustes**: `.settings-info` no lleva fondo, así que no hay recuadros que separar. Su profundidad es la de los botones (`--shadow-1`, FR-018). No se añade ningún recuadro (FR-012).

**Marco que sigue la forma** (FR-020): el anillo de `box-shadow` usa el `border-radius` de cada elemento: carátula 8, botón 10, entrada 12, capítulo 8, avatar 24, campo 10. No hay que tocar ningún radio, salvo el del título de fila al pasar el ratón.

**Lo que se quita**:

- `.is-focused { outline: … }`.
- `html.is-mouse .is-focused { outline: none }`.
- Las reglas `outline` de `html.is-mouse …:hover` de la spec 008. Se sustituyen por las de esta tabla.

**Lo que se queda**: el fondo `--surface-2` del perfil con el foco y al pasar el ratón, y su fondo transparente con el foco mientras se usa el ratón (spec 008). Así lo dice research D-11, y la spec no pide quitarlo (FR-013).

**Orden en el CSS**: primero el reposo, después el foco, después «foco con el ratón» y por último «ratón» (`:hover`). Con la misma especificidad gana el último, así que lo que está debajo del ratón se resalta aunque además tenga el foco.

## 4. Crecimiento y espacio (D-09)

```css
.card { transform-origin: 50% 0; }
.card.is-focused { transform: scale(1.05); z-index: 2; }
.card-title { line-height: 32px; }
.card-meta { line-height: 26px; }
.profile-picture { transform-origin: 50% 50%; }
.profile.is-focused .profile-picture { transform: scale(1.08); }
```

[Grid.tsx](../../../src/app/components/Grid.tsx):

```ts
/** Sitio bajo la fila enfocada para que la carátula que crece no se corte (spec 009, D-09). */
const FOCUS_ROOM = 28;
// Seguir al foco hacia abajo:
else if (top + GRID_ROW_H + FOCUS_ROOM > offY.current + VIEW_H) offY.current = top + GRID_ROW_H + FOCUS_ROOM - VIEW_H;
// Rueda (Windows): el final del contenido deja el mismo sitio:
offY.current = clampScroll(offY.current + e.deltaY, rowCount * GRID_ROW_H + FOCUS_ROOM, VIEW_H);
```

- **Hacia arriba no cambia**: la carátula empieza 20 px por debajo de su hueco y el anillo ocupa 6.
- **[Row.tsx](../../../src/app/components/Row.tsx) no cambia**: las cuentas de research D-09 muestran que cabe.
- **Comprobación**: SC-007 y quickstart §7.

## 5. Movimiento (D-10)

### 5.1 Transiciones

```css
.card, .profile-picture { transition: transform 150ms ease-out; }
.card-image, .avatar { transition: box-shadow 150ms ease-out; }
.card-more { transition: transform 150ms ease-out, box-shadow 150ms ease-out; }   /* «Ver todo» también es .card: con dos reglas, una taparía a la otra */
.btn, .side-entry, .episode, .guide-program, .errorlog-entry, .track, .field-box, .row-title, .row-arrow {
  transition: box-shadow 120ms ease-out, background-color 120ms ease-out;
}
.side-menu { transition: width 150ms ease-out, background-color 150ms ease-out, box-shadow 150ms ease-out; }
.side-label { transition: opacity 150ms ease-out; }   /* hoy 150ms sin curva */
```

No hay transición en `left` ni en `top`: las filas y la rejilla se desplazan de golpe, como hoy (FR-026).

### 5.2 Avisos

```css
@keyframes mytv-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes mytv-dialog-in { from { opacity: 0; transform: scale(.96); } to { opacity: 1; transform: none; } }
@keyframes mytv-fade-out { from { opacity: 1; } to { opacity: 0; } }
.dialog-backdrop { animation: mytv-fade-in 150ms ease-out; }
.dialog { animation: mytv-dialog-in 150ms ease-out; }
.dialog-backdrop.is-closing { animation: mytv-fade-out 120ms ease-in forwards; pointer-events: none; }
.dialog-backdrop.is-closing .dialog { animation: none; }
```

[Dialog.tsx](../../../src/app/components/Dialog.tsx):

- **`closeDialog(id)`**: además de quitar el aviso de `active`, guarda su `DialogSpec` en `closing` (una lista, casi siempre de 0 o 1 elementos). Pasados 120 ms lo borra y vuelve a avisar a los oyentes (`emit`).
- **`DialogHost`**: pinta primero las copias de `closing` y después el aviso de arriba de `active`, como hoy.
- **La copia (`DialogGhost`)**:
  - mismo marcado que `DialogView`: `div.dialog-backdrop.is-closing > div.dialog > p.dialog-message + div.dialog-buttons > button.btn…`;
  - sin `useZone`, sin `pushLayer`, sin `pushKeyHandler` y sin manejadores de ratón;
  - ningún botón con `is-focused`.
- **Lo que no cambia**: `showDialog`, `confirm`, `hasOpenDialog` y la pila. `hasOpenDialog()` mira solo `active`, así que la copia no cuenta como aviso abierto.
- **Teclas**: al desmontarse `DialogView`, su capa de foco y su manejador de teclas se quitan en el mismo momento que hoy. La siguiente pulsación ya va a la pantalla (FR-025).

### 5.3 Sin movimiento en el reproductor (FR-026)

[App.tsx](../../../src/app/App.tsx): `.app-root` lleva además `on-player` cuando `entry.name === 'Player'`.

Al final de `app.css`:

```css
/* 009 · En el reproductor no se añade movimiento (FR-026): ni transiciones ni animaciones, tampoco en un aviso encima. */
.app-root.on-player * { transition: none; animation: none; }
.app-root.on-player .dialog-backdrop.is-closing { display: none; }
```

Las sombras y los anillos se ven también en el reproductor (US4-5), pero aparecen sin transición.

### 5.4 Respuesta inmediata (FR-025)

No se añade ninguna espera en el código: ni `setTimeout` antes de mover el foco, ni `transitionend`, ni bloqueo de teclas. La única espera nueva es la de la copia del aviso, que solo borra algo que ya no responde.

## 6. Tipografía (D-12)

| Clase | Elemento | Hoy | Ahora |
|---|---|---|---|
| `.screen-title` | `h1`, 52 px, negrita | — | `letter-spacing: -0.5px` |
| `.detail-title` | `h1`, 58 px, negrita | — | `letter-spacing: -0.5px` |
| `.profiles-title` | `h1`, 60 px, negrita | — | `letter-spacing: -0.5px` |
| `.updating-title` | `h1`, 52 px, negrita | — | `letter-spacing: -0.5px` |
| `.side-view-title` | `h2`, 40 px, negrita | — | `letter-spacing: -0.5px` |
| `.settings-heading` | `h2`, 34 px, negrita (títulos de sección de Ajustes) | — | `letter-spacing: -0.5px` |
| `.row-title` | `div`, 32 px, normal | — | `font-weight: 600` |
| `.card-title`, `.card-meta` | `div`, 24 y 20 px | Altura de línea normal | 32 px y 26 px (§4) |
| Datos secundarios: `.card-meta`, `.detail-meta`, `.episode-duration`, `.channel-panel-category`, `.settings-label` | — | `--muted` | Sin cambios: ya se distinguen de los nombres |

- **Lo que no cambia**: ningún `font-size` ni `font-family`, y los demás `line-height`. El del argumento de la ficha tampoco, porque con más altura de línea su alto máximo dejaría ver menos texto (FR-028).
- **Lo que no se pone en negrita**: `.btn`, `.card-title` y `.side-label`.

## 7. Degradados (D-13)

```css
.screen { background: linear-gradient(to bottom, var(--surface) 0, var(--bg) 540px); }
.side-menu { background: transparent; }                    /* cerrado; abierto sigue en var(--surface) */
.card-placeholder,
.card-more,
.detail-cover { background: linear-gradient(135deg, var(--surface-3), var(--surface)); }
```

**Reproductor** (FR-030):

| Clase | Hoy | Ahora |
|---|---|---|
| `.controls-top` | `linear-gradient(rgba(0, 0, 0, .75), rgba(0, 0, 0, 0))` | `rgba(0, 0, 0, .85)` → 0 |
| `.controls-bottom` | `rgba(0, 0, 0, 0)` → `.8` | 0 → `.9` |
| `.live-banner` | 0 → `.85` | 0 → `.9` |
| `.controls-title`, `.controls-time`, `.live-banner .live-info-name`, `.live-banner .live-info-line` | Solo `.controls-title`: `0 1px 4px rgba(0, 0, 0, .8)` | `text-shadow: 0 2px 6px rgba(0, 0, 0, .8)` |

- **Fondo del reproductor**: `.screen-player` mantiene `#000`, o `transparent` con `html.video-mode`, porque va después de `.screen` en el CSS.
- **Windows**: estos degradados van dentro de los controles, que se quitan al ocultarse, así que no queda ninguna zona oscura sobre el vídeo (caso límite del reproductor de Windows).

## 8. Lo que no cambia

- Colores (`:root`), tipos de letra y tamaños de letra.
- Disposición de pantallas, número de carátulas por fila y en la rejilla, tamaño de las carátulas sin foco.
- `Row.tsx`, `spatial.ts`, `useZone.ts`, `keys.ts`, `pointer.ts` y el resto de la navegación.
- La pantalla del cargador de la TV ([src/loader/screen.ts](../../../src/loader/screen.ts)).
- El icono de Windows y `windows/`.

## 9. Solo en la TV, si S-1 lo pide (D-14, FR-032)

Al final de `app.css`, un bloque que empieza vacío y se rellena con el resultado de S-1, de uno en uno:

```css
/* 009 · Solo en la TV (FR-014, FR-032). Cada regla, con el motivo apuntado en research.md (Resultado de S-1). */
/* 1 */ html:not(.is-desktop) .card, html:not(.is-desktop) .profile-picture { transition: none; }
/* 2 */ html:not(.is-desktop) .card-image, html:not(.is-desktop) .card-more { --shadow-2: 0 4px 8px rgba(0, 0, 0, .45); }
/* 3 */ html:not(.is-desktop) .card:not(.is-focused) .card-image,
        html:not(.is-desktop) .card-more:not(.is-focused) { box-shadow: var(--ring-off), 0 0 0 0 transparent; }
/* 4 */ html:not(.is-desktop) .screen { background: var(--bg); }
```

- **Regla 2**: solo cambia la sombra de las carátulas, como dice research D-14. Los avatares, la portada, el panel del canal, las flechas y los botones del reproductor siguen con la de Windows.
- **Regla 3**: solo toca lo que no tiene el foco (`:not(.is-focused)`), así que la carátula y «Ver todo» con el foco conservan `--ring, --shadow-3` (FR-019).
- **Windows**: siempre lleva `is-desktop`, así que no le afecta ninguna (FR-014).
- **Si al final no hace falta ninguna**, el bloque no se escribe.
