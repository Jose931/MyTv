# Feature Specification: MyTv – Logo en la TV, sello en Inicio y acabado más profesional

**Feature Branch**: `feat/009-cambios-visuales`

**Created**: 2026-12-22

**Status**: Terminada (2026-12-22). Publicada la 1.5.0: Windows se actualizó sola y en la TV se instala a mano. Quedan sin hacer la prueba a pantalla completa en un monitor grande (T045), las capturas y la medida de la 1.4.0 (T003, T004) y la comparación final (T046); si algo falla, se arregla en otra versión.

**Input**: Descripción del usuario (resumida): "Primero, cambiar el logo que sale en la TV por el de MyTv que sale en el resto de la aplicación. Ahora mismo, el logo para seleccionar la aplicación es un logo raro. También quiero que salga en la página principal de la aplicación: es el sello de la aplicación y se tiene que ver, aunque sea en pequeño, en una esquina. Y quiero darle un toque más profesional a toda la aplicación en cuanto a maquetación, para la TV y para el PC. Hay que tomar como ejemplo orientativo las mejores plataformas de streaming y aplicarlo sin cambiar la estructura ni los colores, fijándose sobre todo en detalles como los sombreados."

**Decisiones tomadas con el usuario (2026-12-22)**:

- **Pantallas de acceso y carga**: la palabra «MyTv» que hoy hace de título se sustituye por el logotipo completo: el icono del televisor y, al lado, «MyTv».
- **Dónde va el sello en Inicio**: arriba a la derecha, al final del menú superior, en pequeño (icono del televisor + «MyTv»). Para que quepa con la búsqueda abierta, el campo de búsqueda se estrecha un poco. No cambia nada más.
- **Qué entra en el acabado profesional**: las cuatro cosas propuestas: sombras y profundidad, foco más pulido, movimiento suave, y tipografía y degradados.
- **Plataforma de referencia**: ninguna en concreto ("decide tú"). Se toma lo mejor de cada una, siempre dentro de los colores y la estructura actuales.

**Lo que ya existe y se reutiliza**:

- El logo de MyTv, aportado por el usuario y guardado en `assets/logo/`: un televisor azul claro con un botón de reproducir amarillo sobre un cuadrado azul oscuro redondeado. Hay también dos logotipos horizontales (icono + «MyTv»), uno para fondo claro y otro para fondo oscuro. Windows ya usa el icono en el escritorio, el menú Inicio, el instalador y la ventana (spec 002, FR-029).
- Hoy, en la TV, el icono de MyTv en la barra de inicio y en la lista de aplicaciones es un triángulo blanco sobre fondo azul, un marcador provisional de la primera versión.
- Hoy, las pantallas de acceso y la de descarga del contenido muestran la palabra «MyTv» escrita en azul como título. Inicio no muestra la marca en ningún sitio.
- Hoy, el aspecto es plano: casi nada tiene sombra (solo el menú lateral abierto) y el foco es un marco amarillo grueso de esquinas cuadradas.
- La marca del foco siempre visible y de alto contraste (spec 001, FR-029). En Windows, el resaltado de lo que está bajo el ratón y la marca del foco oculta mientras se usa el ratón (spec 008, FR-030).
- La actualización automática de la TV (spec 006): la parte instalada a mano en la TV (el cargador) no puede actualizarse a sí misma. Las versiones nuevas llegan solas, pero lo que va en la instalación a mano solo cambia al volver a instalar a mano. El icono de la TV va en la instalación a mano: si una versión lo cambia, queda marcada sola como «para instalar a mano» y la TV avisa en lugar de descargarla (spec 006, FR-024).

**Vocabulario**:

- **Icono de MyTv**: el cuadrado azul oscuro redondeado con el televisor azul claro y el botón de reproducir amarillo.
- **Logotipo**: el dibujo del televisor y, a su derecha, la palabra «MyTv», con «My» en blanco y «Tv» en amarillo. Es la versión para fondo oscuro que aportó el usuario (`assets/logo/mytv-logo-dark.png`). En ella, el televisor va sobre un cuadrado azul claro con la pantalla azul oscura, al revés que el icono de MyTv.
- **Sello**: el logotipo en pequeño, arriba a la derecha en Inicio.
- **Menú superior**: la fila de arriba de Inicio, con el recuadro del perfil, 🔍 (o el campo de búsqueda, si está abierto) y las pestañas Todo, Películas, Series, Canales en directo y Ajustes.
- **Pantallas de acceso y carga**: las que hoy muestran «MyTv» como título: entrar en la cuenta MyTv, crear cuenta, he olvidado la contraseña, cambiar la contraseña, confirmar la contraseña antes de cambiar de IPTV, «Conecta tu IPTV» y la descarga del contenido.
- **Foco**: el elemento marcado que se mueve con las flechas del mando o del teclado y se pulsa con OK (Intro en Windows).
- **Resaltado del ratón** (Windows): la marca de lo que está debajo del ratón.
- **Aviso**: la ventana que se abre encima de la pantalla con un mensaje y sus botones (por ejemplo, «¿Cerrar sesión?»). El aviso de caducidad de la IPTV, el aviso de reconexión del reproductor y los avisos de debajo de los campos se nombran siempre completos.
- **Versión anterior**: MyTv 1.4.0, la publicada antes de esta feature. Sirve de referencia para comparar.

## Clarifications

### Session 2026-12-22

- Q: Cambiar el icono de la TV obliga a instalar a mano según la spec 006, pero FR-003 decía que esta versión debía llegar sola. ¿Cómo se resuelve? → A: Una sola versión, marcada automáticamente como «para instalar a mano». La TV sigue en la versión anterior y avisa una vez. Al instalarla a mano llegan juntos el icono y todo el acabado.
- Q: Cuando algo tiene el foco, ¿qué debe crecer y elevarse? → A: Solo las carátulas y los perfiles. Botones, pestañas, entradas del menú lateral, capítulos, pistas, campos de texto y el recuadro del perfil no crecen: solo llevan el marco amarillo redondeado. En Windows, al pasar el ratón, se ve igual.
- Q: Si un efecto hace que la TV vaya peor y hay que suavizarlo o quitarlo allí, ¿en Windows se mantiene o se quita también? → A: En Windows se mantiene. Solo la TV puede llevar un efecto suavizado o quitado, y se deja anotado cuál.
- Q: La nota sobre el icono en la guía de instalación de la TV (FR-004) quedaría solo en español, porque esa guía no existe en inglés, y el principio II no lo permite. ¿Qué se hace? → A: No se añade a la guía. Se apunta en la idea de la guía en inglés (`docs/ideas/guia-lg-en-ingles.md`), para escribirla en los dos idiomas a la vez.
- Q: Si el degradado del fondo se ve en franjas en la TV, ¿se puede quitar solo allí? → A: Sí, igual que los efectos que empeoran la fluidez: en la TV el fondo vuelve a ser plano, en Windows se mantiene, y se deja anotado.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - El icono de MyTv en la TV (Priority: P1)

En la TV LG, al buscar MyTv en la barra de inicio o en la lista de aplicaciones, veo el icono de MyTv, el mismo que en el escritorio de Windows, y no un triángulo blanco sobre fondo azul.

**Why this priority**: es lo primero que pidió el usuario. Es lo que se ve cada vez que se abre la app en la TV, y hoy parece una app a medio hacer.

**Independent Test**: instalar a mano la versión nueva en la TV, abrir la barra de inicio y la lista de aplicaciones, y comparar el icono con el del escritorio de Windows.

**Acceptance Scenarios**:

1. **Given** MyTv instalado a mano en la TV con esta versión, **When** abro la barra de inicio de la TV, **Then** el icono de MyTv es el icono de MyTv, el mismo que en Windows, y debajo pone «MyTv».
2. **Given** lo mismo, **When** abro la lista de todas las aplicaciones de la TV, **Then** también sale el icono de MyTv, nítido, sin bordes borrosos ni pixelados.
3. **Given** una TV con la versión anterior y esta versión publicada, **When** abro MyTv, **Then** se abre la versión anterior y un aviso me dice que esta hay que instalarla desde el ordenador (spec 006). Al instalarla a mano llegan juntos el icono y todos los demás cambios de esta feature.

---

### User Story 2 - El sello de MyTv en Inicio (Priority: P2)

Estoy en Inicio y veo arriba a la derecha el logotipo de MyTv en pequeño. Es la marca de la app, como en las plataformas de streaming. No estorba y no hace nada al pulsarlo.

**Why this priority**: el usuario quiere que la marca de la app se vea siempre en la pantalla principal.

**Independent Test**: entrar en Inicio, pasar por las cinco pestañas, abrir la búsqueda y escribir. El sello está siempre en la esquina, entero, sin tapar nada, y el foco nunca se para en él.

**Acceptance Scenarios**:

1. **Given** Inicio, **When** miro la esquina de arriba a la derecha, **Then** veo el sello al final del menú superior, a la altura de las pestañas.
2. **Given** Inicio, **When** paso por Todo, Películas, Series, Canales en directo y Ajustes, **Then** el sello está en el mismo sitio y con el mismo tamaño en todas.
3. **Given** el foco en la última pestaña (Ajustes), **When** pulso →, **Then** el foco no pasa al sello: se queda en Ajustes, como hoy.
4. **Given** Windows, **When** paso el ratón por encima del sello o hago clic en él, **Then** no se resalta y no pasa nada.
5. **Given** Inicio, **When** abro la búsqueda y escribo un texto largo, **Then** el campo de búsqueda es un poco más estrecho que hoy, el menú superior sigue en una sola línea y el sello sigue entero en su sitio.
6. **Given** el aviso de que la suscripción a la IPTV va a caducar arriba del todo, **When** miro Inicio, **Then** el sello sigue en el menú superior, debajo del aviso, sin taparlo.
7. **Given** una ficha, una categoría o «Ver todo», «Buscar en…», la guía de un canal, «¿Quién está viendo?» o el reproductor, **When** miro la pantalla, **Then** no veo el sello.
8. **Given** la app en inglés, **When** miro Inicio, **Then** el sello es el mismo.

---

### User Story 3 - El logotipo en las pantallas de acceso y carga (Priority: P3)

Al abrir la app sin haber entrado, al conectar la IPTV o mientras se descarga el contenido, veo el logotipo de MyTv arriba, en lugar de la palabra «MyTv» en azul.

**Why this priority**: así la marca es la misma en toda la app, desde la primera pantalla.

**Independent Test**: recorrer las siete pantallas de acceso y carga y comprobar que en todas sale el logotipo y que todo lo demás sigue cabiendo.

**Acceptance Scenarios**:

1. **Given** cualquiera de las pantallas de acceso y carga, **When** la abro, **Then** arriba veo el logotipo (icono + «MyTv», con «Tv» en amarillo) en el sitio donde hoy está la palabra «MyTv».
2. **Given** la pantalla de entrar en la cuenta MyTv con avisos debajo de los campos (por ejemplo, contraseña incorrecta), **When** la miro, **Then** se ven enteros el logotipo, los campos, los avisos y todos los botones, sin desplazar nada, como hoy.
3. **Given** las pantallas de acceso y carga, **When** miro el logotipo, **Then** está integrado con el fondo de la app, sin un recuadro de otro color detrás.
4. **Given** la app en inglés, **When** abro esas pantallas, **Then** el logotipo es el mismo.

---

### User Story 4 - Sombras y profundidad (Priority: P4)

Las carátulas, los paneles, el menú lateral y los avisos dejan de verse planos: tienen sombras suaves que los separan del fondo, como en las plataformas de streaming. Todo sigue en su sitio y con sus colores.

**Why this priority**: es el detalle que más destacó el usuario ("fijándose en detalles de sombreados").

**Independent Test**: comparar capturas de la versión anterior y de la nueva de las mismas pantallas. Las diferencias son las sombras; los elementos, los sitios y los colores son los mismos.

**Acceptance Scenarios**:

1. **Given** una fila o una rejilla de carátulas (películas, series o canales), **When** la miro, **Then** cada carátula tiene una sombra suave que la separa del fondo.
2. **Given** la ficha de una película o una serie, **When** la miro, **Then** la portada tiene sombra, y la lista de capítulos también se separa del fondo.
3. **Given** el panel de un canal, la guía de un canal o el registro de errores, **When** los miro, **Then** sus recuadros y listas tienen una sombra suave. En Ajustes, que no tiene recuadros, la llevan sus botones.
4. **Given** el menú lateral abierto o un aviso (por ejemplo, «¿Cerrar sesión?»), **When** lo miro, **Then** tiene una sombra más marcada que deja claro que va por encima del resto.
5. **Given** el reproductor, **When** abro el menú de audio y subtítulos, o sale «Ver siguiente capítulo», «Saltar introducción» o el aviso de reconexión, **Then** esos recuadros tienen sombra y se leen bien sobre el vídeo.
6. **Given** los botones de cualquier pantalla, **When** los miro, **Then** tienen una ligera profundidad, y la pestaña activa se sigue distinguiendo como hoy.
7. **Given** «¿Quién está viendo?», **When** la miro, **Then** los avatares de los perfiles tienen sombra.

---

### User Story 5 - Un foco más pulido, con movimiento suave (Priority: P5)

Al moverme con el mando, lo que tiene el foco se nota como en las plataformas de streaming: la carátula crece un poco y se eleva, el marco amarillo sigue sus esquinas redondeadas, y el paso de una a otra es suave pero rápido. En Windows, pasar el ratón por encima se ve igual.

**Why this priority**: es lo que más se nota al usar la app. Va después de las sombras porque se apoya en ellas.

**Independent Test**: recorrer una fila de carátulas, el menú lateral, los botones y una lista de capítulos con el mando, y después lo mismo en Windows con el ratón.

**Acceptance Scenarios**:

1. **Given** una fila de carátulas, **When** muevo el foco por ella, **Then** la carátula con el foco crece un poco, se eleva con una sombra más marcada y lleva el marco amarillo siguiendo sus esquinas redondeadas. La que pierde el foco vuelve a su tamaño.
2. **Given** el foco en la primera o la última carátula visible de una fila, o en la fila de arriba o de abajo de una rejilla, **When** crece, **Then** se ve entera, sin cortarse por ningún borde, y no tapa el título de su fila.
3. **Given** una carátula con barra de progreso (Seguir viendo) o con valoración, **When** tiene el foco, **Then** la barra, el título, la valoración y los datos se siguen leyendo enteros.
4. **Given** un botón, una pestaña, una entrada del menú lateral, un capítulo, una pista de audio o un perfil, **When** tiene el foco, **Then** el marco amarillo sigue su forma redondeada, sin esquinas cuadradas que sobresalgan.
5. **Given** cualquier pantalla salvo el reproductor, **When** muevo el foco, abro o cierro el menú lateral, o se abre o se cierra un aviso, **Then** el cambio se hace con una transición corta y suave, nunca de golpe ni lenta. En el reproductor, también con un aviso encima, todo cambia como en la versión anterior (FR-026).
6. **Given** la TV, **When** mantengo pulsada → en una fila larga, **Then** el foco avanza igual de rápido que en la versión anterior, sin tirones ni retrasos.
7. **Given** que pulso las flechas lo más rápido que puedo, **When** una transición no ha terminado, **Then** la app atiende la pulsación al momento. Nunca tengo que esperar a que acabe una animación.
8. **Given** Windows con el ratón, **When** paso por encima de una carátula, un botón o una entrada del menú lateral, **Then** se resalta igual que con el foco en la TV: la carátula crece, se eleva y lleva el marco amarillo redondeado, y el botón y la entrada del menú lateral llevan el marco amarillo redondeado sin crecer. La marca del foco sigue oculta mientras uso el ratón, como hoy.

---

### User Story 6 - Tipografía y degradados (Priority: P6)

Los títulos se distinguen mejor de los textos normales, los fondos tienen un degradado sutil en vez de un color plano, y los textos que van sobre imágenes o vídeo se leen siempre. El tipo de letra, los textos y los colores son los mismos.

**Why this priority**: es el remate del acabado. Mejora la lectura y el aspecto, pero la app ya se puede usar sin ello.

**Independent Test**: comparar capturas de la versión anterior y de la nueva de Inicio, una ficha, Ajustes y el reproductor, y reproducir un vídeo con imágenes claras con los controles a la vista.

**Acceptance Scenarios**:

1. **Given** cualquier pantalla, **When** la miro, **Then** los títulos (de pantalla, de fila, de ficha, de sección de Ajustes) se distinguen claramente de los textos normales por su grosor y su espaciado, y los datos secundarios (año, duración, categoría) se distinguen de los nombres.
2. **Given** cualquier pantalla comparada con la versión anterior, **When** miro los textos, **Then** ninguno es más pequeño que antes y ninguno se corta donde antes se veía entero.
3. **Given** cualquier pantalla, **When** miro el fondo, **Then** tiene un degradado sutil entre los tonos oscuros de la app, no un color plano, y los textos se leen igual de bien.
4. **Given** el reproductor con los controles a la vista sobre una imagen muy clara, **When** los miro, **Then** el título, el tiempo, los botones y la información de directo se leen bien gracias a un degradado o una sombra.
5. **Given** una carátula sin imagen, **When** la miro, **Then** se ve como un hueco cuidado con un degradado de los tonos de la app, a juego con el resto.

---

### Edge Cases

- **Ventana de Windows muy grande** (por ejemplo, a pantalla completa en un monitor 4K): la interfaz se agranda con la ventana. El sello, el logotipo, el icono y las sombras se siguen viendo nítidos, sin bordes borrosos ni dientes de sierra.
- **TV más lenta**: si algún efecto hace que moverse por las filas vaya peor que en la versión anterior, en la TV se suaviza o se quita ese efecto; en Windows se mantiene. La fluidez va antes que el efecto (FR-032).
- **Carátulas de canales**: los logos de los canales van dentro de la carátula. La sombra es la de la carátula, no la del dibujo del logo.
- **Imágenes que fallan o tardan en cargar**: la carátula sin imagen tiene la misma sombra y el mismo comportamiento con el foco que una con imagen.
- **Búsqueda abierta con un texto largo**: el texto se desplaza dentro del campo, como hoy. El campo no crece ni empuja el sello.
- **Pestaña Ajustes**, que no tiene menú lateral: el sello sale igual que en las demás pestañas.
- **Avisos encima de Inicio**: el fondo oscurecido del aviso tapa el sello igual que tapa el resto de Inicio.
- **Reproductor de Windows**: en el reproductor la interfaz es transparente para ver el vídeo. Las sombras y degradados nuevos no deben ensuciar el vídeo ni dejar zonas oscuras cuando los controles están ocultos.
- **Pantalla de actualización y pantalla del cargador de la TV**: no tienen hoy el título «MyTv», así que no se les añade el logotipo (ver Assumptions).
- **Perfil sin imagen** (avatar con la inicial): tiene la misma sombra y el mismo comportamiento con el foco que uno con imagen.
- **Carátula pegada al borde, con el ratón** (Windows): con el ratón la vista no se mueve (spec 008, FR-028). Una carátula cortada por el borde de una fila o de la rejilla, o pegada a él, crece igual al pasar el ratón y puede quedar cortada. FR-022 vale para el foco de las flechas, que siempre se ve entero.

## Requirements *(mandatory)*

### Functional Requirements

**Icono de MyTv en la TV**

- **FR-001**: En la TV, el icono de MyTv en la barra de inicio y en la lista de aplicaciones DEBE ser el icono de MyTv, el mismo que usa Windows. El nombre que sale debajo sigue siendo «MyTv».
- **FR-002**: El icono DEBE verse nítido en todos los tamaños en que lo muestre la TV.
- **FR-003**: Esta versión DEBE quedar marcada como «para instalar a mano» en la TV, porque cambia el icono, que va en la instalación a mano (spec 006, FR-024). Una TV con la versión anterior no la descarga: sigue con la que tiene y avisa una vez. Al instalarla a mano llegan juntos el icono y todos los demás cambios, y las versiones siguientes vuelven a llegar solas. En Windows llega sola, como cualquier otra versión.
- **FR-004**: *Retirado (2026-12-22).* La guía de instalación en la TV solo existe en español: añadirle una frase la dejaría en un solo idioma (principio II), y traducirla está fuera de alcance (principio III). La nota sobre el icono (solo cambia al instalar a mano) se apunta en la idea `docs/ideas/guia-lg-en-ingles.md`, para escribirla en los dos idiomas a la vez.

**Sello en Inicio**

- **FR-005**: Inicio DEBE mostrar el sello arriba a la derecha, al final del menú superior y a la altura de las pestañas, en todas las pestañas (Todo, Películas, Series, Canales en directo y Ajustes), en la TV y en Windows.
- **FR-006**: El sello DEBE ser solo una marca: el foco no se para en él, pulsarlo o hacer clic no hace nada, y en Windows no se resalta al pasar el ratón.
- **FR-007**: El sello NO DEBE tapar ni mover el recuadro del perfil, 🔍, las pestañas ni el aviso de caducidad. Con la búsqueda abierta, el campo de búsqueda se estrecha lo justo para que el menú superior y el sello quepan en una línea, en español y en inglés. Es el único cambio de tamaño del menú superior.
- **FR-008**: El sello NO DEBE salir en las pantallas que se abren encima de Inicio (ficha, categoría o «Ver todo», «Buscar en…», guía de un canal), en «¿Quién está viendo?» ni en el reproductor.

**Logotipo en las pantallas de acceso y carga**

- **FR-009**: Las pantallas de acceso y carga DEBEN mostrar el logotipo en lugar de la palabra «MyTv», en el mismo sitio.
- **FR-010**: El logotipo DEBE verse integrado con el fondo de la app, sin un recuadro de otro color detrás.
- **FR-011**: Con el logotipo, todo lo que hoy cabe en esas pantallas DEBE seguir cabiendo entero, sin desplazar nada, también con los avisos de los campos a la vista.

**Reglas del acabado (toda la app, TV y Windows)**

- **FR-012**: La estructura NO DEBE cambiar: las mismas pantallas, con los mismos elementos en el mismo sitio y orden, el mismo número de carátulas por fila y en la rejilla, las carátulas del mismo tamaño cuando no tienen el foco, y los mismos textos. Las únicas excepciones son el campo de búsqueda más estrecho (FR-007), el logotipo en vez de la palabra «MyTv» (FR-009) y lo justo para que quepa lo que crece con el foco (FR-022). En la rejilla, al bajar con el foco, la fila enfocada se para un poco antes del borde de abajo. El nombre y los datos de las carátulas tienen una altura fija, sin cambiar su tamaño de letra.
- **FR-013**: Los colores NO DEBEN cambiar: los fondos, los botones, el azul de la app, el amarillo del foco y los textos se quedan como están. Las sombras solo oscurecen y los degradados van entre tonos que la app ya usa. Los únicos colores nuevos son los del propio logo.
- **FR-014**: El acabado DEBE aplicarse igual en la TV y en Windows. Solo hay dos excepciones, y en las dos Windows lo mantiene: un efecto que haya que suavizar o quitar en la TV por fluidez (FR-032), y el degradado del fondo, que pasa a plano en la TV si allí se ve en franjas (FR-029). En los dos casos se deja anotado cuál y por qué.

**Sombras y profundidad**

- **FR-015**: Las carátulas (de películas, series y canales, incluida la de «Ver todo»), la portada de las fichas y los avatares de los perfiles DEBEN tener una sombra suave que los separe del fondo.
- **FR-016**: Los recuadros y las listas DEBEN tener una sombra suave: panel de canal, capítulos, guía de un canal, registro de errores, menú de audio y subtítulos, «Ver siguiente capítulo», «Saltar introducción» y el aviso de reconexión. Ajustes no tiene recuadros: allí la profundidad es la de los botones (FR-018).
- **FR-017**: El menú lateral abierto y los avisos DEBEN tener una sombra más marcada que la del resto, para que se vea que van por encima.
- **FR-018**: Los botones DEBEN tener una ligera profundidad, y la pestaña activa se DEBE seguir distinguiendo como hoy.

**Foco y movimiento**

- **FR-019**: El foco DEBE seguir marcado en amarillo, con el mismo contraste que hoy y siempre visible (spec 001, FR-029).
- **FR-020**: La marca del foco DEBE seguir la forma redondeada de cada elemento: carátulas, botones, pestañas, entradas del menú lateral, capítulos, pistas, perfiles, campos de texto y el recuadro del perfil.
- **FR-021**: La carátula con el foco DEBE crecer un poco y elevarse con una sombra más marcada, y volver a su tamaño al perder el foco. Lo mismo vale para el perfil con el foco en «¿Quién está viendo?». Solo crecen las carátulas y los perfiles: lo demás (botones, pestañas, entradas del menú lateral, capítulos, pistas, campos de texto y el recuadro del perfil) mantiene su tamaño y solo lleva la marca de FR-020.
- **FR-022**: La carátula o el perfil que crece DEBE verse entero, sin cortarse por ningún borde, y NO DEBE tapar el título de su fila. Su título, sus datos, su valoración y su barra de progreso se siguen leyendo enteros.
- **FR-023**: En Windows, lo que está bajo el ratón DEBE verse igual que lo que tiene el foco en la TV (FR-020 y FR-021). Mientras se usa el ratón, la marca del foco sigue oculta (spec 008, FR-030).
- **FR-024**: El cambio de foco, abrir y cerrar el menú lateral, y abrir y cerrar los avisos DEBEN hacerse con una transición corta y suave, de un cuarto de segundo como mucho. En el reproductor no, tampoco con un aviso encima: allí no se añade movimiento (FR-026).
- **FR-025**: Las transiciones NO DEBEN retrasar ninguna respuesta: una pulsación durante una transición se atiende al momento, y con una flecha pulsada el foco avanza igual de rápido que en la versión anterior.
- **FR-026**: NO DEBE añadirse movimiento en ningún otro sitio: ni al cambiar de pantalla ni en el reproductor, tampoco en un aviso que se abra encima de él.

**Tipografía y degradados**

- **FR-027**: Los títulos (de pantalla, de fila, de ficha y de sección de Ajustes) DEBEN distinguirse claramente de los textos normales por su grosor y su espaciado. Los datos secundarios (año, duración, categoría) DEBEN distinguirse de los nombres. El tipo de letra es el mismo de hoy.
- **FR-028**: Ningún texto DEBE ser más pequeño que en la versión anterior ni cortarse donde antes se veía entero.
- **FR-029**: El fondo de las pantallas DEBE tener un degradado sutil entre los tonos oscuros de la app, sin perder legibilidad. Si en la TV el degradado se ve en franjas, allí el fondo vuelve a ser plano (FR-014).
- **FR-030**: Los textos que van sobre imagen o vídeo (controles del reproductor, título de lo que se ve, información de directo y los recuadros sobre el vídeo: «Ver siguiente capítulo», «Saltar introducción» y el aviso de reconexión) DEBEN leerse bien sobre cualquier imagen, también sobre una muy clara, con un degradado o una sombra.
- **FR-031**: Las carátulas sin imagen DEBEN mostrar un degradado de los tonos de la app, a juego con el resto.

**Fluidez**

- **FR-032**: En la TV, moverse por las filas, las rejillas, el menú lateral y las listas DEBE ir igual de fluido que en la versión anterior. Si un efecto lo empeora, se suaviza o se quita solo en la TV, se mantiene en Windows y se deja anotado qué efecto ha sido y por qué.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Después de instalar MyTv a mano en la TV, veo en la barra de inicio y en la lista de aplicaciones el icono de MyTv, igual que el del escritorio de Windows y nítido.
- **SC-002**: Con la versión anterior en la TV y esta publicada, abro MyTv: se abre la versión anterior y un aviso me dice que esta hay que instalarla desde el ordenador. La instalo a mano siguiendo la guía, conservo mis datos y veo a la vez el icono nuevo, el sello en Inicio y el acabado nuevo.
- **SC-003**: En Inicio paso por las cinco pestañas, abro la búsqueda y escribo «Una película con un título muy largo». En todo momento veo el sello entero arriba a la derecha, el menú superior en una sola línea y nada tapado. Con el mando, en 10 intentos, no consigo poner el foco en el sello.
- **SC-004**: Abro las siete pantallas de acceso y carga y en todas veo el logotipo en lugar de la palabra «MyTv». En la de entrar en la cuenta, con el aviso de contraseña incorrecta a la vista, veo todos los botones sin desplazar nada.
- **SC-005**: Comparo capturas de la versión anterior y de la nueva de 10 pantallas: Inicio > Todo, Inicio > Películas con el menú lateral abierto, «Ver todo», ficha de película, ficha de serie, guía de un canal, Ajustes, «¿Quién está viendo?», un aviso de confirmación y el reproductor con los controles. En las 10 los elementos están en el mismo sitio y en el mismo orden, y los colores de la app son los mismos. Solo cambian de tono, con un degradado sutil, el fondo de las pantallas, «Ver todo» y los huecos sin imagen (FR-029, FR-031).
- **SC-006**: En esas mismas capturas, las carátulas, los paneles, el menú lateral abierto y los avisos se ven separados del fondo por una sombra en las 10 pantallas donde aparecen.
- **SC-007**: Recorro con el foco una fila entera y una rejilla de arriba abajo. Todas las carátulas enfocadas crecen, se elevan y llevan el marco amarillo redondeado. Ninguna se corta por un borde, ni la primera, ni la última, ni las de la primera y la última fila de la rejilla.
- **SC-008**: En la TV, mantengo pulsada → durante 5 segundos en una fila de 50 carátulas, con la versión anterior y con la nueva. Con la nueva, el foco llega al menos igual de lejos y avanza sin tirones.
- **SC-009**: Pulso las flechas lo más rápido que puedo durante 10 segundos en Inicio. La app responde a cada pulsación y en ningún momento tengo que esperar a que acabe una animación.
- **SC-010**: En Windows, paso el ratón por encima de 10 carátulas, 5 botones y 5 entradas del menú lateral. Cada uno se resalta igual que cuando tiene el foco en la TV.
- **SC-011**: En Windows, a pantalla completa en el monitor más grande disponible, el sello, el logotipo y las sombras se ven nítidos.
- **SC-012**: Reproduzco un vídeo con una escena muy clara y saco los controles. El título, el tiempo y los botones se leen bien.
- **SC-013**: Con la app en inglés repito SC-003 y SC-004 y el resultado es el mismo.
- **SC-014**: El usuario compara las capturas de SC-005 y considera que la versión nueva se ve más cuidada y profesional en las 10 pantallas, sin echar en falta nada de la anterior.

## Assumptions

- **Logotipo para fondo oscuro**: como el fondo de la app es oscuro, se usa el logotipo con «My» en blanco y «Tv» en amarillo, sin el recuadro azul oscuro que lleva la imagen original (FR-010).
- **Tamaño del sello**: pequeño, de la altura de una pestaña del menú superior más o menos, para que se vea sin quitar protagonismo al contenido.
- **El sello no es un botón**: no lleva a Inicio > Todo ni a ningún otro sitio, porque no se ha pedido (principio III).
- **Cuánto crece lo enfocado**: un poco, lo justo para que se note sin descolocar la fila ni tapar la carátula de al lado hasta no poder reconocerla. La medida exacta se decide en el plan.
- **Mismo tipo de letra**: no se añaden tipos de letra nuevos (principio I). La jerarquía se consigue con grosor, tamaño y espaciado.
- **Sin textos nuevos**: la feature no añade textos visibles en la app; el logotipo y el sello son iguales en los dos idiomas. Tampoco se añade ninguna frase a las guías (FR-004).
- **Esta versión se instala a mano en la TV**: el icono va en la instalación a mano y el cargador no puede actualizarse a sí mismo (spec 006), así que la versión entera se instala a mano. Hasta entonces, la TV no recibe ningún cambio de esta feature.
- **Windows ya tiene el icono correcto**: el escritorio, el menú Inicio, el instalador y la ventana ya usan el icono de MyTv (spec 002). No cambian.
- **Pantalla de actualización y pantalla del cargador**: la de actualización recibe el acabado general (fondo, tipografía), pero no el logotipo, porque hoy no tiene el título «MyTv». La pantalla del cargador de la TV (la que sale mientras la TV descarga una versión nueva) no cambia: solo se ve un momento al actualizar y no se ha pedido.
- **Referencia**: ninguna plataforma en concreto. Se toma lo que comparten las mejores: profundidad con sombras suaves, foco que eleva el elemento, transiciones cortas y una jerarquía de textos clara.
- **Fuera de alcance**: cambiar colores, tipos de letra, textos, la disposición de las pantallas o el tamaño de las carátulas; animaciones al cambiar de pantalla o en el reproductor; fondos con la imagen de la película o serie en las fichas; vídeos o avances automáticos; el sello en otras pantallas que no sean Inicio; un icono o logotipo nuevos (se usa el que aportó el usuario); y cambios en el icono de Windows o en la pantalla del cargador de la TV.
