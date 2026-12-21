---

description: "Lista de tareas de la feature 008: cambio de perfil desde Inicio, aviso al salir, y pantalla completa y manejo de ordenador en Windows"
---

# Tareas: MyTv – Cambio de perfil desde Inicio, confirmación al salir, y pantalla completa y manejo de ordenador en Windows

**Entrada**: documentos de diseño de `/specs/008-cambio-sesion/`

**Requisitos previos**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Pruebas**: solo las que pide el plan.

- Vitest para la lógica pura:
  - `scroll.ts` (S-);
  - `window-state.js` (W-);
  - `pointer.ts` (P-);
  - `spatial.ts` (SP-);
  - la paridad de textos.
- Las pantallas se validan usando la app con [quickstart.md](./quickstart.md) (Principio IV).

**Organización**: por historia de usuario, en el orden del plan. La base común (Fase 2) va antes que todas. No hay dependencias entre historias, pero algunas tocan el mismo fichero:

- US2 y US3 tocan el `exitHandler` de `src/main.tsx`, y US4 añade ahí `installPointer`. No se hacen a la vez.
- US1 cambia `Buttons.tsx` y US4 cambia el ratón a través de `useZone.ts`. Conviene hacer US1 antes.

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: se puede hacer a la vez que las demás tareas [P] de su bloque, porque toca ficheros distintos. Si antes hace falta terminar otra tarea, lo dice la propia tarea.
- **[US1…US4]**: historia de usuario a la que pertenece la tarea.
- **👤**: necesita al propietario (la TV, un ordenador con Windows 10 u 11, dos monitores, la cuenta de IPTV o una decisión). No se puede dar por hecha sin esa persona.
- **🚦**: puerta. No se sigue con la historia hasta que se cumple.

## Convención de rutas

| Qué | Dónde |
|---|---|
| Proceso principal de Electron | `windows/` |
| Plataforma | `src/platform/` |
| Navegación | `src/app/nav/` |
| Componentes | `src/app/components/` |
| Pantallas | `src/app/screens/` |
| Estilos | `src/styles/app.css` |
| Textos | `src/core/i18n/` |
| Pruebas | `tests/unit/` |
| Guías de usuario | `docs/` |

No se toca nada de `service/`, `webos/`, `src/loader/` ni `src/core/` (salvo los textos). Tampoco `Profiles.tsx`, `Settings.tsx`, `Dialog.tsx`, `Player.tsx` ni `src/app/player/`.

## Reglas que valen para todas las tareas

- **La TV no cambia**, salvo el aviso de salida (FR-023, FR-034).
  - Lo nuevo de Windows depende de una de estas tres cosas: `platform.id === 'windows'`, `desktopMouse()` / `mouseMode()` de `pointer.ts`, o la clase `is-desktop` / `is-mouse` en `<html>`.
  - En la TV, `useZone`, la rueda y las listas hacen exactamente lo de hoy.
- **El reproductor de Windows no cambia**: el ratón mueve el foco por los controles, como hoy (research D-20). La rueda no hace nada, porque deja de haber manejador global en Windows.
- **Chromium 53 (TV)** en todo lo que también carga la TV: `pointer.ts`, `spatial.ts`, `useZone.ts`, `keys.ts`, `scroll.ts`, `Row.tsx`, `Grid.tsx`, `Home.tsx`, `Buttons.tsx`, etc.
  - Sin CSS Grid, `gap` ni `sticky`.
  - Sin `Object.entries`, `Object.values`, `padStart`, `Array.flat`, `Array.prototype.find` ni `Promise.finally` fuera de lo que ya cubre `src/polyfills.ts`. Para buscar, `filter(...)[0]`, como el resto del código.
  - `requestAnimationFrame` sí existe.
- **Textos**: siempre con `t(...)`, en `es.json` y `en.json` a la vez. La prueba de paridad de `tests/unit/i18n.test.ts` lo vigila. El recuadro del perfil y las flechas ‹ › **no llevan texto visible ni atributo `title`** (FR-024).
- **Estilos**: T007 (recuadro) y T034 (manejo de ordenador) cambian `src/styles/app.css`.
  - Cada una añade su propio bloque al final del fichero, con un comentario de cabecera (`/* 008 · … */`), y no cambia reglas que ya existen.
  - La única excepción son los selectores nuevos que empiezan por `html.is-desktop` o `html.is-mouse`, que se añaden en ese bloque.
- **Lo guardado solo se amplía** (spec 006).
  - Lo único nuevo es `%APPDATA%\mytv\window-state.json` (data-model §1).
  - `localStorage` no cambia.
- **Sin alcance fantasma** (Principio III). No se añade nada de esto:
  - F11, opción de pantalla completa en Ajustes ni doble clic en el vídeo;
  - barras de desplazamiento visibles, menú del botón derecho ni moverse con Tab;
  - animación de la rueda;
  - recordar el desplazamiento al volver;
  - espera en el panel del canal;
  - el nombre del perfil junto al avatar;
  - aviso de salida en Windows.
- **Decisión confirmada con el usuario (2026-12-21, research D-12)**: después de usar el ratón, la primera flecha solo enseña dónde está el foco, sin moverlo.
- **En PowerShell** se escribe `npm.cmd` y `npx.cmd`.

---

## Fase 1: Preparación

**Objetivo**: partir de una base conocida.

- [X] T001 Ejecutar `npm test`, `npm run typecheck` y `npm run build` sin cambios en el código, y apuntar en esta tarea cuántas pruebas pasan (línea base).
  - **Línea base (2026-12-21)**: 43 ficheros y 631 pruebas en verde; `typecheck` y `build` sin errores.

---

## Fase 2: Base común (bloquea todas las historias)

**Objetivo**: los textos nuevos y las funciones puras de desplazamiento.

**⚠️ Ninguna historia empieza hasta terminar esta fase.**

- [X] T002 [P] Añadir los textos de [data-model.md §6](./data-model.md) en `src/core/i18n/es.json` y `src/core/i18n/en.json`:

  | Clave | es.json | en.json |
  |---|---|---|
  | `exit.confirm` | "¿Quieres salir de MyTv?" | "Do you want to exit MyTv?" |
  | `exit.quit` | "Salir" | "Exit" |

  "Cancelar" ya existe (`common.cancel`).
- [X] T003 [P] Añadir a `src/app/nav/scroll.ts` dos funciones, con la interfaz de [contracts/raton-windows.md §6](./contracts/raton-windows.md). `ensureVisible` no cambia.
  - `export function clampScroll(value: number, content: number, view: number): number`: devuelve `Math.max(0, Math.min(value, content - view))`. Si `content <= view`, siempre 0.
  - `export function pageStep(view: number, pitch: number): number`: devuelve `Math.floor(view / pitch) * pitch`.
- [X] T004 [P] Crear `tests/unit/scroll.test.ts` (depende de T003) con los casos S-1 a S-5 de [contracts/raton-windows.md §10](./contracts/raton-windows.md):
  - `clampScroll(-50, 2000, 860)` → 0;
  - `clampScroll(5000, 2000, 860)` → 1 140;
  - `clampScroll(300, 500, 860)` → 0;
  - `pageStep(1712, 244)` → 1 708;
  - una fila de 50 carátulas, con máximo 49 × 244 + 220 − 1 712 = 10 464 px, llega al máximo en 7 pasos de `pageStep` limitados con `clampScroll`.
- [X] T005 Ejecutar `npm test` y `npm run typecheck`: todo en verde, con las pruebas nuevas y la paridad de textos.

**Punto de control**: textos y funciones de desplazamiento listos. Las historias pueden empezar.

---

## Fase 3: Historia 1 – Cambiar de perfil desde Inicio (P1) 🎯 MVP

**Objetivo**: un recuadro con el avatar del perfil en uso a la izquierda de 🔍, en todas las pestañas de Inicio, que abre "¿Quién está viendo?".

**Prueba independiente**:

1. Entrar con un perfil y ver su avatar en el menú superior.
2. Pulsarlo, elegir otro perfil y ver Inicio > Todo con el contenido y el avatar del nuevo.
3. Volver a pulsarlo y salir con Atrás: sigo en Inicio como estaba, con el mismo perfil.

- [X] T006 [P] [US1] En `src/app/components/Buttons.tsx`, añadir el recuadro como variante de botón ([contracts/inicio-y-salida.md §1](./contracts/inicio-y-salida.md), "Cambios en `Buttons.tsx`"):
  - `ButtonSpec.avatar?: { name: string; image: string | null }`, con su comentario: "Recuadro del perfil: pinta el avatar en lugar del texto (spec 008)".
  - Si `b.avatar` está, el `<button>` lleva además la clase `btn-avatar` y dentro solo `<Avatar name={b.avatar.name} image={b.avatar.image} small />` de `./Avatar`: sin `btn-label`, sin icono y sin pista. Sin atributo `title`.
  - `label` se sigue usando para `keepFocus`, pero no se pinta.
  - Los botones sin `avatar` no cambian.
- [X] T007 [P] [US1] En `src/styles/app.css`, un bloque `/* 008 · Recuadro del perfil */` con `.btn-avatar`:
  - cuadrado, `min-width: 0` y el relleno justo para que mida lo mismo de alto que una pestaña (`.btn`: `padding: 14px 32px`, letra de 28 px y borde de 3 px), con el `.avatar-small` dentro;
  - si hace falta, se ajusta el tamaño del avatar solo dentro de `.btn-avatar`.

  **No puede hacer más alto `.topbar`**: el menú lateral empieza en `top: 120px` (o `190px` con `.has-banner`). Comprobarlo abriendo Inicio con y sin el aviso de caducidad.

  **Anotado al implementar (2026-12-21)**: el código no es como lo daba por hecho el plan. El campo de la lupa está fuera de la zona de pestañas y se pone delante con `order: 1`, así que, dentro de las pestañas, el recuadro quedaría a la derecha del campo y no a la izquierda (contrato §1, "[recuadro] [campo] [Todo]"). Chromium 53 no tiene `display: contents` para colocarlo entre medias. Se sigue la intención del contrato así:
  - `.topbar.has-profile` (clase nueva, la pone `Home.tsx` cuando hay recuadro) gana `position: relative` y un hueco a la izquierda de 92 px (72 del recuadro + 20 de separación, como entre pestañas);
  - `.topbar .tabs .btn-avatar` va fijo en ese hueco (`position: absolute`), 72 px de ancho y de alto el de la barra menos los márgenes de 6 px de una pestaña (`calc(100% - 12px)`). Así mide justo lo que una pestaña y no hace la barra más alta, con cualquier letra (Windows y TV);
  - el DOM, la columna 0 y la navegación no cambian.

  Con la lupa abierta quedan unos 40 px libres en la barra (antes, unos 130). Comprobar en T011/T012 que las pestañas no pasan a dos líneas, sobre todo en la TV, cuya letra puede ser más ancha.
- [X] T008 [US1] En `src/app/screens/Home.tsx` (depende de T006), pintar el recuadro en la columna 0 de `home-tabs` ([contracts/inicio-y-salida.md §1](./contracts/inicio-y-salida.md), research D-01 a D-03):
  - **El perfil**: `const me = getMain() ? getMain().profiles.filter((p) => p.id === profile)[0] : undefined`, con `getMain` de `src/core/account-store.ts`.
  - **El botón**: si `me` existe, `profileButton: ButtonSpec = { label: me.name, avatar: { name: me.name, image: me.avatar }, onPress: () => router.push('Profiles') }`. Es lo mismo que hace "Cambiar de perfil" de `Settings.tsx` (FR-004, D-02).
  - **Los botones de la zona**: `[profileButton]` (si existe) + `[searchButton]` (si la búsqueda está cerrada) + las pestañas.
  - **Columnas**:
    - `const lead = me ? 1 : 0`;
    - `tabCol(tab, open)` pasa a ser `índice de la pestaña + (open ? 0 : 1) + lead`;
    - la columna de 🔍 deja de ser la constante `SEARCH_BUTTON` y pasa a ser `{ zoneId: TABS_ZONE, row: 0, col: lead }`, calculada en cada pintado, también en `closeSearch` y en `openSearch` (`restoreFocus`).

    Si el perfil no está en la cuenta, no se pinta el recuadro (`lead = 0`): `checkProfile` ya lleva a elegir perfil.
  - **La lupa abierta y vacía**: `searchOpen` empieza abierta también cuando los parámetros traen `searchRestore`, es decir, cuando la lupa estaba abierta al salir: `useState(!!props.query || !!(root && root.params.searchRestore))`. Así, al volver de "¿Quién está viendo?" con Atrás, la lupa sigue abierta aunque estuviera vacía (US1-7). `searchRestore` ya se borra al cerrar la lupa, al cambiar de pestaña y al elegir una entrada lateral.
  - **Lo que no cambia**: `home-tabs` sigue con `autofocus={false}`, así que el foco al abrir Inicio es el de hoy (FR-010). Siguen funcionando con la columna nueva: ↑ desde el contenido (`activeCol`), `onTop` del menú lateral, `go()` con la búsqueda abierta y `onEmpty`.
  - **Anotado al implementar**: `<div class="topbar">` pasa a llevar también `has-profile` cuando hay recuadro (ver T007).
- [X] T009 [US1] En el manejador de teclas de `src/app/screens/Home.tsx` (depende de T008; mismo fichero), las reglas de research D-04 con la búsqueda abierta (`latest.current.searchOpen`). Solo si `lead = 1`. Cada regla devuelve `true`:

  | Foco | Tecla | Acción |
  |---|---|---|
  | `SEARCH_ZONE` | `left` | `spatial.focusZone(TABS_ZONE, 0, 0)` |
  | `TABS_ZONE` en la columna 0 | `right` | `spatial.focusZone(SEARCH_ZONE, 0, 0)` |
  | `TABS_ZONE` en la columna 1 (Todo) | `left` | `spatial.focusZone(SEARCH_ZONE, 0, 0)` |
  | `SEARCH_ZONE` | `right` | `spatial.focusZone(TABS_ZONE, 0, 1)` |

  - La columna se lee con `spatial.snapshot()`.
  - Estas reglas van **antes** de la de `up` y de la de `back`, que no cambian.
  - En Windows, con el campo escribiendo, ← y → nunca llegan aquí porque los atrapa `keys.ts` (campo de texto), así que mueven el cursor del texto.
  - Con la búsqueda cerrada, ← desde 🔍 y → desde el recuadro funcionan sin reglas nuevas, por la navegación normal de la zona.
- [X] T010 [US1] En `src/app/screens/Home.tsx` (depende de T008; mismo fichero), volver a pintar Inicio tras cada sincronización, para que el recuadro enseñe la imagen o la inicial nuevas en cuanto llegan (FR-008, research D-03):
  - `useEffect(() => onSynced(() => repaint((n) => n + 1)), [])`, con `onSynced` de `src/core/sync.ts` (devuelve la baja);
  - un `useState` contador, como en `Profiles.tsx`.
- [X] T011 [US1] Ejecutar `npm test`, `npm run typecheck` y `npm run build`, y validar en local en Windows (`npm run mock`, `npm run service:dev`, `npm run dev:windows`) [quickstart.md §3](./quickstart.md), puntos 3.1 a 3.14, 3.16, 3.17 y 3.18, con teclado y con ratón. Hasta la US4, pasar el ratón por el recuadro mueve el foco, como en el resto de botones: es lo esperado. Corregir lo que falle antes de seguir.
  - **2026-12-21**: `npm test` (44 ficheros, 636 pruebas), `typecheck` y `build` (Windows y TV) en verde. **Falta** la validación usando la app (puntos de quickstart §3): la tiene que hacer una persona delante de la pantalla.
  - **2026-12-21**: validado por el usuario en Windows 11, con teclado y ratón, con la copia de desarrollo y su cuenta real (en vez de `npm run mock` y `npm run service:dev`): 3.1 a 3.11, 3.16 y 3.17, todo bien. 3.12, 3.13 y 3.14 eran opcionales en esta tanda: no consta que se hicieran; se repiten en la TV (T012). 3.18 (inglés) va con T045.
- [ ] T012 [US1] 👤 En la TV (`npm run package:webos`, `npm run install:webos`), [quickstart.md §3](./quickstart.md) con el mando: 3.1 a 3.15, incluidos SC-001 (← y OK desde 🔍) y SC-002 (tres cambios seguidos sin pantalla de descarga).

**Punto de control**: US1 funciona y se puede entregar sola (MVP).

---

## Fase 4: Historia 2 – Confirmar antes de salir en la TV (P2)

**Objetivo**: en la TV, Atrás en la primera pantalla abre "¿Quieres salir de MyTv?" antes de cerrar la app.

**Prueba independiente**:

1. En la TV, en Inicio sin búsqueda ni entrada lateral, pulsar Atrás: sale el aviso.
2. Atrás otra vez o "Cancelar": sigo en Inicio con el foco donde estaba.
3. Repetir y elegir "Salir": la app se cierra.

- [X] T013 [US2] En `src/main.tsx` (depende de T002), cambiar el `exitHandler` para la TV ([contracts/inicio-y-salida.md §2](./contracts/inicio-y-salida.md), research D-05):
  - con `platform.id === 'webos'`, `confirm(t('exit.confirm'), t('exit.quit'), () => platform.exit())`, con `confirm` de `src/app/components/Dialog.tsx`;
  - `confirm` ya pone "Cancelar" a la izquierda y con el foco, y "Salir" a la derecha (FR-011, FR-012);
  - en Windows, de momento, nada, como hoy (FR-015). La US3 añade ahí la salida de la pantalla completa (T023).
  - Actualizar el comentario: "Atrás en la primera pantalla: en la TV pregunta antes de salir…".
  - No tocar `router.ts`, `Dialog.tsx` ni las pantallas.
- [X] T014 [US2] Ejecutar `npm run typecheck` y `npm run build`, y comprobar en Windows [quickstart.md §4](./quickstart.md), punto 4.12: Esc en Inicio no abre ningún aviso.
  - **2026-12-21**: `typecheck` y `build` (Windows y TV) en verde. El 4.12 se ha comprobado en el código, no usando la app: el aviso solo se abre con `platform.id === 'webos'`, y tanto Electron como el navegador de desarrollo dan `'windows'`. Se vuelve a ver usando la app en T025 (5.5 y 5.12, Esc en Inicio en ventana normal).
- [ ] T015 [US2] 👤 En la TV, [quickstart.md §4](./quickstart.md), puntos 4.1 a 4.11:
  - SC-003: 10 Atrás seguidos sin que se cierre;
  - SC-004: el foco donde estaba tras "Cancelar" y tras Atrás;
  - SC-007: el aviso en inglés;
  - la primera pantalla siendo "¿Quién está viendo?";
  - un aviso de conexión abierto.

**Punto de control**: US2 funciona sola.

---

## Fase 5: Historia 3 – Pantalla completa en Windows (P3)

**Objetivo**: maximizar pone la app a pantalla completa, sin barra de título ni barra de tareas. Se quita con Esc en la primera pantalla o con Windows + ↓, y se recuerda al cerrar y abrir.

**Prueba independiente**:

1. Maximizar: no se ven la barra de tareas ni la barra de título.
2. Reproducir algo: ocupa el monitor.
3. En Inicio, Esc: vuelve la ventana normal.
4. Maximizar, cerrar con Alt+F4 y abrir: se abre a pantalla completa.

### Spikes (primer paso)

- [X] T016 [US3] 👤 🚦 **PUERTA, spike S-1** ([contracts/ventana-windows.md §4](./contracts/ventana-windows.md), research D-07).
  1. En una copia de trabajo, añadir provisionalmente a `windows/main.js`: `videoWin.on('maximize', () => { videoWin.unmaximize(); videoWin.setFullScreen(true); })`, con una marca que evite volver a entrar.
  2. Con `npm run dev:windows`, en Windows 10 y en Windows 11:
     - maximizar con el botón, con doble clic en la barra de título y arrastrando la ventana arriba;
     - reproducir un vídeo;
     - quitar la pantalla completa con `setFullScreen(false)` desde la consola del proceso principal o con un atajo provisional.
  3. Apuntar en la sección "Comprobaciones pendientes en Windows" de `research.md`:
     - si se ve la barra de tareas;
     - cuánto tarda (SC-005: 1 s como mucho);
     - si se nota el parpadeo;
     - si el vídeo ocupa todo;
     - si la ventana vuelve a su tamaño y posición.
  4. Con el resultado, decidir qué alternativa de D-07 hace falta (`setAlwaysOnTop(true, 'screen-saver')` o guardar `getNormalBounds()`) y apuntarlo.
  - **2026-12-21**: hecho en Windows 11 con dos monitores (resultado en research D-07). No hace falta ninguna de las dos alternativas: sin barra de tareas, sin parpadeo, unos 50 ms, y vuelve al tamaño y la posición de antes. Tras arrastrar la ventana arriba, vuelve donde se soltó: el usuario lo acepta (2026-12-21). Windows 10 queda para el propietario, en T026.
- [X] T017 [US3] 👤 🚦 **PUERTA, spike S-2** (research D-08).
  1. Añadir un registro provisional en `windows/main.js`:
     - `uiWin.webContents.on('before-input-event', …)`, que apunta `input.key` e `input.meta`;
     - `uiWin.hookWindowMessage(0x0112, …)` y `videoWin.hookWindowMessage(0x0112, …)`, que apuntan el `wParam` (`SC_MINIMIZE` 0xF020, `SC_MAXIMIZE` 0xF030, `SC_RESTORE` 0xF120);
     - los avisos `minimize`, `maximize` y `restore` de las tres ventanas.
  2. Pulsar Windows + ↓ y Windows + ↑ en ventana normal y a pantalla completa (con el código de T016), en Windows 10 y en Windows 11.
  3. Elegir la **primera** opción de D-08 que funcione en los dos sistemas (1: la tecla llega; 2: llega un `WM_SYSCOMMAND`; 3: `uiWin` minimizable y maximizable). Apuntarla en `research.md`, en D-08 y en la tabla de comprobaciones, y quitar todo el registro provisional.
  4. **Si ninguna funciona, parar y avisar al usuario**: no se podrían cumplir FR-019a (Windows + ↓) ni el caso límite de Windows + ↑ (quickstart 5.9). Esc en la primera pantalla y las demás formas de maximizar siguen adelante.
  - **2026-12-21**: hecho en Windows 11 (resultado en research D-08). Sirve la opción 1: a `uiWin` llega el `keyUp` de la flecha con `meta`, en ventana normal y a pantalla completa (el `keyDown` de la flecha no llega). Las teclas las pulsó el usuario. El registro provisional se ha quitado. Windows 10 queda para el propietario, en T026.

### Estado guardado

- [X] T018 [P] [US3] Crear `windows/window-state.js` (CommonJS, sin `require('electron')`) con exactamente la interfaz de [contracts/ventana-windows.md §2](./contracts/ventana-windows.md) y el formato de [data-model.md §1](./data-model.md):
  - `parseState(value)`:
    - `fullscreen` es `true` solo si `value.fullscreen === true`; cualquier otro valor, `false`;
    - `display` solo se conserva si `fullscreen` es `true` y tiene `x`, `y`, `width` y `height` como números finitos (`typeof n === 'number' && isFinite(n)`). Si no, se quita.
  - `readState(file)`: `fs.readFileSync(file, 'utf8')`, `JSON.parse` y `parseState`. Si el fichero falta, no es JSON o es `null`, un array o un texto, devuelve `{ fullscreen: false }`. Nunca lanza.
  - `writeState(file, state)`: `fs.writeFileSync(file, JSON.stringify(parseState(state)))`. Si falla, se ignora (`try`/`catch`).
  - `pickDisplay(saved, displays, primary)`: el primer `display` de `displays` cuyo `bounds` contiene el centro de `saved` (`x + width / 2`, `y + height / 2`); si no hay `saved` o ninguno lo contiene, `primary`.
  - `module.exports = { readState, writeState, pickDisplay, parseState }`.
- [X] T019 [P] [US3] Crear `tests/unit/window-state.test.ts` (depende de T018) con los casos W-1 a W-9 de [contracts/ventana-windows.md §2](./contracts/ventana-windows.md):
  - el módulo se carga con `createRequire(import.meta.url)('../../windows/window-state.js')`, como `tests/unit/mpv.test.ts`;
  - los ficheros, en una carpeta temporal (`fs.mkdtempSync(path.join(os.tmpdir(), 'mytv-'))`), que se borra al terminar;
  - en `pickDisplay`, monitores inventados con la forma `{ id, bounds: { x, y, width, height } }`.
- [X] T020 [P] [US3] Añadir `windows/window-state.js` a `files` en `windows/electron-builder.yml`, junto a `windows/mpv.js`. Si falta, la app instalada no arranca.

### Proceso principal, puente y plataforma

- [X] T021 [US3] En `windows/main.js` (depende de T016, T017 y T018; T016 y T017 son puertas), la pantalla completa ([contracts/ventana-windows.md §1](./contracts/ventana-windows.md)):
  - **Fichero**: `const STATE_FILE = path.join(app.getPath('userData'), 'window-state.json')`, calculado dentro de `createWindows` porque `app` tiene que estar listo.
  - **Al crear las ventanas**:
    - `const saved = readState(STATE_FILE)`;
    - si `saved.fullscreen`, `const d = pickDisplay(saved.display, screen.getAllDisplays(), screen.getPrimaryDisplay())`, con `screen` de `electron`;
    - `videoWin` se crea con `x` y `y` para quedar centrada (1 280 × 720) en `d.bounds`, y se llama a `videoWin.setFullScreen(true)` antes de `show()`;
    - si no, como hoy.
  - **Maximizar**: `videoWin.on('maximize')`, con una marca `switching` que evita volver a entrar, hace `unmaximize()` y después `setFullScreen(true)`. Con las alternativas que haya decidido T016.
  - **Guardar**:
    - en `enter-full-screen`, `writeState(STATE_FILE, { fullscreen: true, display: screen.getDisplayMatching(videoWin.getBounds()).bounds })`;
    - en `leave-full-screen`, `writeState(STATE_FILE, { fullscreen: false })`.

    `syncBounds` ya escucha los dos avisos: no quitarlo.
  - **IPC**: `ipcMain.on('window:leaveFullScreen', () => { if (alive(videoWin) && videoWin.isFullScreen()) videoWin.setFullScreen(false); })`.
  - **Lo que no cambia**: `second-instance`, Alt+F4 (`closed` → `closeAll`) y la actualización. Actualizar el comentario de cabecera de `videoWin` ("maximizar = pantalla completa, spec 008").
  - **2026-12-21**: hecho, sin alternativas de D-07. Comprobado con el ratón en Windows 11: el botón de maximizar pone la pantalla completa y la guarda; al abrir de nuevo, arranca directamente a pantalla completa (no se ve antes la ventana normal), en el segundo monitor si se guardó allí y en el principal si el guardado ya no existe. Quitarla con Esc y con Windows + ↓ queda para T025.
- [X] T022 [US3] En `windows/main.js` (depende de T017 y T021; mismo fichero), Windows + ↓ y Windows + ↑ con la opción que eligió T017 (research D-08):
  - **Windows + ↓**, a pantalla completa y desde cualquier pantalla, hace `videoWin.setFullScreen(false)`, sin avisar a la interfaz (FR-019a).
  - **Windows + ↑** en ventana normal pone la pantalla completa (FR-017).
  - **Con la opción 3**:
    - `uiWin` pasa a `minimizable: true` y `maximizable: true`;
    - `uiWin.on('minimize')` → `uiWin.restore()` y, si `videoWin.isFullScreen()`, `setFullScreen(false)`;
    - `uiWin.on('maximize')` → `uiWin.unmaximize()` y `videoWin.setFullScreen(true)`.

    En ventana normal, Windows + ↓ no hace nada más que lo de hoy.
  - **2026-12-21**: hecho con la opción 1, en `before-input-event` de `uiWin`: `keyUp` con `meta` y `ArrowDown` quita la pantalla completa, y con `ArrowUp` la pone.
- [X] T023 [P] [US3] El puente y la plataforma ([contracts/ventana-windows.md §3](./contracts/ventana-windows.md)):
  - `windows/preload.js`: `leaveFullScreen() { ipcRenderer.send('window:leaveFullScreen'); }` dentro de `mytvNative`;
  - `src/platform/windows/http.ts`: `MytvNative` gana `leaveFullScreen(): void`;
  - `src/platform/types.ts`: `Platform` gana `leaveFullScreen?(): void`, con el comentario "Solo en Windows: quita la pantalla completa si está puesta; si no, no hace nada";
  - `src/platform/index.ts`: en `windowsPlatform()`, `leaveFullScreen: () => { if (window.mytvNative) window.mytvNative.leaveFullScreen(); }`. En la TV y en el navegador de desarrollo, sin definir.

  Revisar que `tests/unit/windows-player.test.ts`, que imita `mytvNative`, sigue compilando.
- [X] T024 [US3] En `src/main.tsx` (depende de T013 y T023; mismo `exitHandler`), la rama de Windows ([contracts/inicio-y-salida.md §3](./contracts/inicio-y-salida.md), research D-06): `else if (platform.leaveFullScreen) platform.leaveFullScreen();`.
  - En ventana normal no hace nada y no sale ningún aviso (FR-015).
  - Esc en un campo de texto nunca llega aquí (FR-020).
  - El botón "atrás" del ratón ya es Esc.

### Validación

- [X] T025 [US3] Ejecutar `npm test`, `npm run typecheck` y `npm run build`. Validar con `npm run dev:windows` [quickstart.md §5](./quickstart.md), puntos 5.1 a 5.15 y 5.19.
  - **2026-12-21**: `npm test` (46 ficheros, 656 pruebas), `typecheck` y `build` en verde. Validado en Windows 11 con `npm run dev:windows`:
    - con el ratón (Claude): 5.1, 5.2 (en el spike S-1), 5.11 (cerrando la app de golpe en vez de con Alt+F4), 5.13 y 5.15, y además 5.16 y 5.17 con el monitor guardado a mano en `window-state.json`;
    - con el teclado (el usuario): 5.5, 5.7, 5.8, 5.9, 5.10 y 5.12, todo bien.
    - **Falta**: 5.3 entero (navegar y reproducir película, episodio y canal a pantalla completa), 5.4 (Esc en una ficha, en el reproductor y con un aviso), 5.6 (botón "atrás" del ratón), 5.14 (Alt+Tab) y 5.19 (cerrar sesión y volver a entrar).
    - **Tercera tanda (usuario)**: 5.3, 5.4, 5.6, 5.14 y 5.19, todo bien, y 5.11 con Alt+F4 de verdad: se cerró a pantalla completa y, al volver a abrirla (Claude), arrancó directamente a pantalla completa. 5.6 (si el ratón tiene botón "atrás") y 5.19 (si tenía a mano los datos para entrar) eran condicionales: no consta cuáles se hicieron. La app instalada y Windows 10 siguen en T026.
- [ ] T026 [US3] 👤 Con la app instalada (`npm run package:windows`), en Windows 10 y en Windows 11, [quickstart.md §5](./quickstart.md) completo:
  - SC-005 y SC-006;
  - 5.16 y 5.17, con dos monitores;
  - 5.18, la actualización automática con `npm run update-feed`, según [docs/publicar-version.md](../../docs/publicar-version.md);
  - 5.20, la TV sin cambios.

**Punto de control**: US3 funciona sola.

---

## Fase 6: Historia 4 – Manejar MyTv en Windows como una app de ordenador (P4)

**Objetivo**: en Windows, el ratón funciona como en cualquier programa:

- pasar por encima solo resalta;
- el clic pulsa y deja el foco;
- la rueda desplaza poco a poco;
- las filas tienen flechas ‹ ›;
- la marca del foco se oculta mientras se usa el ratón.

El teclado sigue como hoy.

**Prueba independiente**:

1. En Inicio > Películas, pasar el ratón por varias carátulas: la pantalla no se mueve.
2. Girar la rueda: la página baja poco a poco.
3. Pasar por una fila y pulsar ›: la fila avanza.
4. Clic en una carátula: se abre.
5. Volver y pulsar ↓: la marca del foco aparece donde estaba.

### Lógica de navegación

- [X] T027 [P] [US4] Crear `src/app/nav/pointer.ts` con la interfaz de [contracts/raton-windows.md §1](./contracts/raton-windows.md) (research D-10, data-model §2):
  - **`createPointerState(desktop: boolean)`**, pura y exportada para las pruebas. Devuelve:
    - `move(x, y)`: pasa a modo ratón solo si `(x, y)` es distinto del último punto visto. Guarda siempre el último punto;
    - `arrow(): boolean`: pasa a modo teclado y devuelve si antes estaba en modo ratón;
    - `setPlayer(on)`;
    - `desktopMouse()`: `desktop && !enReproductor`;
    - `mouseMode()`: `desktopMouse() && modo === 'mouse'`.

    Con `desktop = false`, `desktopMouse()` y `mouseMode()` siempre son `false`. Empieza en modo teclado.
  - **Un estado del módulo**, creado con `desktop = false`, y las funciones exportadas `desktopMouse()`, `mouseMode()` y `useKeys()` (= `arrow()`) que lo usan.
  - **`installPointer(platform)`**:
    - si `platform.id !== 'windows'`, no hace nada;
    - si es Windows:
      - crea el estado con `desktop = true` y añade `is-desktop` a `document.documentElement`;
      - escucha `mousemove` en `document` (con `e.screenX`, `e.screenY`);
      - con `router.subscribe` de `./router`, llama a `setPlayer(router.current() !== null && router.current().name === 'Player')`.

      Tras cada cambio, pone o quita `is-mouse` según `mouseMode()`.
  - **Anotado al implementar (2026-12-21)**:
    - el **primer** aviso de movimiento (sin punto anterior) solo apunta dónde está el ratón, sin pasar a modo ratón. Al abrir la app bajo un ratón quieto la página también recibe uno, y si contara, la app arrancaría sin la marca del foco (el contrato dice "al abrir la app, modo teclado" y que el ratón quieto no cuenta). En la práctica el modo ratón llega con el primer píxel que se mueve;
    - `arrow()` devuelve `mouseMode()` de antes, así que en el reproductor la primera flecha se atiende como siempre (D-20).
- [X] T028 [P] [US4] Crear `tests/unit/pointer.test.ts` (depende de T027) con los casos P-1 a P-6 de [contracts/raton-windows.md §10](./contracts/raton-windows.md), usando `createPointerState`. Sin documento ni router.
- [X] T029 [P] [US4] En `src/app/nav/spatial.ts`, el foco por clic y `reveal` ([contracts/raton-windows.md §2](./contracts/raton-windows.md), research D-11 y D-12):
  - `Zone.onFocus: (row: number, col: number, byMouse?: boolean) => void`;
  - `setFocus` recibe un `byMouse` opcional y lo pasa a `onFocus`. Los demás caminos (`move`, foco automático, `requestFocus`, `pushLayer`) pasan `false` o nada;
  - `focusZone(id, row = 0, col = 0, byMouse = false)`;
  - `reveal(): boolean` (nuevo): si hay `current` en la capa de arriba, vuelve a llamar a `current.zone.onFocus(current.last.row, current.last.col, false)` sin cambiar `last` ni `sticky`, y devuelve `true`. Si no, `runSchedule()` y devuelve `!!current`;
  - `hover` no cambia.
- [X] T030 [US4] Ampliar `tests/unit/spatial.test.ts` (depende de T029) con los casos SP-1 a SP-4 de [contracts/raton-windows.md §10](./contracts/raton-windows.md):
  - las zonas de prueba apuntan `row`, `col` y `byMouse` de cada `onFocus`;
  - comprobar que las pruebas que ya había siguen igual.
- [X] T031 [US4] En `src/app/nav/useZone.ts` (depende de T027 y T029), el ratón según la plataforma ([contracts/raton-windows.md §2](./contracts/raton-windows.md)):
  - `ZoneFocus` gana `byMouse?: boolean`, con su comentario de [data-model.md §3](./data-model.md);
  - `onFocus: (row, col, byMouse) => setFocus({ row, col, byMouse: !!byMouse })`: un objeto nuevo en cada aviso;
  - `hover(row, col)`: si `desktopMouse()`, no hace nada; si no, `spatial.hover(cfg.id, row, col)` como hoy;
  - `select(row, col)`: si `desktopMouse()`, primero `spatial.focusZone(cfg.id, row, col, true)` y después `cfgRef.current.onSelect(row, col)`; si no, solo `onSelect`, como hoy;
  - en la lógica `keep`, comparar `row` y `col`, no el objeto.
  - **Anotado al implementar**: la lógica `keep` ya comparaba `row`, `col` y la clave, nunca el objeto, así que no ha hecho falta tocarla.
- [X] T032 [US4] En `src/app/nav/keys.ts` (depende de T027 y T029), según [contracts/raton-windows.md §3](./contracts/raton-windows.md):
  - **La rueda**: el manejador global de `wheel` solo se instala si `platform.id !== 'windows'`. Actualizar su comentario ("Mando de la TV: la rueda mueve el foco una fila").
  - **La primera flecha después del ratón**: al principio del manejador de `keydown`, con `key` ya calculada:
    - si es `up`, `down`, `left` o `right`, llamar a `useKeys()`;
    - si devuelve `true` y `document.activeElement` no es un campo de texto, `e.preventDefault()`, `spatial.reveal()` y `return`. El foco no se mueve (decisión confirmada, research D-12);
    - en un campo de texto, seguir con lo de hoy.
  - El resto no cambia (FR-031).
- [X] T033 [US4] En `src/main.tsx` (depende de T027; no a la vez que T013 ni T024), llamar a `installPointer(platform)` justo después de `installKeys(platform)`, antes de `render`.

### Estilos

- [X] T034 [P] [US4] En `src/styles/app.css`, un bloque `/* 008 · Manejo de ordenador (Windows) */` ([contracts/raton-windows.md §8](./contracts/raton-windows.md), research D-14, D-16 y D-17):
  - **Listas desplazables con la rueda** (`html.is-desktop`):
    - `overflow-y: auto` en `.episode-list`, `.guide-list`, `.errorlog-list`, `.side-menu` (manteniendo `overflow-x: hidden`) y `.settings` (con `height: 100%`);
    - la barra oculta: `::-webkit-scrollbar { width: 0; height: 0; }` para esos selectores y `scrollbar-width: none`.
  - **Cursores** (`html.is-desktop`):
    - `cursor: pointer` en `.card`, `.card-more` y `.row-arrow`;
    - `cursor: text` en `.field-box`;
    - lo que ya tenía `pointer` no cambia.
  - **Marca del foco oculta** (`html.is-mouse`):
    - `.is-focused { outline: none; }`;
    - `.btn.is-focused:not(.is-active) { background: var(--surface-3); }`;
    - `.profile.is-focused { background: transparent; }`.

    La pestaña activa (`.is-active`) y la entrada elegida (`.is-selected`) se siguen viendo.
  - **Resaltado del ratón** (`html.is-mouse`):
    - `:hover` en `.btn`, `.card`, `.card-more`, `.row-title`, `.profile`, `.side-entry`, `.episode`, `.field-box` y `.row-arrow`, con el contorno de `.is-focused` (`outline: 6px solid var(--focus); outline-offset: 2px`);
    - además, el fondo de `.btn.is-focused` en `.btn:hover:not(.is-active):not(.is-disabled)` y el de `.profile.is-focused` en `.profile:hover`.
  - **Flechas ‹ ›**:
    - `.row-arrow`: absoluta en `.row-track`, una a cada lado (`.row-arrow-prev` a la izquierda y `.row-arrow-next` a la derecha), de la altura de la imagen de la carátula (270 px), unos 64 px de ancho, fondo oscuro semitransparente, el carácter centrado y grande, y por encima de las carátulas (`z-index`);
    - `html:not(.is-mouse) .row-arrow { display: none; }`.
  - Sin `is-desktop` ni `is-mouse` (la TV), ninguna de estas reglas se aplica.

### Filas, rejillas y listas

- [X] T035 [P] [US4] En `src/app/components/Row.tsx` (depende de T003, T027 y T031), según [contracts/raton-windows.md §4](./contracts/raton-windows.md) y [data-model.md §4](./data-model.md):
  - **Seguir al foco**:
    - guardar en una referencia el último `zone.focus` atendido;
    - el cálculo de hoy de `offY` y `offX[f.row]` a partir del foco solo se hace si `f !== atendido` y `!f.byMouse`;
    - después, `atendido = f`;
    - el aviso `onFocusItem` sigue como hoy (por firma `fila:columna`).
  - **Rueda**: `onWheel` en `.rowlist`, solo si `desktopMouse()`:
    - si `Math.abs(e.deltaX) > Math.abs(e.deltaY)` y hay fila bajo el ratón, `offX[esa fila] = clampScroll(offX + deltaX, (colsOf(fila) − 1) × CARD_PITCH + CARD_W, VIEW_W − 2 × SIDE_PAD)`;
    - si no, `offY.current = clampScroll(offY + deltaY, filas × ROW_H, VIEW_H)`.

    Después, volver a pintar con un contador de estado. No mueve el foco. Si va a tirones con el panel táctil, juntar en un solo repintado por fotograma con `requestAnimationFrame`.
  - **Fila bajo el ratón**: un `useState` (`-1` = ninguna), con `onMouseEnter` y `onMouseLeave` en cada `.row`, solo si `desktopMouse()`.
  - **Flechas**, en la fila bajo el ratón:
    - `‹` (`.row-arrow .row-arrow-prev`) si `offX > 0`;
    - `›` (`.row-arrow .row-arrow-next`) si `offX < máximo`.

    El clic, con `e.stopPropagation()`, suma o resta `pageStep(VIEW_W − 2 × SIDE_PAD, CARD_PITCH)` (= 1 708) con `clampScroll` y vuelve a pintar. Sin `title` y sin texto traducible.
  - **Panel del canal**: en el `onHover` de cada tarjeta, además de `zone.hover(r, c)`, si `mouseMode()` y hay `p.onFocusItem`, llamarlo con `(r, c)` (FR-032, research D-18). "Ver todo" no lo llama.
  - **Lo que no cambia**: lo que se pinta (filas visibles ± 1 y tarjetas visibles ± 1) se sigue calculando a partir de `offY` y `offX`, así que no quedan huecos. En la TV, el comportamiento es el de hoy.
  - **Anotado al implementar**:
    - el repintado va ya juntado a uno por fotograma (`useFramePaint`, con `requestAnimationFrame`, exportado para `Grid`): el plan pide "como mucho, una vez por fotograma" y no se puede probar el panel táctil desde aquí;
    - el aviso `onFocusItem` del foco pasa a darse solo con un aviso de foco nuevo (sigue comparando la firma `fila:columna`). Al pasar el ratón por un canal, la firma pasa a ser la de ese canal; así, con la primera flecha (que no mueve el foco, solo lo enseña), el panel vuelve al canal con el foco (D-18). Si se siguiera mirando en cada pintado, cualquier repintado con el ratón encima devolvería el panel al foco. En la TV da lo mismo: el foco solo cambia con las teclas.
- [X] T036 [P] [US4] En `src/app/components/Grid.tsx` (depende de T003, T027 y T031), lo mismo para la rejilla:
  - **Seguir al foco**: solo cuando `zone.focus` cambia y `!byMouse`.
  - **Rueda**: `onWheel` en `.grid`, solo si `desktopMouse()`: `offY.current = clampScroll(offY + deltaY, rowCount × GRID_ROW_H + 20, VIEW_H)`, y volver a pintar.
  - **Panel del canal**: en el `onHover` de cada tarjeta, si `mouseMode()` y hay `p.onFocusItem`, llamarlo con el índice.
  - Sin flechas.
- [X] T037 [P] [US4] En `src/app/screens/SeriesDetail.tsx`, `src/app/screens/ChannelGuide.tsx` y `src/app/screens/ErrorLog.tsx` (depende de T031), cambiar el `useLayoutEffect` sin dependencias que llama a `ensureVisible` por `useLayoutEffect(() => { if (zone.focus && !zone.focus.byMouse && listRef.current) ensureVisible(...) }, [zone.focus])` (research D-13).
  - Así lo movido con la rueda no vuelve al foco al repintar.
  - El resto de cada pantalla no cambia. Pasar el ratón por la guía y por el registro deja de mover el foco solo, a través de `useZone`.
- [X] T038 [P] [US4] En `src/app/components/SideMenu.tsx` (depende de T027 y T031), según [contracts/raton-windows.md §7](./contracts/raton-windows.md) (research D-19):
  - **Entrar el ratón** (`onMouseEnter` del menú): si `desktopMouse()`, solo `setHovering(true)`, sin guardar `saved` ni poner `openedBy = 'mouse'`. Si no, como hoy.
  - **Salir el ratón** (`onMouseLeave`): `setHovering(false)`. `giveBack()` solo si `openedBy.current === 'mouse'`, como hoy, y eso con `desktopMouse()` no pasa nunca.
  - **Seguir al foco**: el `useEffect` de `ensureVisible` pasa a depender de `zone.focus` y solo actúa si `zone.focus && !zone.focus.byMouse`.
  - **Clic en una entrada**: `zone.select`, que ya pone el foco y elige. Sin cambios.
- [X] T039 [P] [US4] En `src/app/components/TextInput.tsx` (depende de T031), cambiar `onClick={activate}` de `.field-box` por `onClick={() => zone.select(0, 0)}`.
  - Con `desktopMouse()`, la zona toma el foco y `onSelect` (que es `activate`) activa el campo.
  - En la TV, `select` solo llama a `activate`, como hoy.
- [X] T040 [US4] Revisar con `grep` en `src/app/` los `onMouseEnter` y `onClick` que no pasan por `zone.hover` o `zone.select`.
  - Comprobar que siguen la regla de [contracts/raton-windows.md](./contracts/raton-windows.md): en Windows, pasar el ratón no mueve el foco fuera del reproductor.
  - Deben quedar como están: `BackButton.tsx` (`pressBack`), `.row-title` de `Row.tsx` (`onMore`) y `Player.tsx`, `Controls.tsx`, `NextEpisode.tsx` y `TracksMenu.tsx` (reproductor).
  - Anotar en esta tarea cualquier otro caso que aparezca y cómo se ha resuelto.
  - **Revisado (2026-12-21)**: fuera de `zone.hover` y `zone.select` solo quedan `Card.tsx` (recibe `onHover` y `onClick` de `RowList` y `Grid`, que sí pasan por la zona), el menú lateral entero (`SideMenu.tsx`, T038), las filas (`onMouseEnter`/`onMouseLeave` de la fila bajo el ratón y las flechas ‹ ›, T035), la rueda de `RowList` y `Grid`, y los que deben quedar como están: `BackButton.tsx`, `.row-title`, `Player.tsx`, `Controls.tsx`, `NextEpisode.tsx` y `TracksMenu.tsx`. No aparece ningún otro caso.

### Validación

- [X] T041 [US4] Ejecutar `npm test`, `npm run typecheck` y `npm run build`, y validar en local en Windows [quickstart.md §6](./quickstart.md), puntos 6.1 a 6.20:
  - SC-008, SC-009 y SC-010;
  - el panel táctil, en un portátil;
  - el reproductor sin cambios (6.18);
  - el recuadro del perfil con el ratón (3.17);
  - en Ajustes, con el aviso de caducidad, bajar con la rueda y pulsar una flecha: ningún botón queda fuera de la vista. Si alguno queda, parar y avisar al usuario, porque haría falta tocar `Settings.tsx`.

  Corregir lo que falle antes de seguir.
  - **2026-12-21**: validado por el usuario en Windows 11 con la copia de desarrollo y su cuenta real: 6.1 a 6.9 y 6.11 a 6.19, todo bien. 6.10 (panel táctil) era opcional: no consta. 6.20 (pantalla de acceso) va con la tercera tanda, al cerrar sesión.
  - **Tercera tanda**: 6.20 bien, dentro del paso de cerrar sesión, que era condicional (si tenía a mano los datos para entrar). `npm test`, `typecheck` y `build` en verde (46 ficheros, 656 pruebas).
- [ ] T042 [US4] 👤 🚦 **PUERTA**: instalar en la TV y hacer [quickstart.md §7](./quickstart.md), puntos 7.1 a 7.5, con el mando normal y con el puntero del mando de LG: flechas, puntero, rueda, menú lateral, búsqueda, Canales en directo y reproductor, todo como antes (FR-034). Si algo ha cambiado, corregirlo antes de dar la historia por buena.

**Punto de control**: las cuatro historias funcionan cada una por su lado.

---

## Fase 7: Cierre

**Objetivo**: guías de usuario al día, validar el conjunto y dejar la feature lista para publicar.

- [X] T043 [P] Actualizar las guías de usuario (research D-21; Principio II):
  - **`docs/instalacion-windows.md`, apartado "Cómo se maneja"**, y lo mismo en inglés en **`docs/en/windows-installation.md`, apartado "How to use it"**:
    - **Ratón**: pasar por encima resalta, el clic elige, la rueda desplaza y las flechas ‹ › pasan las filas. "← Atrás" sigue como hoy.
    - **Teclado**: como hoy, añadiendo que, si se ha usado el ratón, la primera flecha enseña dónde está la selección.
    - **Pantalla completa**: se pone con el botón de maximizar y se quita con Esc en Inicio o con Windows + ↓. MyTv la recuerda al cerrar.
    - **Cambiar de perfil**: con el recuadro del avatar, arriba a la izquierda en Inicio.
  - La guía de LG (`docs/instalacion-lg-webos.md`) no se toca: solo existe en español, y añadirle texto lo dejaría en un solo idioma (Principio II). Traducirla está anotado como idea en `docs/ideas/guia-lg-en-ingles.md`.
  - Mismo tono y formato que el resto de cada guía.
  - **2026-12-21**: hecho en las dos guías. La línea de **pantalla completa** describe lo que harán T021 y T022, que esperan a los spikes. Si el spike S-2 obliga a renunciar a Windows + ↓ (T017, punto 4), hay que quitarlo de las dos guías. Al final no obliga (T017, opción 1): la línea se queda tal cual.
- [X] T044 [P] Revisar con `grep` dos cosas:
  - que no queda en `src/` ningún texto nuevo escrito a mano fuera de `t(...)`, salvo los caracteres ‹ y ›;
  - que ningún elemento nuevo lleva atributo `title` (FR-024).
  - **2026-12-21**: sobre las líneas añadidas a `src/` desde el inicio de la feature: ningún `title=`, y el único texto escrito a mano en el JSX son ‹ y › (`Row.tsx`). Los textos nuevos van con `t('exit.confirm')` y `t('exit.quit')`.
- [ ] T045 [P] 👤 Con la app en inglés, en la TV y en Windows: [quickstart.md](./quickstart.md) 3.18 y 4.11 (SC-007). Ningún texto nuevo en español.
- [ ] T046 👤 [quickstart.md §8](./quickstart.md), revisión final: los criterios SC-001 a SC-010 marcados, los spikes S-1 y S-2 anotados en `research.md` y las guías revisadas.
- [X] T047 Repasar la tabla "Comprobación de la constitución" de [plan.md](./plan.md) contra lo construido y anotar en ella cualquier desviación.
  - Ejecutar por última vez `npm test`, `npm run typecheck` y `npm run build`, y apuntar el número de pruebas frente a la línea base de T001.
  - Si todo está bien, cambiar **Status** de `spec.md` a "Terminada (<fecha>)", como en las specs 006 y 007.
  - **2026-12-21**: tabla repasada, se cumple; las dos desviaciones están anotadas en `plan.md`. Faltan la última pasada de pruebas y el cambio de **Status**, que esperan a las validaciones que quedan (T011, T012, T015, T025, T026, T041, T042, T045 y T046).
  - **2026-12-21, cierre**: última pasada en verde (46 ficheros y 656 pruebas, frente a 43 y 631 en T001; `typecheck` y `build` de las tres versiones). Por decisión del usuario, las pruebas en la TV y con la app instalada (T012, T015, T026, T042, T045 y T046) se hacen con la versión publicada; si algo falla, se arregla en otra versión. **Status** de `spec.md`: Terminada.

---

## Dependencias y orden de ejecución

### Entre fases

| Fase | Tareas | Cuándo | Notas |
|---|---|---|---|
| Fase 1 | T001 | Sin dependencias | |
| Fase 2 | T002–T005 | Después de la Fase 1 | **Bloquea todas las historias** |
| Fase 3, US1 | T006–T012 | Después de la Fase 2 | MVP |
| Fase 4, US2 | T013–T015 | Después de la Fase 2 | Solo usa los textos (T002) |
| Fase 5, US3 | T016–T026 | Después de la Fase 2 | Empieza por los spikes T016 y T017 (puertas). T024 va después de T013 |
| Fase 6, US4 | T027–T042 | Después de la Fase 2 | Mejor después de US1. T033 no a la vez que T013 ni T024. Su puerta es T042 en la TV |
| Fase 7 | T043–T047 | Cuando estén las historias que se vayan a entregar | |

### Dentro de US1

```text
T006 ──► T008 ──► T009 ──► T010 ──► T011 ──► T012
T007 (a la vez que T006)
```

### Dentro de US2

```text
T013 ──► T014 ──► T015
```

### Dentro de US3

```text
T016 🚦 ──► T017 🚦 ──► T021 ──► T022
T018 ──► T019
T018 ──► T021
T020, T023: libres
T013 + T023 ──► T024
Todo ──► T025 ──► T026
```

### Dentro de US4

```text
T027 ──► T028
T029 ──► T030
T027 + T029 ──► T031 ──► T035, T036, T037, T038, T039
T027 + T029 ──► T032
T027 ──► T033
T034: libre (solo CSS)
Todo ──► T040 ──► T041 ──► T042 🚦
```

## Oportunidades de trabajo en paralelo

- **Fase 2**: T002 y T003 a la vez, y T004 en cuanto esté T003.
- **US1**: T006 (componente) y T007 (estilos) a la vez. T008, T009 y T010 son el mismo fichero: de uno en uno.
- **US3**: mientras se hacen los spikes (T016, T017), se pueden hacer T018, T019, T020 y T023, que no dependen de su resultado.
- **US4**:
  - T027, T029 y T034 a la vez, y luego T028 y T030;
  - tras T031: T035, T036, T037, T038 y T039 a la vez, porque son ficheros distintos.
- **Entre historias**:
  - US2 es muy pequeña y se puede hacer en cualquier momento, sin coincidir con T024 ni T033 en `main.tsx`;
  - US3 (proceso principal) y US4 (interfaz) casi no comparten ficheros: solo `main.tsx` (T024, T033).
- **Pruebas en la TV** (👤): una sola conexión de IPTV, así que T012, T015, T042 y T045 se hacen de una en una.

### Ejemplo: US3 mientras se hacen los spikes

```text
Tarea: "T018 Módulo windows/window-state.js"
Tarea: "T019 Pruebas W-1 a W-9 en tests/unit/window-state.test.ts"
Tarea: "T020 window-state.js en windows/electron-builder.yml"
Tarea: "T023 leaveFullScreen en preload.js, http.ts, types.ts e index.ts"
```

### Ejemplo: US4 en paralelo

```text
Tarea: "T027 Modo ratón y teclado en src/app/nav/pointer.ts"
Tarea: "T029 reveal y byMouse en src/app/nav/spatial.ts"
Tarea: "T034 Estilos de manejo de ordenador en src/styles/app.css"
# y, cuando esté T031:
Tarea: "T035 Rueda y flechas ‹ › en src/app/components/Row.tsx"
Tarea: "T036 Rueda en src/app/components/Grid.tsx"
Tarea: "T037 Seguir al foco en SeriesDetail, ChannelGuide y ErrorLog"
Tarea: "T038 Menú lateral con el ratón en src/app/components/SideMenu.tsx"
Tarea: "T039 Clic en el campo en src/app/components/TextInput.tsx"
```

## Estrategia de implementación

### Primero el MVP (solo US1)

1. Fase 1 y Fase 2.
2. Fase 3 (US1), hasta T012 en la TV.
3. **Parar y validar**: el recuadro en las dos plataformas, SC-001 y SC-002.
4. Se puede publicar una versión solo con US1.

### Entrega por partes

1. Base común → US1 (MVP, se puede publicar).
2. US2 → validar en la TV → publicar. Es la más pequeña.
3. US3 → spikes → validar en Windows 10 y 11 → publicar.
4. US4 → validar en Windows y la puerta de la TV → publicar.
5. Cierre (Fase 7) con todo junto.

Cada historia añade valor sin romper las anteriores. Si un spike de la US3 obliga a parar (T017), US4 puede seguir mientras tanto, porque no depende de ella.

## Notas

- Cada tarea con 👤 necesita la TV, un ordenador con Windows 10 u 11, dos monitores, la cuenta de IPTV real o una decisión del propietario.
- Hacer un commit por tarea o por grupo lógico, en la rama de la feature. Nada se sube a GitHub sin el visto bueno del usuario.
- Si una tarea descubre que el código no es como lo describe el plan (por ejemplo, otro componente que llama a `spatial.hover` directamente o que sigue al foco en cada pintado), seguir la intención del contrato y anotarlo en la tarea.
- El registro provisional de los spikes (T016, T017) no se queda en el código.
