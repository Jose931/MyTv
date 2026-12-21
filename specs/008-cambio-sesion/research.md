# Investigación: cambio de perfil desde Inicio, aviso al salir, pantalla completa y manejo de ordenador en Windows

**Feature**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md) · **Fecha**: 2026-12-21

Decisiones técnicas de la Fase 0. Cada una indica qué se elige, por qué y qué se descartó.

Parte del estado actual del proyecto:

- **Menú superior de Inicio** ([Home.tsx](../../src/app/screens/Home.tsx)): una sola zona de navegación (`home-tabs`) con 🔍 en la columna 0 y las pestañas detrás. Con la búsqueda abierta, 🔍 desaparece y el campo es otra zona (`global-search`), que va después de las pestañas en la página y se coloca a la izquierda con CSS `order`.
- **"¿Quién está viendo?"** ([Profiles.tsx](../../src/app/screens/Profiles.tsx)) ya sabe si se ha abierto encima de otra pantalla (`router.depth() > 1`). En ese caso pone el foco en el perfil en uso, no cambia de IPTV y, al elegir, va a Inicio con `goNext(…, false)`. Ajustes la abre con `router.push('Profiles')`.
- **Atrás en la primera pantalla** ([router.ts](../../src/app/nav/router.ts), `back()`): con una sola pantalla en la pila llama al `exitHandler`. Hoy, en la TV cierra la app y en Windows no hace nada ([main.tsx](../../src/main.tsx)). Los avisos, la búsqueda, el menú lateral y la vista de una entrada lateral atrapan Atrás antes de llegar ahí.
- **Ventanas de Windows** ([windows/main.js](../../windows/main.js)): son tres, una encima de otra.
  - `videoWin`: la normal, con marco y en la barra de tareas.
  - `canvasWin`: transparente, con mpv dentro.
  - `uiWin`: la interfaz, transparente y con el foco del teclado.

  Las dos de arriba copian los límites de `videoWin` en `move`, `resize`, `maximize`, `enter-full-screen`… (`syncBounds`). El spike R-14 de la spec 001 ya comprobó que este apilado aguanta la pantalla completa.
- **Ratón en Windows**:
  - Cada componente llama a `zone.hover(fila, columna)` al entrar el ratón, y eso mueve el foco ([spatial.ts](../../src/app/nav/spatial.ts), `hover`).
  - La rueda, en todas las plataformas, mueve el foco una fila ([keys.ts](../../src/app/nav/keys.ts)).
  - Las filas (`RowList`) y las rejillas (`Grid`) están virtualizadas: calculan su desplazamiento a partir del foco en cada pintado.
  - Las listas normales (episodios, guía, registro de errores, menú lateral) usan `ensureVisible` con `overflow: hidden`.

No queda ningún punto marcado como "NEEDS CLARIFICATION". Dos comprobaciones solo se pueden hacer con Windows delante (D-07 y D-08). Van como primer paso de la US3, con la alternativa ya decidida.

---

## D-01 · El recuadro del perfil es la primera columna del menú superior

- **Decisión**: el recuadro es un botón más de la zona `home-tabs`, en la columna 0, delante de 🔍.
  - `ButtonSpec` gana un campo opcional `avatar: { name, image }`. Con él, el botón pinta el `Avatar` pequeño en lugar del texto.
  - Las columnas de 🔍 y de las pestañas suben en 1 cuando hay recuadro: `tabCol` suma `lead` (1 con recuadro, 0 sin él), y la constante `SEARCH_BUTTON` pasa a ser `{ zoneId: 'home-tabs', row: 0, col: lead }`, calculada en cada pintado.
- **Motivo**: se reutiliza todo lo que ya hace el menú superior.
  - ← desde 🔍 llega al recuadro sin código nuevo.
  - ↓ desde el recuadro salta al contenido, como desde cualquier pestaña.
  - ↑ desde el contenido sigue yendo a la pestaña activa (FR-010).
  - La zona no tiene foco automático, así que el foco al abrir Inicio no cambia.
- **Alternativas descartadas**:
  - *Zona propia antes del menú*: el salto vertical sigue el orden de la página, así que ↓ desde el recuadro iría a las pestañas, que están en la misma fila. Además, ← desde 🔍 no salta de zona, porque el menú se apila en vertical. Harían falta reglas para ←, → y ↓.
  - *Un componente nuevo de botón con avatar*: repetiría foco, ratón y estilos de `Buttons`.

## D-02 · El recuadro abre la misma pantalla que Ajustes

- **Decisión**: pulsar el recuadro hace `router.push('Profiles')`, igual que "Cambiar de perfil" de Ajustes. `Profiles.tsx` no cambia.
- **Motivo**: FR-004, FR-005 y FR-006 son justo lo que ya hace esa pantalla cuando se abre encima de otra:
  - el foco empieza en el perfil en uso;
  - al elegir un perfil, sea otro o el mismo, `goNext(…, false)` hace `resetTo('Home')` sin parámetros, es decir, Inicio > Todo desde el principio, sin cambiar de IPTV y sin volver a descargar el contenido;
  - Atrás hace `router.back()`: Inicio se vuelve a montar con sus parámetros (pestaña, entrada lateral y lupa, abierta con su texto o vacía) y con el foco en el recuadro. Para la lupa vacía basta con abrirla también cuando los parámetros traen `searchRestore` (tasks T008).

  En Windows sale "← Atrás", porque la pila tiene dos pantallas.
- **Alternativa descartada**: *un modo "desde Inicio" en Profiles*. No hay ninguna diferencia que justificarlo.

## D-03 · El avatar siempre al día

- **Decisión**:
  - Inicio lee el perfil en uso de `getMain().profiles` en cada pintado.
  - Se vuelve a pintar tras cada sincronización (`onSynced`), como ya hace `Profiles`.
  - Si el perfil ya no está en la cuenta, no se pinta el recuadro. `checkProfile`, que ya se llama tras cada sincronización, lleva a elegir perfil con su aviso.
- **Motivo**: cumple FR-008 y el caso "perfil eliminado desde otro dispositivo" sin datos nuevos. Volver de "Editar perfiles" ya monta Inicio de nuevo, con lo guardado.
- **Alternativa descartada**: *guardar el avatar en los parámetros de Inicio*. Se quedaría antiguo.

## D-04 · Orden de las flechas con la búsqueda abierta

Con la lupa abierta, la fila de arriba se ve así: **[recuadro] [campo de búsqueda] [Todo] [Películas] …**. Pero el campo es otra zona, así que dentro de `home-tabs` el recuadro (columna 0) y Todo (columna 1) quedan juntos.

- **Decisión**: con la búsqueda abierta, el manejador de teclas de Inicio sigue el orden que se ve:

  | Foco en | Tecla | Va a |
  |---|---|---|
  | Campo (sin escribir, solo en la TV) | ← | Recuadro |
  | Recuadro | → | Campo |
  | Todo | ← | Campo |
  | Campo (sin escribir, solo en la TV) | → | Todo |

  En Windows el campo siempre está escribiendo, así que ← y → mueven el cursor del texto. El manejador de teclas no las recibe (spec, caso límite de la búsqueda abierta).
- **Motivo**: sin estas reglas, → desde el recuadro y ← desde Todo se saltarían el campo, que está en medio.
- **Alternativa descartada**: *dejar el comportamiento por defecto*. Es más simple, pero el foco saltaría por encima de lo que hay en pantalla.

## D-05 · Aviso de salida en la TV: el `exitHandler`

- **Decisión**: en la TV, el `exitHandler` de [main.tsx](../../src/main.tsx) abre `confirm(t('exit.confirm'), t('exit.quit'), () => platform.exit())`.
  - `confirm` ya pone "Cancelar" a la izquierda y con el foco, y "Salir" a la derecha (FR-011, FR-012).
  - Atrás en el aviso lo cierra y devuelve el foco a donde estaba, porque el cuadro tiene su propia capa (FR-013).
- **Motivo**: el `exitHandler` solo se llama cuando hoy Atrás cerraría la app. Así quedan cubiertos todos los casos de la US2 sin tocar las pantallas:
  - Inicio y las primeras pantallas de acceso o de perfil (US2-6);
  - otro aviso abierto, porque el cuadro atrapa Atrás antes (US2-7);
  - la búsqueda, el menú lateral o una entrada lateral, porque `Home` y `SideMenu` atrapan Atrás antes (US2-4).

  Las llamadas a `router.back()` desde el código (ProfileEdit, MainForgot, PasswordChange) siempre ocurren con dos pantallas o más, así que nunca abren el aviso.
- **Otros puntos**:
  - La TV entrega la tecla Atrás a la app (`disableBackHistoryAPI: true` en [appinfo.json](../../webos/appinfo.json)).
  - "Salir" usa `webOS.platformBack()`, como hoy.
  - Los botones del sistema no llegan a la app (FR-016).
- **Alternativa descartada**: *preguntar en `Home`*. No cubriría "¿Quién está viendo?" ni las pantallas de acceso cuando son la primera.

## D-06 · Esc en la primera pantalla de Windows: quitar la pantalla completa

- **Decisión**: en Windows, el mismo `exitHandler` llama a `platform.leaveFullScreen()`.
  - Esa función envía `window:leaveFullScreen` al proceso principal, que solo actúa si la ventana está a pantalla completa. En ventana normal, Esc sigue sin hacer nada.
  - El botón "atrás" del ratón ya se convierte en Esc (`installMouseBack`).
- **Motivo**: FR-019 pide quitar la pantalla completa justo "cuando hoy Esc no hace nada", y eso es exactamente cuando se llama al `exitHandler`. Hay dos casos que ya funcionan bien sin hacer nada:
  - Esc en un campo de texto nunca llega a la acción por defecto, así que no quita la pantalla completa (caso límite);
  - Alt+F4 cierra `uiWin` y con ella la app, como hoy (FR-022).
- **Alternativa descartada**: *mirar en el proceso principal si la tecla es Esc*. El proceso principal no sabe si hay una búsqueda abierta o un aviso.

## D-07 · Maximizar es pantalla completa

- **Decisión**: en `videoWin.on('maximize')`, el proceso principal hace `unmaximize()` y después `setFullScreen(true)`.
  - Al quitar la pantalla completa, Electron devuelve la ventana a los límites que tenía antes, que son los de la ventana normal, porque ya no estaba maximizada (US3-3).
  - Una marca evita volver a entrar mientras dura el cambio.
  - Las otras dos ventanas siguen a la principal con `syncBounds`, que ya escucha `enter-full-screen` y `leave-full-screen`. La interfaz se vuelve a escalar con su `resize` (FR-018).
- **Motivo**: el aviso `maximize` llega con cualquier forma de maximizar: el botón, el doble clic en la barra de título y arrastrar la ventana arriba (FR-017). Electron no tiene un aviso "antes de maximizar" que se pueda cancelar.
- **Comprobación en Windows (spike S-1, primer paso de la US3)**:

  | Qué | Resultado esperado | Si no se cumple |
  |---|---|---|
  | Barra de tareas | No se ve. El foco lo tiene `uiWin`, que ocupa todo el monitor y no tiene marco, así que Windows la trata como una ventana a pantalla completa | Mientras esté a pantalla completa, `videoWin.setAlwaysOnTop(true, 'screen-saver')`. Las otras dos van siempre encima de ella, porque son ventanas hijas. Se quita al salir de la pantalla completa |
  | Paso de maximizada a pantalla completa | Se ve un parpadeo de menos de 1 s (SC-005) | Se acepta. No hay forma de evitar el maximizado previo |
  | Volver a la ventana normal | Mismo tamaño y posición que antes de maximizar | Guardar `getNormalBounds()` al recibir `maximize` y aplicarlos con `setBounds` en `leave-full-screen` |
  | Vídeo de mpv | Ocupa todo el monitor | Ya lo comprobó R-14 (spec 001) |

- **Resultado del spike S-1 (2026-12-21, Windows 11, dos monitores de 1 920 × 1 080 al 100 %)**:
  - **Botón de maximizar y doble clic en la barra de título**: la barra de tareas no se ve, el vídeo de prueba ocupa todo el monitor y no se nota ningún parpadeo. Desde `maximize` hasta `enter-full-screen` pasan unos 50 ms (SC-005 pide 1 s como mucho). Al quitarla, la ventana vuelve exactamente al tamaño y la posición de antes (320, 156, 1 280 × 720).
  - **Arrastrar la ventana arriba**: también pasa a pantalla completa. Al quitarla, vuelve con el mismo tamaño, pero **en el punto donde se soltó** (por ejemplo, 320, −10), no donde estaba antes de arrastrar. `getNormalBounds()` ya da ese punto al recibir `maximize`, así que la alternativa de la tabla no lo arregla: la posición de antes del arrastre solo se conoce al empezar a moverla (`SC_MOVE`).
  - **Decisión**: no hace falta ninguna de las dos alternativas (`setAlwaysOnTop` ni `getNormalBounds()`). El caso del arrastre lo **acepta el usuario (2026-12-21)**: arreglarlo obligaría a vigilar los mensajes de Windows para saber dónde estaba la ventana antes de arrastrarla, y no compensa (Principio I).
  - **Windows 10**: queda pendiente para el propietario, en T026.
- **Alternativas descartadas**:
  - *`maximizable: false`*: quitaría el botón que pide la spec.
  - *Capturar `WM_SYSCOMMAND`*: avisa, pero no cancela el maximizado, y arrastrar la ventana arriba no siempre pasa por ahí.

## D-08 · Windows + ↓ y Windows + ↑

Windows gestiona las combinaciones con la tecla Windows y las aplica a la ventana activa, que es `uiWin`. Lo más probable es que la página no reciba la tecla. Además, `uiWin` no se puede minimizar ni maximizar, así que Windows quizá la ignore. Hoy, por tanto, Windows + ↑ seguramente no hace nada.

- **Decisión**: el spike S-2 (primer paso de la US3) mira qué llega al pulsar las dos combinaciones, en ventana normal y a pantalla completa, en Windows 10 y en Windows 11. Se usa la primera opción de esta lista que funcione en los dos, y solo esa (Principio I):
  1. **La tecla llega a `uiWin`**: `before-input-event`, con `meta` y `ArrowDown` o `ArrowUp`. Se gestiona en el proceso principal: ↓ quita la pantalla completa y ↑ la pone.
  2. **Llega un `WM_SYSCOMMAND`** a `uiWin` o a `videoWin` (`hookWindowMessage(0x0112)`): `SC_MINIMIZE` o `SC_RESTORE` a pantalla completa la quitan, y `SC_MAXIMIZE` la pone.
  3. **No llega nada**: `uiWin` pasa a `minimizable: true` y `maximizable: true`. No se ve ningún botón nuevo, porque no tiene marco. Así Windows le aplica la combinación:
     - `uiWin.on('minimize')` → `uiWin.restore()`. Si estaba a pantalla completa, se quita. Si no, no se hace nada más: es lo que pasa hoy.
     - `uiWin.on('maximize')` → `uiWin.unmaximize()` y se pone la pantalla completa (FR-017).
- **En cualquier caso**:
  - Windows + ↓ no cambia de pantalla dentro de la app (FR-019a).
  - La ventana vuelve con el tamaño de antes (D-07).
- **Si ninguna opción funciona**: se avisa al usuario antes de seguir, porque no se podrían cumplir FR-019a ni el caso límite de Windows + ↑. Esc en la primera pantalla seguiría quitando la pantalla completa, y el botón de maximizar, el doble clic y arrastrar la ventana arriba seguirían poniéndola.
- **Resultado del spike S-2 (2026-12-21, Windows 11)**: sirve la **opción 1**.
  - En ventana normal y a pantalla completa, a `uiWin` llegan un `keyDown` de `Meta` y, al soltar la flecha, un **`keyUp`** de `ArrowDown` o `ArrowUp` con `meta: true`. El `keyDown` de la flecha no llega nunca, así que la interfaz no se mueve.
  - No llega ningún `WM_SYSCOMMAND` (la opción 2 no serviría) y Windows no hace nada con la ventana.
  - **Decisión**: en `before-input-event` de `uiWin`, un `keyUp` con `meta` y `ArrowDown` quita la pantalla completa, y con `ArrowUp` la pone.
  - **Windows 10**: queda pendiente para el propietario, en T026. Si allí no llega el `keyUp`, hay que volver a este punto antes de dar la feature por terminada.
- **Alternativa descartada**: *`globalShortcut.register('Super+Down')`*. Windows reserva esas combinaciones y el registro falla. Además, la captaría aunque MyTv no estuviera delante.

## D-09 · Recordar la pantalla completa: un fichero del proceso principal

- **Decisión**: un fichero pequeño, `window-state.json`, en la carpeta de datos de la app (`app.getPath('userData')`, es decir, `%APPDATA%\mytv`). Lo leen y escriben las funciones del módulo nuevo [windows/window-state.js](../../windows/window-state.js) ([data-model.md §1](./data-model.md)).
  - **Se escribe** al entrar y al salir de la pantalla completa. Si se cierra con Alt+F4, si se actualiza sola o si se cuelga, se queda lo último (FR-021).
  - **Se lee** al abrir, antes de crear las ventanas. La ventana se coloca en el monitor guardado o, si ya no está conectado, en el principal, y se pone a pantalla completa antes de enseñarla. Así no se ve primero la ventana normal.
- **Motivo**:
  - Es una preferencia del ordenador, no de la cuenta. Así queda fuera de `localStorage`, que se borra en parte al cerrar sesión.
  - El proceso principal la necesita antes de que cargue la interfaz.
  - La carpeta de datos se conserva al actualizar: es la misma regla que protege la cuenta (spec 002).
- **Alternativa descartada**: *guardarla en `localStorage` y que la interfaz la pida al arrancar*. La ventana se vería primero normal y luego a pantalla completa, y habría que excluirla del borrado al cerrar sesión.
- **Módulo aparte**: `main.js` no se puede probar, porque arranca Electron al cargarse. Pasa lo mismo que con `mpv.js`, que es un módulo aparte con sus pruebas. Hay que añadirlo a `files` en [electron-builder.yml](../../windows/electron-builder.yml).

## D-10 · Modo ratón y modo teclado (Windows)

- **Decisión**: un módulo nuevo, [src/app/nav/pointer.ts](../../src/app/nav/pointer.ts), decide en todo momento si se está usando el ratón o el teclado ([contracts/raton-windows.md §1](./contracts/raton-windows.md)).
  - **Al arrancar en Windows** pone la clase `is-desktop` en `<html>`.
  - **Clase `is-mouse`**: la pone al mover el ratón de verdad, es decir, cuando cambia la posición en la pantalla. Las páginas generan avisos de movimiento falsos al desplazarse algo debajo de un ratón quieto; esos no cuentan.
  - **Al pulsar una flecha** quita `is-mouse`.
  - **En el reproductor** nunca hay modo ratón (D-20).
- **Motivo**:
  - Con dos clases en `<html>`, el CSS decide qué marca se ve: el foco en modo teclado y el resaltado del ratón en modo ratón (FR-030 y el caso del ratón quieto).
  - Los componentes solo preguntan al módulo, y la TV no cambia porque allí el módulo no se instala (FR-034).
- **Alternativa descartada**: *preguntar la plataforma en cada componente*. Serían más de 10 sitios con la misma condición.

## D-11 · Pasar el ratón no mueve el foco; el clic lo deja en el elemento

- **Decisión**: el cambio se hace en un solo sitio, [useZone.ts](../../src/app/nav/useZone.ts), que usan todos los componentes:
  - `hover(fila, columna)` no hace nada en Windows fuera del reproductor. En la TV y en el reproductor, lo de hoy.
  - `select(fila, columna)`, que es lo que llama el clic, primero pone ahí el foco, marcado como "por clic" (`byMouse`), y después hace lo de OK (FR-026). En la TV, lo de hoy.
  - El resaltado bajo el ratón es CSS `:hover` (D-16). No toca el foco.
  - `TextInput` pasa a usar `select` en el clic. Hoy solo enfoca el `<input>`, y como la zona no tenía el foco, se lo quitaba al momento.
- **Motivo**: FR-025 y FR-026 sin tocar cada pantalla. `spatial.ts` sigue siendo el mismo para la TV: solo gana el dato `byMouse` y `reveal()` (D-12).
- **Excepciones que siguen al ratón en Windows**:
  - el menú lateral se abre al pasar el ratón (D-19);
  - el panel del canal (D-18);
  - el reproductor (D-20).

## D-12 · Volver al teclado: la primera flecha solo enseña el foco

- **Decisión**: en modo ratón, la primera flecha (fuera de un campo de texto) hace tres cosas:
  1. quita `is-mouse`;
  2. llama a `spatial.reveal()`, que vuelve a avisar del foco a su zona, y así se desplaza la pantalla hasta él;
  3. no lo mueve.

  Las flechas siguientes lo mueven como hoy. En un campo de texto, ↑ y ↓ salen del campo como hoy, porque el foco ya se ve donde se escribe.
- **Motivo**: mientras se usa el ratón, la marca del foco no se ve. Si la primera flecha también lo moviera, el foco aparecería en un sitio que no se ha visto nunca. US4-8 y SC-010 dicen "vuelve a verse donde estaba". **Confirmado con el usuario (2026-12-21).**
- **Alternativa descartada**: *que la primera flecha enseñe el foco y además lo mueva*. El foco acabaría en un sitio que el usuario no ha visto.

## D-13 · La pantalla sigue al foco solo cuando cambia, y nunca por un clic

- **Decisión**: `RowList`, `Grid` y las listas con `ensureVisible` (episodios, guía, registro de errores, menú lateral) se desplazan hasta el foco solo en dos casos:
  - cuando el foco cambia, porque `useZone` entrega un objeto nuevo en cada aviso de foco, también con `reveal()`;
  - y el cambio no viene de un clic (`!focus.byMouse`).

  Si se vuelve a pintar por otro motivo, el desplazamiento no se toca, así que lo que se haya movido con la rueda se queda.
- **Motivo**: hoy se recalcula en cada pintado. Con la rueda, cualquier pintado devolvería la pantalla al foco. El clic en una carátula que se ve a medias la abre sin desplazar antes la fila (caso límite).
- **Al volver con Atrás**, la pantalla se monta de nuevo y el foco vuelve con su aviso normal. Ese aviso no viene de un clic, así que la carátula de la que se salió vuelve a verse, como hoy.
- **En la TV** el foco solo cambia con las teclas, así que "al cambiar el foco" y "en cada pintado" dan lo mismo.

## D-14 · La rueda

- **Decisión**:
  - **En la TV**, la rueda sigue como hoy: mueve el foco, también con el puntero del mando de LG.
  - **En Windows** desaparece el manejador global de `keys.ts`. Cada zona desplazable gestiona la rueda a su manera:

    | Zona | Cómo |
    |---|---|
    | Filas (`RowList`) y rejillas (`Grid`), que están virtualizadas | Su propio desplazamiento en píxeles. `deltaY` mueve la vista entera. En las filas, `deltaX` (panel táctil) mueve la fila que está bajo el ratón. Se limita al principio y al final. Solo se pintan las filas y carátulas visibles ± 1, calculadas a partir del desplazamiento, como hoy |
    | Listas normales (episodios, guía, registro de errores, menú lateral, Ajustes) | Desplazamiento del navegador: `overflow-y: auto` con la barra oculta, solo con `is-desktop`. `ensureVisible` sigue funcionando igual |
    | Reproductor y zonas que caben enteras | Nada (US4-11) |

- **Motivo**:
  - Las listas normales ganan el desplazamiento suave del navegador sin código nuevo.
  - Las virtualizadas no tienen altura real, así que necesitan su propio desplazamiento.
  - Rehacerlas con desplazamiento nativo cambiaría también cómo se pintan en la TV (FR-034), que ya está afinado para Chromium 53.
- **Paso de la rueda**: el que da el sistema, unos 100 px por muesca, que es un cuarto de fila. Así baja poco a poco y no salta de fila en fila (FR-028). No se añade animación (Principio I).
- **Si el panel táctil va a tirones** (muchos avisos por segundo), se juntan los de un mismo fotograma con `requestAnimationFrame`.
- **Alternativas descartadas**:
  - *Mantener la rueda moviendo el foco*: lo contrario de lo que pide FR-028.
  - *Barras de desplazamiento visibles*: fuera de alcance.

## D-15 · Flechas ‹ › en las filas

- **Decisión**: en Windows y en modo ratón, `RowList` sabe sobre qué fila está el ratón, con `mouseenter` y `mouseleave` en cada fila.
  - En esa fila pinta ‹ si su desplazamiento es mayor que 0, y › si aún no ha llegado al final (FR-029).
  - **Un clic en una flecha** mueve la fila 7 carátulas, las que caben enteras: 7 × 244 = 1 708 px de los 1 712 útiles. La fila se limita a su principio y su final, y la flecha de ese lado desaparece. Una fila de 50 carátulas se recorre en 7 clics (SC-009).
  - **Las flechas son caracteres** (‹ ›), no texto traducible (FR-024). No llevan `title`, porque Windows enseñaría un texto en un solo idioma.
- **Motivo**: es la forma habitual en los programas con carruseles, y no depende de que haya rueda horizontal.
- **Alternativa descartada**: *que la fila avance sola al acercarse al borde*. Movería la pantalla sin pedirlo (FR-025).

## D-16 · El resaltado del ratón se ve igual que la marca del foco

- **Decisión**:
  - Con `is-mouse`, lo que está bajo el ratón (`:hover`) se pinta con el mismo estilo que hoy tiene `.is-focused` en cada elemento: botones, carátulas, "Ver todo", el título de las filas, perfiles, entradas del menú lateral, episodios, campos y el recuadro del perfil. Y `.is-focused` deja de verse.
  - Sin `is-mouse`, `:hover` no pinta nada.
- **Motivo**:
  - El usuario ya conoce esa marca, y nunca hay dos cosas marcadas a la vez (spec, Assumptions).
  - Al pulsar una flecha desaparece el resaltado y vuelve el foco, sin código: es solo CSS.
- **Alternativa descartada**: *un estilo nuevo para el ratón*. Habría que diseñarlo y mantenerlo para cada elemento.

## D-17 · El cursor

- **Decisión**: con `is-desktop`, `cursor: pointer` (la mano) en todo lo que se puede pulsar:
  - lo que ya lo tiene: `.btn`, `.profile`, `.side-entry`, `.row-title`, `.episode`, `.track` y la barra de progreso;
  - lo que se añade: `.card`, `.card-more` y las flechas ‹ ›.

  Los campos de texto enseñan el cursor de escribir, como en cualquier programa. El resto, la flecha normal (FR-027). **Confirmado con el usuario (2026-12-21).**
- **Motivo**: es solo CSS y solo para Windows. En la TV el puntero lo dibuja el sistema.

## D-18 · Canales en directo: el panel sigue al ratón

- **Decisión**:
  - `RowList` y `Grid` llaman a `onFocusItem` también al entrar el ratón en una carátula, solo en modo ratón (FR-032).
  - Al moverse el foco con el teclado, el panel vuelve a seguir al foco, como hoy.
  - Al sacar el ratón de las carátulas, el panel se queda con el último canal.
- **Riesgo conocido**: para llegar a "Añadir a Favoritos", el ratón puede pasar por encima de otras carátulas, y el panel cambiaría a ellas. Ya pasa hoy, porque pasar el ratón mueve el foco. No se añade una espera (Principio I). Si molesta, se propone en una spec futura.

## D-19 · Menú lateral con el ratón en Windows

- **Decisión**:
  - El menú se sigue abriendo al entrar el ratón y cerrando al salir, con el estado `hovering` que ya existe (FR-033, spec 003).
  - En Windows, al entrar el ratón no se guarda el foco ni se toma, y al salir no se devuelve.
  - Un clic en una entrada la elige como hoy: el foco pasa a su rejilla.
  - Con las teclas, todo sigue igual.
- **Motivo**: si el ratón ya no mueve el foco, no hay nada que guardar ni devolver.

## D-20 · El reproductor no cambia

- **Decisión**: con el reproductor delante, `pointer.ts` se comporta como la TV:
  - pasar el ratón mueve el foco por los controles, como hoy;
  - la marca del foco se ve;
  - no hay modo ratón.

  La rueda no hace nada, porque en Windows ya no hay manejador global (US4-11). Mover el ratón sigue enseñando los controles, y el clic en el vídeo hace lo de hoy (FR-033).
- **Motivo**: la spec deja fuera "cambios en el ratón dentro del reproductor". El reproductor tiene su propia lógica para enseñar y ocultar los controles.
- **Cómo se sabe**: `router.current().name === 'Player'`. Los avisos que salgan encima del reproductor también siguen como hoy.

## D-21 · Guía de uso para el usuario

- **Decisión**: se actualiza el apartado "Cómo se maneja" de [docs/instalacion-windows.md](../../docs/instalacion-windows.md) y de [docs/en/windows-installation.md](../../docs/en/windows-installation.md):
  - el ratón: resaltar, clic, rueda y flechas ‹ ›;
  - la pantalla completa: maximizar, y quitarla con Esc en Inicio o con Windows + ↓;
  - el recuadro del perfil.

  La guía de LG ([docs/instalacion-lg-webos.md](../../docs/instalacion-lg-webos.md)) no se toca: solo está en español, y añadirle texto incumpliría el Principio II. Traducirla queda como idea para una spec futura ([docs/ideas/guia-lg-en-ingles.md](../../docs/ideas/guia-lg-en-ingles.md)).
- **Motivo**: la guía actual diría lo contrario de lo que hace la app ("pasa por encima de lo que quieras"). La documentación del usuario va en los dos idiomas (Principio II). No es funcionalidad nueva.

---

## Comprobaciones pendientes en Windows (primer paso de la US3)

| Spike | Qué se comprueba | Decide | Resultado (2026-12-21, Windows 11) |
|---|---|---|---|
| S-1 | Maximizar con el botón, con doble clic y arrastrando arriba: la barra de tareas no se ve, el vídeo ocupa el monitor, se tarda menos de 1 s y se vuelve al tamaño de antes | D-07: si hace falta, `setAlwaysOnTop` o `setBounds` al salir | Todo bien y sin parpadeo, en unos 50 ms. No hace falta ninguna alternativa. Tras arrastrar arriba, vuelve donde se soltó (aceptado por el usuario) |
| S-2 | Qué llega con Windows + ↓ y Windows + ↑, en ventana normal y a pantalla completa, en Windows 10 y 11 | D-08: qué opción se usa (1, 2 o 3) | Opción 1, con el `keyUp` de la flecha y `meta` |

El resultado se apunta en este fichero antes de seguir con la US3. Windows 10 queda pendiente para el propietario, en T026.
