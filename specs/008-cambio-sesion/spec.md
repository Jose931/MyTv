# Feature Specification: MyTv – Cambio de perfil desde Inicio, confirmación al salir, y pantalla completa y manejo de ordenador en Windows

**Feature Branch**: `feat/008-cambio-sesion`

**Created**: 2026-12-21

**Status**: Terminada (2026-12-21). Las pruebas en la TV y con la app instalada se hacen con la versión publicada (T012, T015, T026, T042, T045 y T046); si algo falla, se arregla en otra versión.

**Input**: Descripción del usuario (resumida): "Quiero poder cambiar de sesión desde cualquier punto de la app. Hoy solo se cambia desde Ajustes o saliendo y volviendo a entrar. Quiero que a la izquierda de la búsqueda salga un recuadro con el avatar de la sesión y que al pulsarlo vaya a la selección de perfil. También quiero que, antes de salir de la aplicación dándole a Atrás con el mando, salga una ventana de confirmación. Y quiero un modo de pantalla completa en la versión de Windows que ocupe toda la pantalla, sin que se vea la barra de tareas del ordenador."

**Decisiones tomadas con el usuario (2026-12-21)**:

- **Dónde está el recuadro del perfil**: solo en Inicio, en el menú superior, a la izquierda de 🔍, en todas sus pestañas (también en Ajustes). No sale en las pantallas que se abren encima de Inicio (ficha, categoría, búsqueda, guía de canales) ni en el reproductor.
- **Confirmación al salir**: solo en la TV. En Windows, Esc en la primera pantalla sigue sin cerrar la app.
- **Cómo se activa la pantalla completa**: con el botón de maximizar de la ventana de Windows. No hay tecla F11, ni opción en Ajustes, ni doble clic en el vídeo.
- **Cuánto dura la pantalla completa**: en toda la app hasta que se quite. El ordenador lo recuerda y la app se vuelve a abrir a pantalla completa.
- **Cómo se quita la pantalla completa**: con Esc en la primera pantalla, donde hoy Esc no hace nada. En el resto de pantallas Esc sigue siendo "Atrás". Alt+F4 siempre cierra la app. Windows + ↓ también la quita, desde cualquier pantalla (añadido en Clarifications).
- **Windows como app de ordenador** (añadido en Clarifications): en Windows, la app tiene que manejarse como un programa de ordenador. Hoy se siente raro porque imita la tele, pero con el ratón. Entra en esta spec.

**Lo que ya existe y se reutiliza**:

- La pantalla "¿Quién está viendo?" y el botón "Cambiar de perfil" de Ajustes (spec 004, FR-021). Desde allí se cambia de perfil sin cerrar la sesión de la cuenta MyTv ni volver a descargar el contenido, y Atrás devuelve a donde se estaba con el mismo perfil. El recuadro del perfil abre esa misma pantalla, igual que hoy lo hace Ajustes.
- El avatar de cada perfil: su imagen o, si no tiene, la inicial de su nombre (spec 004, FR-024).
- Hoy, en la TV, Atrás en la primera pantalla cierra la app al momento. En Windows, Esc en esa pantalla no hace nada.
- Hoy, en Windows, el botón de maximizar agranda la ventana, pero la barra de título y la barra de tareas se siguen viendo.
- Hoy, en Windows, el ratón imita el mando de la tele. Al pasar por encima de una carátula o un botón, el foco salta allí y la pantalla se desplaza sola para enseñarla entera. La rueda no desplaza la página: mueve el foco una fila arriba o abajo. Las filas de carátulas solo avanzan cuando el foco llega a su borde. La interfaz es una pantalla fija de 1920×1080 que se agranda o se encoge con la ventana.

**Vocabulario**:

- **Menú superior**: la fila de arriba de Inicio, con el botón 🔍 y las pestañas Todo, Películas, Series, Canales en directo y Ajustes.
- **Recuadro del perfil**: el botón nuevo con el avatar del perfil en uso, a la izquierda de 🔍 en el menú superior.
- **Primera pantalla**: la que queda cuando no hay ninguna otra abierta encima. Normalmente es Inicio. Al abrir la app también puede ser "¿Quién está viendo?" o una pantalla de acceso. Es la pantalla en la que, sin nada más que cerrar (búsqueda, entrada del menú lateral, aviso), Atrás cierra la app en la TV y Esc no hace nada en Windows.
- **Pantalla completa** (Windows): la app ocupa todo el monitor. No se ven la barra de título de la ventana ni la barra de tareas de Windows.
- **Ventana normal** (Windows): la app en una ventana con su barra de título, como hoy.
- **Foco**: el elemento marcado que se mueve con las flechas del mando o del teclado y se pulsa con OK (Intro en Windows).
- **Resaltado del ratón** (Windows): la marca de lo que está debajo del ratón. No mueve el foco.

## Clarifications

### Session 2026-12-21

- Q: Si estoy en una pestaña de Inicio (por ejemplo, Películas), pulso el recuadro del perfil y elijo un perfil, ¿en qué pestaña de Inicio tengo que aparecer? → A: Siempre en Inicio > Todo, desde el principio, como hoy desde Ajustes. También si elijo el mismo perfil.
- Q: En el aviso de salida de la TV, ¿qué botón tiene el foco al abrirse y en qué orden van "Salir" y "Cancelar"? → A: "Cancelar" a la izquierda y con el foco, "Salir" a la derecha, como los demás avisos de la app. Para salir: Atrás, → y OK.
- Q: ¿El cambio a "app de ordenador" en Windows entra en esta spec 008, o aquí solo se aplica al recuadro del perfil y el cambio general va en una spec propia? → A: Entra en la 008. Toda la versión de Windows pasa a manejarse como una app de ordenador, no como la tele manejada con el ratón.
- Q: En Windows, ¿qué tiene que cambiar para que MyTv se maneje como una app de ordenador? → A: El ratón, como en un programa. Pasar el ratón solo resalta lo que hay debajo, sin mover el foco ni desplazar la pantalla. La rueda desplaza la página de forma continua. Las filas de carátulas se desplazan con flechas ‹ › que salen al pasar el ratón (y con el desplazamiento lateral del panel táctil). El cursor es una mano sobre lo que se puede pulsar. El teclado sigue como hoy. La interfaz se sigue escalando como hoy (ver US4).
- Q: Con MyTv a pantalla completa en Windows, ¿qué tiene que pasar al pulsar la tecla Windows + ↓? → A: Quita la pantalla completa desde cualquier pantalla y vuelve la ventana normal, con el tamaño y la posición de antes.
- Q: En Windows, después de usar el ratón, ¿la primera flecha del teclado tiene que mover el foco o solo enseñarlo? → A: Solo enseñarlo donde estaba, sin moverlo. Las siguientes flechas lo mueven como hoy.
- Q: En Windows, ¿qué cursor sale encima de un campo de texto? → A: El cursor de escribir, como en cualquier programa.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Cambiar de perfil desde Inicio (Priority: P1)

Estoy en Inicio con mi perfil y veo arriba a la izquierda, junto a 🔍, un recuadro con mi avatar. Lo pulso y voy directamente a "¿Quién está viendo?" para elegir otro perfil, sin tener que entrar en Ajustes ni cerrar la app.

**Why this priority**: es lo que motiva la feature. En casa se comparte la app y hoy cambiar de perfil exige entrar en Ajustes o cerrar y volver a abrir la app.

**Independent Test**: entrar con un perfil, ver su avatar en el menú superior de Inicio, pulsarlo, elegir otro perfil y comprobar que Inicio muestra el contenido y el avatar del perfil nuevo. Volver a pulsarlo y salir con Atrás para comprobar que sigo con el mismo perfil.

**Acceptance Scenarios**:

1. **Given** que entro en Inicio con un perfil, **When** miro el menú superior, **Then** veo a la izquierda de 🔍 un recuadro con el avatar de ese perfil: su imagen o, si no tiene, la inicial de su nombre.
2. **Given** Inicio, **When** paso por las pestañas Todo, Películas, Series, Canales en directo y Ajustes, **Then** el recuadro sigue en el mismo sitio en todas ellas.
3. **Given** el foco en 🔍, **When** pulso ← en el mando o en el teclado, **Then** el foco pasa al recuadro del perfil, que se ve resaltado.
4. **Given** Windows, **When** paso el ratón por encima del recuadro, **Then** se resalta, y al hacer clic hace lo mismo que al pulsar OK.
5. **Given** el recuadro con el foco, **When** pulso OK, **Then** se abre "¿Quién está viendo?" con el foco en el perfil en uso.
6. **Given** "¿Quién está viendo?" abierta desde el recuadro, **When** elijo otro perfil, **Then** vuelvo a Inicio > Todo, desde el principio, con ese perfil, sin volver a descargar el contenido, y el recuadro muestra su avatar. Da igual desde qué pestaña pulsé el recuadro.
7. **Given** "¿Quién está viendo?" abierta desde el recuadro, **When** pulso Atrás (o "← Atrás" en Windows), **Then** vuelvo a Inicio tal como lo dejé y con el mismo perfil.
8. **Given** "¿Quién está viendo?" abierta desde el recuadro, **When** elijo el mismo perfil que estaba usando, **Then** vuelvo a Inicio > Todo, desde el principio, con ese perfil, como hoy desde Ajustes.
9. **Given** una ficha, una categoría, una búsqueda o la guía de un canal abierta encima de Inicio, o el reproductor, **When** miro la pantalla, **Then** no veo el recuadro del perfil.
10. **Given** Ajustes, **When** pulso "Cambiar de perfil", **Then** funciona igual que hoy.
11. **Given** que he cambiado la imagen o el nombre de mi perfil, en "Editar perfiles" o desde otro dispositivo, **When** vuelvo a Inicio, **Then** el recuadro muestra la imagen nueva o, si no hay imagen, la inicial nueva.
12. **Given** que abro Inicio, **When** miro dónde está el foco, **Then** está donde estaba hoy, no en el recuadro. ↑ desde el contenido sigue llevando a la pestaña activa.

---

### User Story 2 - Confirmar antes de salir en la TV (Priority: P2)

En la TV, cuando pulso Atrás en el mando y eso cerraría la app, primero me pregunta si de verdad quiero salir. Así no la cierro por pulsar Atrás una vez de más.

**Why this priority**: evita una molestia frecuente, porque salir sin querer obliga a abrir la app de nuevo. Pero no habilita nada nuevo.

**Independent Test**: en la TV, ir a Inicio sin búsqueda abierta ni entrada del menú lateral elegida y pulsar Atrás: sale el aviso. Pulsar Atrás otra vez o "Cancelar" y comprobar que sigo en Inicio con el foco donde estaba. Repetir y elegir "Salir": la app se cierra.

**Acceptance Scenarios**:

1. **Given** la TV en Inicio, sin búsqueda abierta ni entrada del menú lateral elegida, **When** pulso Atrás, **Then** veo el aviso "¿Quieres salir de MyTv?" con "Cancelar" a la izquierda y "Salir" a la derecha, y el foco está en "Cancelar".
2. **Given** el aviso de salida, **When** elijo "Salir", **Then** la app se cierra como hoy al pulsar Atrás.
3. **Given** el aviso de salida, **When** elijo "Cancelar" o pulso Atrás, **Then** el aviso se cierra y sigo en la misma pantalla, con el foco donde estaba.
4. **Given** Inicio con la búsqueda de la lupa abierta, o con una entrada del menú lateral elegida, o con el menú lateral abierto, **When** pulso Atrás, **Then** hace lo mismo que hoy (cierra la búsqueda, vuelve a la vista general o cierra el menú) sin mostrar el aviso.
5. **Given** una pantalla abierta encima de otra (ficha, categoría, Ajustes > Registro de errores, etc.), **When** pulso Atrás, **Then** vuelvo a la anterior sin aviso, como hoy.
6. **Given** que la primera pantalla es "¿Quién está viendo?" o una pantalla de acceso (por ejemplo, al abrir la app), **When** pulso Atrás y eso cerraría la app, **Then** también sale el aviso de salida.
7. **Given** otro aviso abierto en la primera pantalla (por ejemplo, uno de conexión), **When** pulso Atrás, **Then** se cierra ese aviso, como hoy, y no sale el de salida.
8. **Given** Windows, **When** pulso Esc en la primera pantalla, **Then** no sale el aviso de salida (ver la US3 para la pantalla completa).

---

### User Story 3 - Pantalla completa en Windows (Priority: P3)

En el ordenador pulso el botón de maximizar de la ventana y MyTv ocupa toda la pantalla: no se ven la barra de título ni la barra de tareas de Windows. Puedo usar toda la app así y, si cierro y vuelvo a abrir, se abre a pantalla completa. Para volver a la ventana normal pulso Esc en Inicio o Windows + ↓ en cualquier pantalla.

**Why this priority**: mejora mucho ver la tele en el ordenador, pero solo afecta a la versión de Windows y no cambia lo que se puede hacer en la app.

**Independent Test**: en Windows, pulsar el botón de maximizar y comprobar que no se ven la barra de tareas ni la barra de título. Reproducir algo y ver que la imagen ocupa toda la pantalla. Volver a Inicio, pulsar Esc y comprobar que vuelve la ventana normal. Maximizar, cerrar con Alt+F4 y abrir: se abre a pantalla completa.

**Acceptance Scenarios**:

1. **Given** la app en ventana normal, **When** pulso el botón de maximizar o hago doble clic en la barra de título, **Then** la app ocupa todo el monitor y no se ven la barra de título ni la barra de tareas.
2. **Given** pantalla completa, **When** navego por la app y reproduzco una película, un episodio o un canal, **Then** todo sigue a pantalla completa, y la interfaz y el vídeo se ven enteros y encajados, sin bordes descuadrados.
3. **Given** pantalla completa en Inicio, sin búsqueda abierta, sin entrada del menú lateral elegida y sin ningún aviso abierto, **When** pulso Esc (o el botón "atrás" del ratón), **Then** vuelve la ventana normal con el tamaño y la posición que tenía antes de maximizar.
4. **Given** pantalla completa en cualquier otra situación (una ficha, el reproductor, la búsqueda abierta, un aviso…), **When** pulso Esc, **Then** hace lo de siempre (Atrás) y la app sigue a pantalla completa.
5. **Given** pantalla completa en cualquier pantalla (Inicio, una ficha, el reproductor…), **When** pulso Windows + ↓, **Then** vuelve la ventana normal con el tamaño y la posición que tenía antes de maximizar, y sigo en la misma pantalla.
6. **Given** pantalla completa, **When** cierro la app con Alt+F4 y la vuelvo a abrir, **Then** se abre a pantalla completa.
7. **Given** la ventana normal, **When** cierro la app y la vuelvo a abrir, **Then** se abre en ventana normal, como hoy.
8. **Given** pantalla completa, **When** la app se actualiza sola y se vuelve a abrir, **Then** se abre a pantalla completa.
9. **Given** la TV, **When** uso la app, **Then** nada de esto cambia.

---

### User Story 4 - Manejar MyTv en Windows como una app de ordenador (Priority: P4)

En el ordenador uso MyTv con el ratón como cualquier programa. Al moverlo solo se resalta lo que hay debajo y la pantalla no se mueve sola. La rueda desplaza la página y las filas de carátulas se pasan con unas flechas. Con el teclado sigue funcionando como hoy.

**Why this priority**: hoy la versión de Windows se siente rara porque imita la tele, pero con el ratón. Mejora mucho el uso diario en el ordenador, pero solo afecta a Windows y no añade nada nuevo que hacer en la app.

**Independent Test**: en Windows, en Inicio > Películas, mover el ratón por encima de varias carátulas: solo se resalta la que está debajo y la pantalla no se mueve. Girar la rueda: la página baja poco a poco. Pasar el ratón por una fila y pulsar ›: la fila avanza. Hacer clic en una carátula: se abre su ficha. Volver y pulsar ↓ en el teclado: el foco se ve donde estaba. Con la siguiente ↓, se mueve como hoy.

**Acceptance Scenarios**:

1. **Given** Windows, **When** paso el ratón por encima de una carátula, un botón, una pestaña, una entrada de una lista o el recuadro del perfil, **Then** solo se resalta lo que hay debajo. El foco no se mueve y ni la pantalla ni la fila se desplazan.
2. **Given** Windows, **When** hago clic en algo que se puede pulsar, **Then** hace lo mismo que pulsar OK con el foco en ello, y el foco pasa a ese elemento.
3. **Given** Windows, **When** pongo el ratón encima de algo que se puede pulsar, **Then** el cursor es una mano. Encima de un campo de texto es el cursor de escribir. En el resto de sitios es la flecha normal.
4. **Given** una zona con más contenido del que cabe (las filas de Inicio, una rejilla de "Ver todo" o de una categoría, los resultados de búsqueda, la lista de episodios de una serie, la guía de un canal, el registro de errores, Ajustes o el menú lateral abierto), **When** giro la rueda con el ratón encima, **Then** esa zona sube o baja poco a poco, sin saltar de fila en fila y sin mover el foco.
5. **Given** una fila de carátulas con más carátulas de las que caben, **When** paso el ratón por la fila, **Then** aparecen las flechas ‹ y › en los lados donde hay más carátulas. Un clic en una flecha mueve la fila lo que se ve de una vez. Al llegar al principio o al final, la flecha de ese lado desaparece.
6. **Given** una fila de carátulas, **When** deslizo dos dedos hacia un lado en el panel táctil, **Then** la fila se desplaza hacia ese lado.
7. **Given** que estoy usando el ratón, **When** miro la pantalla, **Then** solo veo el resaltado del ratón. La marca del foco no se ve.
8. **Given** que he usado el ratón, **When** pulso una flecha del teclado, **Then** la marca del foco vuelve a verse donde estaba, sin moverse (la pantalla se desplaza hasta él si hace falta). Con las siguientes flechas, el foco se mueve como hoy. Intro, Esc, Espacio y el botón "atrás" del ratón siguen como hoy.
9. **Given** Canales en directo, **When** paso el ratón por encima de un canal, **Then** el panel del canal muestra ese canal, como hoy al ponerle el foco.
10. **Given** el menú lateral, **When** paso el ratón por encima, **Then** se abre como hoy y se cierra al sacar el ratón (spec 003).
11. **Given** el reproductor, **When** muevo el ratón o hago clic en el vídeo, **Then** pasa lo mismo que hoy. La rueda no hace nada.
12. **Given** la TV, **When** uso la app, **Then** nada de esto cambia.

---

### Edge Cases

- **Perfil sin imagen**: el recuadro muestra la inicial de su nombre, igual que en "¿Quién está viendo?".
- **Perfil eliminado desde otro dispositivo** mientras estoy en Inicio: pasa lo mismo que hoy (aviso y elección de perfil). El recuadro nunca muestra un perfil que ya no existe.
- **Elegir perfil mientras la app se sincroniza**: se espera como hoy desde Ajustes (5 segundos como mucho) y después se va a Inicio.
- **Aviso de caducidad de la IPTV** en lo alto de Inicio: el recuadro del perfil sigue visible y se puede usar.
- **Búsqueda de la lupa abierta**: el recuadro sigue visible a la izquierda del campo de búsqueda y se puede usar. Las flechas siguen el orden que se ve: → desde el recuadro lleva al campo, y ← desde Todo, también. En la TV, desde el campo y cuando no se está escribiendo, ← lleva al recuadro y → a Todo. En Windows el recuadro se pulsa con un clic. Con el teclado, en el campo, ← y → mueven el cursor dentro del texto, así que para llegar al recuadro primero se cierra la búsqueda con Esc. Al volver de "¿Quién está viendo?" con Atrás, Inicio está como lo dejé, con la lupa abierta, tenga texto o esté vacía.
- **Pulsar Atrás dos veces seguidas en la TV**: la primera pulsación abre el aviso y la segunda lo cierra. Nunca se sale sin elegir "Salir".
- **Botones del sistema del mando** (Inicio de la TV, apagar): siguen igual que hoy, sin aviso de salida.
- **Volver tras 30 minutos fuera** (spec 004): la app vuelve a "¿Quién está viendo?" como hoy. Si se pulsa Atrás allí, sale el aviso de salida.
- **Esc en un campo de texto a pantalla completa**: hace lo de hoy (sale del campo o cierra la búsqueda) y no quita la pantalla completa.
- **Otras formas de maximizar en Windows** (tecla Windows + ↑, arrastrar la ventana al borde de arriba): también ponen la pantalla completa, porque para Windows también es maximizar. Lo contrario, Windows + ↓, la quita.
- **Varios monitores**: la pantalla completa ocupa el monitor en el que está la ventana. Si al abrir la app ese monitor ya no está conectado, se usa el principal.
- **Cambiar de aplicación a pantalla completa** (Alt+Tab, tecla Windows): se puede, como con cualquier programa a pantalla completa. Al volver, MyTv sigue a pantalla completa.
- **Salir de pantalla completa tras abrir la app ya a pantalla completa**: sin un tamaño anterior conocido, la ventana normal vuelve con el tamaño con el que se abre hoy.
- **Abrir la app por segunda vez** estando ya abierta a pantalla completa: trae al frente la que ya está abierta (como hoy), que sigue a pantalla completa.
- **Rueda con el ratón fuera de cualquier zona que se pueda desplazar** (Windows): no hace nada.
- **Filas y rejillas muy largas** (miles de canales o películas), en Windows: al desplazarlas con la rueda o con las flechas ‹ ›, las carátulas se ven enteras, sin huecos vacíos.
- **Clic en una carátula que se ve a medias** (Windows): se abre directamente, sin desplazar antes la fila.
- **Ratón quieto encima de una carátula mientras uso el teclado** (Windows): manda el teclado. El resaltado del ratón desaparece al pulsar una flecha y vuelve al mover el ratón.
- **Desplazar con la rueda hasta dejar el foco fuera de la vista** (Windows): el foco no se mueve. Al pulsar una flecha, la pantalla vuelve a donde está el foco.

## Requirements *(mandatory)*

### Functional Requirements

**Recuadro del perfil (US1)**

- **FR-001**: Inicio DEBE mostrar en el menú superior, a la izquierda de 🔍 (o del campo de búsqueda, si está abierto), un recuadro con el avatar del perfil en uso. Sale en todas las pestañas (Todo, Películas, Series, Canales en directo y Ajustes), en la TV y en Windows.
- **FR-002**: El avatar del recuadro DEBE ser el mismo que el del perfil en "¿Quién está viendo?": su imagen o, si no tiene, la inicial de su nombre.
- **FR-003**: El recuadro DEBE poder usarse con el mando y el teclado (se llega con ← desde 🔍 y se pulsa con OK) y, en Windows, con el ratón (se resalta al pasar por encima y se pulsa con un clic).
- **FR-004**: Pulsar el recuadro DEBE abrir "¿Quién está viendo?" igual que "Cambiar de perfil" de Ajustes: con el foco en el perfil en uso, con las mismas opciones, sin cerrar la sesión de la cuenta MyTv, sin volver a descargar el contenido y sin cambiar de IPTV (spec 004, FR-021).
- **FR-005**: Elegir un perfil en esa pantalla, sea otro o el mismo, DEBE llevar a Inicio > Todo, desde el principio, con ese perfil, como hoy desde Ajustes. Da igual desde qué pestaña se pulsó el recuadro. El recuadro DEBE mostrar su avatar.
- **FR-006**: Pulsar Atrás en esa pantalla DEBE volver a Inicio tal como estaba y con el mismo perfil.
- **FR-007**: El recuadro NO DEBE aparecer fuera de Inicio: ni en las pantallas abiertas encima (ficha, categoría, búsqueda, guía de canales, registro de errores), ni en el reproductor, ni en "¿Quién está viendo?", ni en las pantallas de acceso.
- **FR-008**: El recuadro DEBE mostrar siempre el avatar actual del perfil en uso, también después de cambiar su imagen o su nombre en este u otro dispositivo, en cuanto Inicio se vuelve a mostrar o la app se sincroniza.
- **FR-009**: El botón "Cambiar de perfil" de Ajustes DEBE seguir existiendo y funcionando igual.
- **FR-010**: Añadir el recuadro NO DEBE cambiar dónde está el foco al abrir Inicio ni adónde va ↑ desde el contenido (a la pestaña activa).

**Confirmación al salir (US2)**

- **FR-011**: En la TV, cuando pulsar Atrás fuera a cerrar la app, DEBE mostrarse antes el aviso "¿Quieres salir de MyTv?" con los botones "Cancelar" (a la izquierda) y "Salir" (a la derecha), como los demás avisos de confirmación de la app. Esto pasa en la primera pantalla, sin pantalla debajo y sin nada más que cerrar.
- **FR-012**: El foco del aviso DEBE empezar en "Cancelar". Para salir se pulsa Atrás, → y OK.
- **FR-013**: "Salir" DEBE cerrar la app como hoy. "Cancelar" o Atrás DEBEN cerrar el aviso sin cambiar nada: la misma pantalla y el foco donde estaba.
- **FR-014**: Todo lo que hoy hace Atrás antes de salir DEBE seguir igual y sin aviso: cerrar otro aviso, cerrar la búsqueda, cerrar el menú lateral, volver a la vista general o volver a la pantalla anterior.
- **FR-015**: En Windows NO DEBE mostrarse el aviso de salida.
- **FR-016**: Los botones del sistema del mando (Inicio de la TV, apagar) NO cambian.

**Pantalla completa (US3)**

- **FR-017**: En Windows, maximizar la ventana DEBE poner la app a pantalla completa: ocupa todo el monitor, sin barra de título ni barra de tareas. Esto incluye el botón de maximizar, el doble clic en la barra de título y las demás formas de maximizar de Windows.
- **FR-018**: A pantalla completa, toda la app, incluida la reproducción, DEBE verse entera y encajada como en la ventana normal, y responder igual al teclado, al ratón y al mando.
- **FR-019**: A pantalla completa, Esc (o el botón "atrás" del ratón) DEBE quitar la pantalla completa solo cuando hoy no hace nada: en la primera pantalla, sin búsqueda abierta, sin entrada del menú lateral elegida, con el menú lateral cerrado y sin ningún aviso abierto. Al quitarla vuelve la ventana normal con el tamaño y la posición de antes de maximizar.
- **FR-019a**: A pantalla completa, la tecla Windows + ↓ DEBE quitar la pantalla completa desde cualquier pantalla, igual que Esc en la primera pantalla, sin cambiar de pantalla.
- **FR-020**: En cualquier otro caso, Esc DEBE seguir haciendo lo de siempre (Atrás o salir de un campo de texto), y la app sigue a pantalla completa.
- **FR-021**: El ordenador DEBE recordar si la app se cerró a pantalla completa. Si fue así, la abre a pantalla completa la próxima vez, también tras una actualización automática. Si se cerró en ventana normal, la abre como hoy.
- **FR-022**: Alt+F4 DEBE seguir cerrando la app, también a pantalla completa.
- **FR-023**: La pantalla completa es solo de Windows. En la TV no hay nada que maximizar, y la versión de la TV NO cambia con esta parte.

**General**

- **FR-024**: Todos los textos nuevos (el aviso de salida y sus botones) DEBEN estar en español y en inglés (Constitución, principio II). El recuadro del perfil y las flechas ‹ › de las filas no llevan texto visible.

**Windows como app de ordenador (US4)**

- **FR-025**: En Windows, pasar el ratón por encima de algo que se puede pulsar DEBE solo resaltarlo. NO DEBE mover el foco ni desplazar la pantalla ni las filas.
- **FR-026**: En Windows, hacer clic en algo que se puede pulsar DEBE hacer lo mismo que OK sobre ese elemento y dejar el foco en él.
- **FR-027**: En Windows, el cursor DEBE ser una mano encima de todo lo que se puede pulsar, el cursor de escribir encima de los campos de texto y la flecha normal en el resto de sitios.
- **FR-028**: En Windows, la rueda DEBE desplazar poco a poco la zona que está bajo el ratón: las filas de Inicio, las rejillas, los resultados de búsqueda, la lista de episodios, la guía de un canal, el registro de errores, Ajustes y el menú lateral abierto. NO DEBE mover el foco. En el reproductor y fuera de cualquier zona que se pueda desplazar, no hace nada.
- **FR-029**: En Windows, al pasar el ratón por una fila de carátulas que no cabe entera, DEBEN aparecer las flechas ‹ y ›, solo en los lados donde hay más carátulas. Un clic en una flecha mueve la fila lo que se ve de una vez. El desplazamiento lateral del panel táctil también DEBE mover la fila.
- **FR-030**: En Windows, mientras se usa el ratón, NO DEBE verse la marca del foco. La primera flecha del teclado después de usar el ratón DEBE solo volver a enseñarla donde estaba, con la pantalla desplazada hasta él si hace falta, sin mover el foco. Las siguientes flechas lo mueven como hoy. En un campo de texto, las flechas hacen lo de hoy.
- **FR-031**: El teclado de Windows (flechas, Intro, Esc, Espacio) y el botón "atrás" del ratón DEBEN seguir funcionando como hoy.
- **FR-032**: En Windows, en Canales en directo, el panel del canal DEBE mostrar el canal que está bajo el ratón, igual que hoy muestra el que tiene el foco.
- **FR-033**: NO cambian: el menú lateral, que se abre al pasar el ratón y se cierra al sacarlo (spec 003); el ratón en el reproductor (moverlo enseña los controles y el clic en el vídeo hace lo de hoy); y la interfaz, que se sigue escalando a la ventana como hoy.
- **FR-034**: El manejo de ordenador es solo de Windows. En la TV NO cambian las flechas del mando, su puntero (pasar por encima mueve el foco) ni su rueda (mueve el foco una fila).

### Key Entities *(include if feature involves data)*

- **Perfil en uso**: el que ya existe (nombre e imagen). El recuadro solo lo muestra y no cambia.
- **Preferencia de pantalla completa** (solo Windows): si la app se cerró a pantalla completa o en ventana normal. Es una por ordenador, no por perfil ni por cuenta, no se sincroniza y no se borra al cerrar sesión. Por defecto es ventana normal.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Desde cualquier pestaña de Inicio, con el foco en 🔍, llego a "¿Quién está viendo?" en 2 pulsaciones del mando (← y OK). En Windows llego con un solo clic en el recuadro.
- **SC-002**: Cambio de perfil 3 veces seguidas desde el recuadro y, cada vez, Inicio muestra el avatar y el contenido (Seguir viendo, Favoritos) del perfil elegido, sin pasar por la pantalla de descarga del contenido.
- **SC-003**: En la TV, pulso Atrás 10 veces seguidas en Inicio y la app no se cierra. Solo se cierra al elegir "Salir" en el aviso.
- **SC-004**: En la TV, al elegir "Cancelar" o pulsar Atrás en el aviso de salida, sigo en la misma pantalla y con el foco en el mismo sitio que antes del aviso.
- **SC-005**: En Windows, al pulsar maximizar, en 1 segundo como mucho no se ve ni la barra de tareas ni la barra de título, y una película en reproducción ocupa todo el monitor.
- **SC-006**: En Windows, a pantalla completa, pulso Esc en Inicio y vuelve la ventana normal. Desde una ficha a pantalla completa, Windows + ↓ también la devuelve a la ventana normal. Si cierro a pantalla completa y vuelvo a abrir, la app se abre a pantalla completa. Si cierro en ventana normal, se abre en ventana normal.
- **SC-007**: Con la app en inglés, el aviso de salida y sus botones aparecen en inglés.
- **SC-008**: En Windows, paso el ratón por encima de 10 carátulas seguidas de Inicio y la pantalla no se mueve ni una vez. Solo se resalta la carátula que está debajo del ratón.
- **SC-009**: En Windows, en Inicio > Películas, bajo con la rueda de la primera fila a la última sin que el foco se mueva. Llego al final de una fila de 50 carátulas solo con clics en ›, sin pasar el ratón por cada carátula.
- **SC-010**: En Windows, después de usar el ratón, pulso ↓ y la marca del foco aparece donde estaba, sin moverse. Pulso ↓ otra vez y el foco baja como hoy.

## Assumptions

- **Solo el avatar**: el recuadro muestra el avatar del perfil, sin su nombre, como se pidió (ver Input y FR-001).
- **Desplegables**: el único que hay, "Ordenar por" (spec 007), cabe entero, así que la rueda no tiene nada que desplazar en él.
- **Misma pantalla que desde Ajustes**: "¿Quién está viendo?" abierta desde el recuadro es la de hoy, con "Añadir perfil" y "Editar perfiles". Al elegir un perfil se va a Inicio > Todo, desde el principio, como hoy desde Ajustes.
- **Foco del aviso de salida en "Cancelar"**: así un OK pulsado sin querer no cierra la app. "Cancelar" va a la izquierda, como en los demás avisos de confirmación de la app (confirmado en Clarifications).
- **"Primera pantalla"**: la confirmación y la salida de pantalla completa con Esc se aplican siempre que hoy Atrás cerraría la app (TV) o Esc no haría nada (Windows). Normalmente es Inicio, pero también puede ser "¿Quién está viendo?" o una pantalla de acceso al abrir la app.
- **Maximizar pasa a ser pantalla completa**: en Windows deja de existir la ventana "maximizada con barra de tareas". Maximizar siempre pone la pantalla completa (decisión del usuario).
- **La preferencia de pantalla completa es del ordenador**: se mantiene al cerrar sesión o cambiar de perfil, porque no depende de la cuenta. No se sincroniza con otros dispositivos.
- **Tamaño de la ventana normal**: la app sigue abriéndose en ventana normal con el tamaño de hoy. Esta feature no añade recordar el tamaño o la posición de la ventana entre aperturas.
- **"App de ordenador" es el manejo del ratón**: en esta spec se concreta en cómo se usa el ratón (US4). La interfaz sigue siendo la pantalla de 1920×1080 que se escala a la ventana, con bandas si la ventana no tiene la forma de una tele.
- **Marca del foco oculta mientras se usa el ratón**: así no hay dos cosas marcadas a la vez, como pasa en los navegadores.
- **Fuera de alcance**: el recuadro del perfil en las pantallas abiertas encima de Inicio o en el reproductor, mostrar el nombre del perfil junto al avatar, la confirmación de salida en Windows, la tecla F11, el doble clic en el vídeo, un botón u opción de pantalla completa en Ajustes o en el reproductor, una barra que aparezca al subir el ratón, y cualquier cambio en la versión de la TV que no sea el aviso de salida. En Windows tampoco entran: adaptar la interfaz al tamaño de la ventana, barras de desplazamiento visibles, menú del botón derecho, moverse con la tecla Tab, atajos de teclado nuevos (aparte de Windows + ↓ para quitar la pantalla completa) ni cambios en el ratón dentro del reproductor.
