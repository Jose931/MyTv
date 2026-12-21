# Plan de implementación: MyTv – Cambio de perfil desde Inicio, confirmación al salir, y pantalla completa y manejo de ordenador en Windows

**Rama**: `feat/008-cambio-sesion` (carpeta de la feature: `specs/008-cambio-sesion`) | **Fecha**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

**Entrada**: especificación de la feature en `/specs/008-cambio-sesion/spec.md`

## Resumen

Cuatro mejoras sobre lo que ya hay:

1. Un recuadro con el avatar del perfil en el menú superior de Inicio, que abre "¿Quién está viendo?".
2. Un aviso antes de salir con Atrás en la TV.
3. Pantalla completa de verdad en Windows al maximizar, recordada entre aperturas.
4. En Windows, un manejo con el ratón como el de cualquier programa: resaltar sin mover el foco, rueda que desplaza y flechas ‹ › en las filas.

Enfoque técnico ([research.md](./research.md)):

- **El recuadro es la columna 0 de la zona del menú superior** (D-01). Abre la misma pantalla que Ajustes con `router.push('Profiles')`, que ya hace todo lo que pide la spec: foco en el perfil en uso, Inicio > Todo al elegir y Atrás para volver (D-02). Con la lupa abierta, unas pocas reglas de teclas siguen el orden que se ve (D-04).
- **El aviso de salida y el Esc de Windows salen del mismo sitio**: el `exitHandler` del router, que solo se llama cuando hoy Atrás cerraría la app (D-05, D-06).
  - En la TV abre `confirm()`.
  - En Windows quita la pantalla completa.
- **La pantalla completa la gestiona el proceso principal** (D-07, D-09).
  - Al maximizar, pasa a pantalla completa, y las otras dos ventanas le siguen como ya hacen.
  - Se recuerda en un fichero del ordenador, `window-state.json`.
  - Windows + ↓ depende de qué entrega Windows: se mira en un spike con la alternativa ya decidida (D-08).
- **El manejo con el ratón se resuelve en pocos sitios** (D-10 a D-20):
  - un módulo nuevo, `pointer.ts`, que decide si se usa el ratón o el teclado y pone dos clases en `<html>`;
  - `useZone`: pasar el ratón no mueve el foco, y el clic lo pone y pulsa;
  - CSS: resaltado con `:hover`, marca del foco oculta y cursores;
  - rueda: desplazamiento propio en las filas y rejillas virtualizadas, y el del navegador en las listas normales;
  - flechas ‹ › en `RowList`.
  
  La TV y el reproductor siguen como hoy.
- **Sin dependencias nuevas** y sin cambios en el servicio de cuentas ni en lo guardado en `localStorage`.

## Contexto técnico

**Lenguaje y versión**: TypeScript 5.x en la app (Preact). JavaScript (CommonJS) en el proceso principal de Electron.

**Dependencias principales**: las ya existentes (`preact`, `electron` 33, `electron-updater` y mpv incluido). Ninguna nueva.

**Almacenamiento** ([data-model.md](./data-model.md)):

- Un fichero nuevo, solo en Windows: `%APPDATA%\mytv\window-state.json`, con la preferencia de pantalla completa y el monitor (§1).
- Lo demás está en memoria: el modo ratón o teclado, el foco "por clic" y el desplazamiento de las filas (§2–§4).
- `localStorage`, la cuenta y el catálogo no cambian.

**Pruebas**:

- Vitest para la lógica pura:
  - `window-state.js` (W-);
  - `pointer.ts` (P-);
  - `spatial.ts` (SP-);
  - `scroll.ts` (S-);
  - la paridad de textos.
- Validación final usando la app con [quickstart.md](./quickstart.md): en Windows 10 y 11, y en la TV.
- Dos spikes en Windows (S-1, S-2) antes de la US3.

**Plataformas**: TV LG webOS 4.0+ (Chromium 53) y Windows 10/11 (Electron 33 con tres ventanas y mpv).

**Tipo de proyecto**: app de TV y de escritorio. El servicio de cuentas no se toca.

**Objetivos de rapidez**:

- Pantalla completa en 1 s como mucho (SC-005).
- La rueda y las flechas ‹ › mueven la vista sin tirones en un ordenador normal. Se repinta, como mucho, una vez por fotograma.
- La TV va igual de fluida que hoy: su camino no cambia.

**Restricciones**:

- **La TV no cambia**, salvo el aviso de salida (FR-023, FR-034). Todo lo nuevo de Windows depende de `is-desktop`, de `desktopMouse()` o de la plataforma.
- **El reproductor de Windows mantiene su ratón de hoy**: la spec deja fuera los cambios ahí.
- **En Windows hay tres ventanas una encima de otra** (spec 001, R-14), y el foco del teclado lo tiene la de arriba (`uiWin`).
- **Lo guardado solo se amplía** (spec 006).
- **La cuenta de IPTV admite una sola conexión**: las pruebas se hacen de dispositivo en dispositivo.

**Alcance**:

- 3 módulos nuevos: `pointer.ts`, `windows/window-state.js` y las funciones puras de `scroll.ts`;
- unos 15 ficheros con cambios;
- 2 textos nuevos en dos idiomas;
- 2 guías de usuario actualizadas (Windows, en español y en inglés).

## Comprobación de la constitución

*PUERTA: debe cumplirse antes de la Fase 0 y volver a comprobarse tras la Fase 1.*

| Principio | Cómo se cumple | Estado |
|---|---|---|
| **I. Simplicidad ante todo** | Sin dependencias.<br>**Se reutiliza**: `Buttons` para el recuadro, la pantalla `Profiles` sin cambios, `confirm()` para el aviso, el `exitHandler` para el aviso y para Esc, y `syncBounds` para la pantalla completa.<br>**El ratón** se resuelve en `useZone` y en CSS, no pantalla por pantalla.<br>**Las listas normales** usan el desplazamiento del navegador.<br>**Lo que no se hace**: animar la rueda, recordar el desplazamiento al volver, poner una espera en el panel del canal. Windows + ↓ usará una sola de tres vías, la que demuestre el spike.<br>La complejidad añadida se justifica abajo. | ✅ (con justificaciones) |
| **II. Español de España, con opción de inglés** | Los 2 textos nuevos, en los dos idiomas ([data-model.md §6](./data-model.md)), con la prueba de paridad. El recuadro y las flechas ‹ › no llevan texto ni `title`, que Windows enseñaría en un solo idioma. Las guías de usuario se actualizan en español y en inglés (D-21). | ✅ |
| **III. Cero alcance fantasma** | Solo lo que pide la spec. No hay F11, opción en Ajustes, barras de desplazamiento visibles, menú del botón derecho, Tab ni cambios en el reproductor.<br>No quedan interpretaciones: el orden ←/→ con la lupa abierta (D-04), la primera flecha que solo enseña el foco (D-12) y el cursor de escribir en los campos (D-17) ya están en la spec (caso límite de la lupa abierta, FR-030 y FR-027). D-12 y D-17 los confirmó el usuario.<br>Actualizar las guías es mantener la documentación al día, no una función. | ✅ |
| **IV. Verificable por una persona no técnica** | [quickstart.md](./quickstart.md) §3–§7 recorre los 10 criterios de éxito y las 4 historias con pasos "hago / veo", también en la TV para comprobar que no cambia. | ✅ |
| **V. Respeto por los datos del usuario** | El único dato nuevo es si la ventana estaba a pantalla completa y en qué monitor. Se queda en el ordenador, no se sincroniza y no contiene nada personal. | ✅ |
| Restricciones: dependencias con motivo | Ninguna nueva. | ✅ |

**Resultado antes de la Fase 0**: SE CUMPLE.

**Nueva comprobación tras la Fase 1**: SE CUMPLE.

- El diseño no añade datos de la cuenta ni del usuario.
- Todo lo de Windows depende de la plataforma, y la TV conserva su camino.
- Los dos puntos que no se pueden saber sin probar en Windows (barra de tareas y Windows + ↓) tienen spike y alternativa decidida.

**Confirmado con el usuario (2026-12-21)**:

- **D-12**: tras usar el ratón, la primera flecha solo enseña dónde está el foco, sin moverlo. Las siguientes lo mueven como hoy. Recogido en la spec (FR-030, US4-8 y SC-010).
- **D-17**: el cursor de escribir encima de los campos de texto. Recogido en la spec (FR-027 y US4-3).

**Pendiente de un spike**:

- **D-08**: si el spike S-2 demuestra que Windows no deja ver Windows + ↓ ni Windows + ↑ por ninguna de las tres vías, no se pueden cumplir FR-019a ni el caso límite de Windows + ↑. Se avisará al usuario antes de seguir.
  - **Resuelto (2026-12-21, Windows 11)**: sirve la primera vía. Windows 10 queda para T026.

**Repaso contra lo construido (T047, 2026-12-21)**: SE CUMPLE.

- **I**: ninguna dependencia nueva (`package.json` sin cambios). Windows + ↓ y Windows + ↑ usan una sola vía, y la pantalla completa no ha necesitado ninguna de las alternativas de D-07. La rueda no se anima y no se recuerda el desplazamiento.
- **II**: los 2 textos nuevos están en `es.json` y en `en.json`, con las mismas claves. Ni el recuadro ni las flechas ‹ › llevan texto ni `title` (T044).
- **III**: no hay F11, menú del botón derecho, Tab, opción en Ajustes ni cambios en el reproductor. Las barras de desplazamiento siguen ocultas.
- **V**: el único dato nuevo es `window-state.json`, en la carpeta de datos del ordenador.
- **Desviaciones**:
  - Tras poner la pantalla completa **arrastrando la ventana arriba**, al quitarla la ventana vuelve donde se soltó, no donde estaba antes de arrastrar (FR-019 y US3-3 piden la posición de antes). Lo acepta el usuario, porque arreglarlo exigiría vigilar los mensajes de Windows (research D-07). Con el botón y con el doble clic, vuelve a su sitio.
  - El recuadro del perfil va colocado con `position: absolute` en un hueco a la izquierda de la barra de arriba (`.topbar.has-profile`). El campo de la lupa está fuera de la zona de pestañas, y Chromium 53 no tiene `display: contents` para meter el recuadro delante (T007). El DOM, la columna 0 y la navegación no cambian. Con la lupa abierta quedan unos 40 px libres: hay que comprobar en T011 y T012 que las pestañas no pasan a dos líneas, sobre todo en la TV.
- **Pruebas**: de 43 ficheros y 631 pruebas (T001) a 46 ficheros y 656 pruebas.

## Estructura del proyecto

### Documentación (esta feature)

```text
specs/008-cambio-sesion/
├── spec.md
├── plan.md                      # Este fichero
├── research.md                  # Fase 0: decisiones D-01 … D-21 y spikes S-1, S-2
├── data-model.md                # Fase 1: window-state.json, modo de manejo, foco por clic, desplazamiento y textos
├── quickstart.md                # Fase 1: preparar y validar usando la app
├── contracts/
│   ├── inicio-y-salida.md       # Recuadro del perfil, aviso al salir en la TV, Esc en Windows y textos
│   ├── ventana-windows.md       # Proceso principal, window-state.js, puente, plataforma y spikes
│   └── raton-windows.md         # pointer.ts, spatial/useZone, rueda, flechas ‹ ›, listas, CSS y casos de prueba
├── checklists/
│   └── requirements.md
└── tasks.md                     # Fase 2 (/speckit-tasks; este comando no lo crea)
```

### Código fuente (raíz del repositorio)

Solo se listan los ficheros nuevos (➕) o modificados (✏️).

```text
windows/
├── main.js                      ✏️ maximizar = pantalla completa; Windows + ↓ y ↑ (según S-2); guardar y leer el estado; abrir a pantalla completa; IPC window:leaveFullScreen
├── window-state.js              ➕ readState, writeState, parseState y pickDisplay (sin Electron, con pruebas)
├── preload.js                   ✏️ mytvNative.leaveFullScreen()
└── electron-builder.yml         ✏️ files: windows/window-state.js

src/
├── main.tsx                     ✏️ exitHandler: aviso en la TV y quitar la pantalla completa en Windows; installPointer
├── platform/
│   ├── types.ts                 ✏️ Platform.leaveFullScreen?()
│   ├── index.ts                 ✏️ windowsPlatform().leaveFullScreen
│   └── windows/http.ts          ✏️ MytvNative.leaveFullScreen
├── app/
│   ├── nav/
│   │   ├── pointer.ts           ➕ modo ratón o teclado, clases is-desktop e is-mouse, excepción del reproductor
│   │   ├── keys.ts              ✏️ rueda solo en la TV; la primera flecha después del ratón solo enseña el foco
│   │   ├── spatial.ts           ✏️ reveal(); focusZone(…, byMouse); onFocus(row, col, byMouse)
│   │   ├── useZone.ts           ✏️ hover y clic según la plataforma; ZoneFocus.byMouse
│   │   └── scroll.ts            ✏️ clampScroll y pageStep
│   ├── components/
│   │   ├── Buttons.tsx          ✏️ ButtonSpec.avatar (recuadro del perfil)
│   │   ├── Row.tsx              ✏️ desplazamiento independiente del foco; rueda; flechas ‹ ›; panel del canal al pasar el ratón
│   │   ├── Grid.tsx             ✏️ desplazamiento independiente del foco; rueda; panel del canal al pasar el ratón
│   │   ├── SideMenu.tsx         ✏️ en Windows el ratón solo abre y cierra; sigue al foco solo si no es por clic
│   │   └── TextInput.tsx        ✏️ clic = enfocar la zona y activar el campo
│   └── screens/
│       ├── Home.tsx             ✏️ recuadro en la columna 0; tabCol + lead; reglas ←/→ con la lupa abierta; lupa vacía al volver; repintado con onSynced
│       ├── SeriesDetail.tsx     ✏️ sigue al foco solo cuando cambia y no por clic
│       ├── ChannelGuide.tsx     ✏️ ídem
│       └── ErrorLog.tsx         ✏️ ídem
├── core/i18n/ (es.json, en.json)  ✏️ exit.confirm y exit.quit
└── styles/app.css               ✏️ .btn-avatar; resaltado con :hover y marca oculta con is-mouse; cursores; listas desplazables; .row-arrow

tests/unit/                      ➕ window-state, pointer, scroll   ✏️ spatial
docs/                            ✏️ instalacion-windows.md, en/windows-installation.md   ➕ ideas/guia-lg-en-ingles.md
```

**Decisión de estructura**: se mantiene el reparto actual.

- La lógica que se puede probar sin pantalla va a `src/app/nav/` (`pointer.ts`, `scroll.ts`) y a `windows/window-state.js`, como `mpv.js`. Las pantallas y los componentes solo la usan.
- `service/`, `webos/` y `src/loader/` no cambian.
- `Profiles.tsx`, `Settings.tsx`, `Dialog.tsx`, `Player.tsx` y los componentes del reproductor tampoco cambian.

## Orden de implementación (guía para /speckit-tasks)

1. **Base común**:
   - textos `exit.confirm` y `exit.quit`;
   - `scroll.ts` (`clampScroll` y `pageStep`) con sus pruebas.
2. **US1 – Recuadro del perfil**:
   - `ButtonSpec.avatar` y `.btn-avatar`;
   - en `Home.tsx`: la columna 0, `tabCol` y `SEARCH_BUTTON`, las reglas ←/→ con la lupa abierta y `onSynced`.

   Se puede probar sola, en la TV y en Windows. En Windows, hasta la US4 el ratón se comporta como hoy.
3. **US2 – Aviso al salir**: el `exitHandler` de `main.tsx` en la TV. Solo necesita los textos.
4. **US3 – Pantalla completa**:
   1. **Puerta**: los spikes S-1 y S-2 ([contracts/ventana-windows.md §4](./contracts/ventana-windows.md)), con el resultado apuntado en research.md.
   2. `window-state.js` con sus pruebas, `main.js`, `preload.js`, la plataforma y el Esc del `exitHandler` en Windows.
   3. `electron-builder.yml`.
5. **US4 – Manejo de ordenador**:
   1. `pointer.ts` con sus pruebas, y `spatial.ts` (`reveal`, `byMouse`) con sus pruebas;
   2. `useZone` y `keys.ts`;
   3. CSS (`is-desktop` e `is-mouse`);
   4. `RowList` y `Grid`: desplazamiento, rueda, ‹ › y panel;
   5. las listas normales, `SideMenu` y `TextInput`.

   **Puerta**: [quickstart.md §7](./quickstart.md) (la TV no cambia) antes de dar la historia por buena.
6. **Cierre**:
   - las guías de usuario (D-21);
   - la validación completa con [quickstart.md](./quickstart.md);
   - la revisión contra la constitución.

**Dependencias entre historias**: ninguna, salvo la base común.

- US2 y US3 tocan las dos el `exitHandler` de `main.tsx`: conviene no hacerlas a la vez.
- US1 y US4 tocan las dos `Buttons.tsx`: el campo `avatar` en un caso y el comportamiento del ratón, a través de `useZone`, en el otro. No chocan, pero conviene hacer US1 antes.

## Riesgos conocidos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| La barra de tareas sigue viéndose, porque la ventana con el foco es `uiWin` y no `videoWin` | Se incumplen FR-017 y SC-005 | Spike S-1. Alternativa: `setAlwaysOnTop(true, 'screen-saver')` mientras dure la pantalla completa (D-07) |
| Windows no deja ver Windows + ↓ ni Windows + ↑ porque las gestiona él | Se incumple FR-019a, y Windows + ↑ no pone la pantalla completa | Spike S-2 con tres vías ordenadas de más simple a menos (D-08). Si ninguna funciona, se avisa al usuario antes de seguir. Esc en Inicio sigue funcionando |
| Parpadeo al pasar de maximizada a pantalla completa | Se ve un instante la ventana maximizada | Se acepta, dentro del segundo de SC-005. Electron no permite cancelar el maximizado |
| Cambiar `useZone`, `RowList`, `Grid` y `SideMenu`, que usa también la TV | Cambios sin querer en la TV | Todo lo nuevo depende de `desktopMouse()`, de `is-desktop` o de la plataforma. La regla de seguir al foco da lo mismo en la TV (D-13). Puerta de la US4 en la TV (quickstart §7) |
| Movimientos falsos del ratón al desplazarse algo debajo de él | El resaltado o el panel del canal saltan mientras se usa el teclado | Solo cuenta un cambio de posición en pantalla (D-10). En modo teclado, `:hover` no pinta y el panel no sigue al ratón |
| El panel del canal cambia al cruzar otras carátulas camino de sus botones | Molestia al marcar un favorito con el ratón | Ya pasa hoy. No se añade espera (D-18). Si molesta, se propone en una spec futura |
| El panel táctil manda muchos avisos de rueda | Tirones en filas con muchas carátulas | Un repintado por fotograma con `requestAnimationFrame` si hace falta (D-14) |

## Complejidad justificada

> Complejidad añadida que exige justificación (Principio I).

| Complejidad | Por qué hace falta | Alternativa más simple descartada porque |
|---|---|---|
| Módulo `pointer.ts` con dos clases en `<html>` y la excepción del reproductor | Separar el ratón del teclado (FR-025, FR-030) sin tocar la TV ni el reproductor | Preguntar la plataforma y la pantalla en cada componente repetiría la misma condición en más de 10 sitios |
| Desplazamiento propio en `RowList` y `Grid`, independiente del foco | Están virtualizadas: no tienen altura real que el navegador pueda desplazar | Rehacerlas con desplazamiento nativo cambiaría cómo se pintan en la TV, que está afinado para Chromium 53 (FR-034) |
| Regla "seguir al foco solo cuando cambia y no por clic" (`byMouse`) | Sin ella, cualquier repintado desharía lo movido con la rueda, y un clic desplazaría la fila antes de abrir | Seguir al foco en cada pintado, como hoy, es incompatible con FR-028 y con el caso del clic en una carátula a medias |
| `windows/window-state.js` aparte, con un fichero propio en la carpeta de datos | La preferencia es del ordenador y la necesita el proceso principal antes de crear la ventana | `localStorage` obligaría a abrir primero en ventana normal y a protegerla del borrado al cerrar sesión. Dentro de `main.js` no se podría probar |
| Interceptar Windows + ↓ (vía según el spike) | Windows gestiona la combinación y la aplica a `uiWin`, que no se puede minimizar | Sin esto, FR-019a no se cumple. `globalShortcut` no puede registrar combinaciones con la tecla Windows |
| Reglas ←/→ con la lupa abierta en `Home` | El campo está en medio en pantalla, pero en otra zona | Sin ellas, el foco saltaría por encima del campo |
