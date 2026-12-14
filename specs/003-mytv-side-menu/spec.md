# Feature Specification: MyTv – Menú lateral por pestaña y nuevo menú superior con búsqueda

**Feature Branch**: `003-mytv-side-menu` (sin rama propia por ahora; se trabaja sobre `master`)

**Created**: 2026-12-14

**Status**: Draft

**Input**: Descripción del usuario: "Vamos a cambiar el menú de la aplicación. Quiero que salga un menú lateral con cada una de las categorías según la ventana en la que estés: Películas, Series, etc. Esto lo vamos a hacer tanto en la versión de escritorio como en la de TV. El usuario entra en la aplicación y arriba le sale el menú de Todo, Películas, Buscar, etc. En el lateral hay otro menú que está escondido y solo se ven logos o abreviaturas. También quiero que el Buscar del menú principal salga el primero de todas las opciones y con un botón de una lupa. Según entro, la aplicación está abierta en la pestaña de Todo. Le doy a buscar en la lupa del menú principal y sigo en la pestaña en la que me encuentre, pero busca dentro de todo; no se enfoca en películas o series. El menú lateral, cuando estamos en la pestaña de Todo, mostrará únicamente Favoritos y Seguir viendo de todas las pestañas en general. Luego, en cada una de las pestañas saldrán los Favoritos de esa pestaña, Seguir viendo de esa pestaña y sus categorías. El menú lateral permanece cerrado mientras no tenga el foco encima y solo se ven los logos. Cuando se pone el foco encima, se ven los logos y el nombre de las categorías."

**Decisiones tomadas con el usuario (2026-12-14)**:

- **Menú superior**: `🔍 Buscar · Todo · Películas · Series · Canales en directo · Ajustes`. La lupa va primero y lleva el texto "Buscar" al lado. Desaparece la pestaña "Buscar" actual.
- **Cómo se busca**: al pulsar la lupa, el campo de búsqueda se abre **dentro de la propia barra superior**. Mientras haya texto escrito, los resultados **sustituyen al contenido** de la pestaña; la pestaña activa no cambia.
- **Alcance de la búsqueda de la lupa**: **películas y series** (igual que la búsqueda general actual). Los canales en directo no entran.
- **Búsquedas dentro de cada pestaña**: los botones "Buscar en Películas", "Buscar en Series" y "Buscar en Canales en directo" **se mantienen** como búsqueda acotada a esa pestaña, además de la lupa.
- **Qué hace el menú lateral**: al elegir una entrada, el contenido principal pasa a mostrar **solo eso** (Favoritos, Seguir viendo o la categoría elegida) en una **rejilla**. Al entrar en una pestaña se muestra por defecto su **vista general**, con las filas actuales.
- **Favoritos**: es la actual "Mi lista", que pasa a llamarse **"Favoritos"** en toda la app.
- **Canales en directo**: su menú lateral muestra **solo Favoritos y las categorías**; no tiene "Seguir viendo".
- **Ajustes**: **no tiene menú lateral**.
- **Iconos del menú cerrado**: Favoritos lleva **♥** y Seguir viendo lleva **▶**. Cada categoría lleva una **abreviatura de 2–3 caracteres** sacada de su nombre (con los casos especiales de FR-020, como los años). **Excepción:** en las categorías de **Series** que hacen referencia a una plataforma (por ejemplo "Netflix" o "HBO Max"), se muestra **el logo de esa plataforma** en lugar de la abreviatura.
- **Apertura del menú lateral**: en la TV se despliega al llegar a él con el mando (flecha izquierda desde el contenido) y se cierra al salir. En escritorio, además, se despliega al pasar el ratón por encima (y en la TV, igual con el puntero del mando; ver Clarifications). Al desplegarse **se superpone al contenido**, sin desplazarlo.

## Clarifications

### Session 2026-12-14

- Q: Cuando una categoría tiene varias palabras, ¿cómo se forma su abreviatura de 2–3 caracteres? → A: Una palabra: sus 3 primeras letras. Varias palabras: la inicial de cada una, hasta 3. Una palabra que sea un número o código corto (como "4K") se usa entera.
- Q: Para saber si una categoría de Series corresponde a una plataforma, ¿basta con que su nombre contenga el texto o tiene que aparecer como palabra suelta? → A: Tiene que aparecer como palabra suelta, separada por espacios o signos. Las versiones con "+" se aceptan con o sin él.
- Q: Con el mando, ¿qué hace la flecha arriba en la primera entrada del menú lateral y cómo se llega a él desde el menú superior? → A: Flecha arriba en la primera entrada: el menú lateral se cierra y el foco pasa a la pestaña activa del menú superior. Flecha abajo desde el menú superior: el foco va al contenido, nunca al menú lateral (salvo con el contenido vacío; ver la última aclaración). Dentro del menú lateral las flechas no dan la vuelta.
- Q: ¿En qué pantallas, además de la vista de cada pestaña, debe estar visible el menú lateral? → A: El menú lateral está siempre presente en todas las pantallas, salvo en Ajustes y en los resultados de la búsqueda global de la lupa. Sus opciones son siempre las de la pestaña activa del menú superior.
- Q: Si el nombre de una categoría lleva un año (por ejemplo "Películas 2024"), ¿qué abreviatura lleva? → A: El año completo ("2024"). Un año es un número de 4 cifras que empieza por 19 o 20. Los códigos cortos con número (como "4K" o "3D") se siguen usando enteros; las demás palabras con número más largas se tratan como palabras normales.
- Q: En la TV, el puntero del mando (Magic Remote) funciona como un ratón. ¿El menú lateral debe responder a él? → A: Sí, igual que el ratón en escritorio y que el resto de la app.
- Q: Si el contenido de la pestaña está vacío (una entrada del menú lateral sin elementos, o una pestaña sin contenido), ¿cómo se llega al menú lateral con el mando? → A: Con la flecha abajo desde el menú superior: si debajo no hay nada que enfocar, el foco pasa al menú lateral.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Navegar por las categorías de una pestaña desde el menú lateral (Priority: P1)

Entro en Películas, Series o Canales en directo y, a la izquierda, veo un menú estrecho que solo muestra iconos y abreviaturas. Al llevar el foco hasta él (con el mando o con el ratón) se despliega y veo también los nombres: Favoritos, Seguir viendo y todas las categorías de esa pestaña. Elijo una y el contenido principal pasa a mostrar solo los títulos de esa categoría en una rejilla.

**Why this priority**: es el corazón del cambio. Hoy, para llegar a una categoría concreta hay que bajar fila a fila por todo el apartado; con el menú lateral se llega en pocos pasos.

**Independent Test**: abrir la pestaña Películas, pulsar la flecha izquierda hasta llegar al menú lateral, comprobar que se despliega con los nombres, elegir una categoría y ver solo sus películas en rejilla.

**Acceptance Scenarios**:

1. **Given** la pestaña Películas abierta, **When** miro la parte izquierda de la pantalla, **Then** veo el menú lateral cerrado: una columna estrecha con ♥ (Favoritos), ▶ (Seguir viendo) y una abreviatura por cada categoría de películas, sin nombres.
2. **Given** el menú lateral cerrado y el foco en el contenido, **When** pulso la flecha izquierda desde la primera columna del contenido, **Then** el foco pasa al menú lateral, este se despliega por encima del contenido (sin moverlo) y veo cada icono o abreviatura con su nombre al lado.
3. **Given** el menú lateral desplegado, **When** elijo una categoría (por ejemplo "Acción"), **Then** el menú se cierra, el contenido principal muestra solo los títulos de esa categoría en una rejilla, con su nombre como título, y la entrada elegida queda marcada en el menú lateral.
4. **Given** el menú lateral desplegado, **When** pulso la flecha derecha o Atrás, **Then** el menú se cierra y el foco vuelve al contenido, al mismo sitio en el que estaba.
5. **Given** el menú lateral desplegado con el foco en su primera entrada, **When** pulso la flecha arriba, **Then** el menú se cierra y el foco pasa a la pestaña activa del menú superior; **When** después pulso la flecha abajo, **Then** el foco va al contenido, no al menú lateral.
6. **Given** la app de escritorio, o la TV usando el puntero del mando, **When** paso el ratón o el puntero por encima del menú lateral, **Then** se despliega; **When** lo saco, **Then** se cierra.
7. **Given** que estoy viendo una categoría elegida desde el menú lateral, **When** pulso Atrás o vuelvo a pulsar la pestaña actual en el menú superior, **Then** vuelvo a la vista general de la pestaña, con sus filas de siempre.
8. **Given** la pestaña Películas o Series, **When** elijo "Favoritos" o "Seguir viendo" en el menú lateral, **Then** veo en rejilla solo los favoritos, o solo lo que tengo a medias, de esa pestaña.
9. **Given** la pestaña Canales en directo, **When** despliego el menú lateral, **Then** veo Favoritos y las categorías de canales, pero no "Seguir viendo".
10. **Given** la pestaña Ajustes, **When** la abro, **Then** no hay menú lateral.
11. **Given** la pestaña Películas, **When** abro la ficha de una película, la pantalla de una categoría con "Ver todo" o "Buscar en Películas", **Then** el menú lateral sigue a la izquierda con las opciones de Películas.
12. **Given** que estoy en una pantalla abierta encima de la pestaña (una ficha, "Ver todo" o "Buscar en…"), **When** elijo una entrada del menú lateral, **Then** esa pantalla se cierra y el contenido principal de la pestaña muestra la rejilla de la entrada elegida.

---

### User Story 2 - Buscar en todo desde la lupa del menú superior (Priority: P1)

Desde cualquier pestaña pulso "🔍 Buscar", la primera opción del menú superior. El campo de búsqueda se abre en la propia barra superior y, según escribo, los resultados de películas y series de todo el catálogo sustituyen al contenido de la pestaña. Al borrar el texto o pulsar Atrás vuelvo a lo que estaba viendo.

**Why this priority**: la búsqueda es la forma más rápida de encontrar algo, y el usuario la quiere siempre a mano, en primer lugar y sin cambiar de pestaña.

**Independent Test**: estando en la pestaña Series, pulsar la lupa, escribir el nombre de una película y comprobar que aparece entre los resultados (aunque estoy en Series) y que, al borrar el texto, vuelvo a la pestaña Series tal y como estaba.

**Acceptance Scenarios**:

1. **Given** que abro la app ya identificado, **When** se muestra la pantalla principal, **Then** la pestaña activa es "Todo" y el menú superior muestra, en este orden: "🔍 Buscar", "Todo", "Películas", "Series", "Canales en directo" y "Ajustes".
2. **Given** cualquier pestaña abierta, **When** pulso "🔍 Buscar", **Then** aparece un campo de texto dentro de la barra superior con el foco en él, y la pestaña en la que estaba sigue marcada como activa.
3. **Given** que estoy en la pestaña Series y escribo en el campo de la lupa, **When** pasan unos instantes desde la última tecla, **Then** el contenido de la pestaña se sustituye por los resultados de películas y series de todo el catálogo, agrupados en una fila "Películas" y otra "Series".
4. **Given** resultados de búsqueda en pantalla, **When** borro todo el texto o pulso Atrás, **Then** el campo se cierra y vuelvo a ver el contenido de la pestaña tal y como lo dejé (misma vista y misma entrada del menú lateral).
5. **Given** que escribo algo que no coincide con nada, **When** se actualizan los resultados, **Then** veo el mensaje "No se han encontrado resultados" (el mensaje actual).
6. **Given** la pestaña Películas, Series o Canales en directo, **When** pulso su botón "Buscar en Películas" (o en Series, o en Canales en directo), **Then** sigue funcionando como hasta ahora: busca solo dentro de esa pestaña.

---

### User Story 3 - Menú lateral de la pestaña Todo (Priority: P2)

En la pestaña Todo, el menú lateral solo tiene dos entradas: Favoritos y Seguir viendo, con el contenido de todas las pestañas juntas.

**Why this priority**: da acceso directo a lo personal del usuario (lo que guarda y lo que tiene a medias) desde la pantalla de inicio, pero la vista general de Todo ya muestra esas filas, así que aporta menos que el menú por categorías.

**Independent Test**: añadir una película, una serie y un canal a Favoritos; en la pestaña Todo, elegir "Favoritos" en el menú lateral y ver los tres juntos en la rejilla.

**Acceptance Scenarios**:

1. **Given** la pestaña Todo, **When** despliego el menú lateral, **Then** veo solo dos entradas: "♥ Favoritos" y "▶ Seguir viendo".
2. **Given** que tengo en Favoritos películas, series y canales, **When** elijo "Favoritos" en el menú lateral de Todo, **Then** veo todos ellos juntos en una rejilla, del más reciente al más antiguo.
3. **Given** que tengo películas y episodios a medias, **When** elijo "Seguir viendo" en el menú lateral de Todo, **Then** veo todos ellos en una rejilla, con su barra de progreso, y al elegir uno se reproduce desde donde lo dejé.
4. **Given** la pestaña Todo sin ninguna entrada elegida en el menú lateral, **When** la miro, **Then** veo la vista general de siempre: "Seguir viendo", "Favoritos" (antes "Mi lista"), "Películas añadidas recientemente", "Series añadidas recientemente" y "Canales en directo".

---

### User Story 4 - Logos de plataformas en las categorías de Series (Priority: P3)

En la pestaña Series, las categorías que corresponden a una plataforma (Netflix, HBO Max, Disney+…) muestran el logo de esa plataforma en el menú lateral, en lugar de una abreviatura, para reconocerlas de un vistazo con el menú cerrado.

**Why this priority**: mejora cómo se reconocen las categorías, pero el menú funciona igual con abreviaturas.

**Independent Test**: con un proveedor que tenga una categoría de series llamada, por ejemplo, "Series Netflix", abrir la pestaña Series y comprobar que en el menú lateral cerrado aparece el logo de Netflix en esa entrada.

**Acceptance Scenarios**:

1. **Given** una categoría de series cuyo nombre incluye el nombre de una plataforma conocida (por ejemplo "ES | Netflix", "Series HBO Max" o "DISNEY+"), **When** abro la pestaña Series, **Then** su entrada del menú lateral muestra el logo de esa plataforma.
2. **Given** una categoría de series que no hace referencia a ninguna plataforma conocida (por ejemplo "Comedia"), o que solo contiene su nombre dentro de otra palabra (por ejemplo "Primera temporada"), **When** abro la pestaña Series, **Then** su entrada muestra una abreviatura (por ejemplo "COM" o "PT").
3. **Given** el menú lateral de Series desplegado, **When** lo miro, **Then** cada logo de plataforma va acompañado del nombre completo de la categoría, igual que las abreviaturas.

---

### Edge Cases

- **Muchas categorías**: si las entradas no caben en la pantalla, el menú lateral se desplaza para que la que tiene el foco siempre quede visible, tanto cerrado como desplegado.
- **Nombres de categoría muy largos**: con el menú desplegado, el nombre se corta con "…" para no superar el ancho del menú.
- **Abreviaturas repetidas**: dos categorías pueden acabar con la misma abreviatura (por ejemplo "Acción" y "Acciones", las dos con "ACC"). Se admite; al desplegar el menú se distinguen por el nombre.
- **Prefijos del proveedor**: los prefijos de país o idioma que suelen poner los proveedores (por ejemplo "ES |", "ES -", "[ES]") no se usan para formar la abreviatura.
- **Favoritos o Seguir viendo vacíos**: las entradas siguen apareciendo en el menú lateral; al elegirlas se muestra un mensaje del tipo "Aún no tienes favoritos" o "No tienes nada a medias".
- **Pestaña sin categorías** (el proveedor no ofrece, por ejemplo, series): el menú lateral muestra solo Favoritos y Seguir viendo (o solo Favoritos, en Canales en directo).
- **Varias plataformas en un mismo nombre** (por ejemplo "Netflix y HBO"): se usa el logo de la primera plataforma que aparece en el nombre.
- **Categoría que desaparece del catálogo**: el catálogo solo se actualiza desde Ajustes (o al arrancar la app), y en los dos casos no queda ninguna entrada del menú lateral elegida. Si una categoría ha desaparecido, simplemente ya no está en el menú.
- **Búsqueda abierta y cambio de pestaña**: si cambio de pestaña con la búsqueda abierta, la búsqueda se cierra y se muestra la nueva pestaña.
- **Menú lateral durante una búsqueda**: mientras se muestran resultados de la lupa, el menú lateral de la pestaña se oculta, porque los resultados no pertenecen a la pestaña.

## Requirements *(mandatory)*

### Functional Requirements

**Menú superior**

- **FR-001**: Al entrar en la app con una cuenta ya identificada, la pestaña activa DEBE ser "Todo".
- **FR-002**: El menú superior DEBE mostrar, en este orden: "🔍 Buscar" (icono de lupa con el texto "Buscar"), "Todo", "Películas", "Series", "Canales en directo" y "Ajustes". La pestaña "Buscar" actual desaparece.
- **FR-003**: La pestaña activa DEBE estar marcada visualmente en el menú superior, también mientras la búsqueda de la lupa está abierta.

**Búsqueda de la lupa**

- **FR-004**: Al pulsar "🔍 Buscar", DEBE abrirse un campo de texto dentro de la barra superior, con el foco en él, sin cambiar la pestaña activa.
- **FR-005**: La búsqueda de la lupa DEBE buscar en películas y series de todo el catálogo, sea cual sea la pestaña activa. No incluye canales en directo.
- **FR-006**: Mientras el campo tenga texto, los resultados DEBEN sustituir al contenido de la pestaña, agrupados en una fila "Películas" y otra "Series", y actualizarse poco después de la última tecla, igual que la búsqueda actual.
- **FR-007**: Al borrar todo el texto o pulsar Atrás, el campo DEBE cerrarse y la pestaña DEBE volver a mostrarse tal y como estaba antes de buscar: misma vista, misma entrada del menú lateral y foco en el mismo sitio.
- **FR-008**: Si la búsqueda no encuentra nada, DEBE mostrarse el mensaje "No se han encontrado resultados" (el mensaje actual).
- **FR-009**: Los botones "Buscar en Películas", "Buscar en Series" y "Buscar en Canales en directo" de cada pestaña DEBEN seguir existiendo y funcionando como hasta ahora (búsqueda limitada a esa pestaña).

**Menú lateral: contenido**

- **FR-010**: El menú lateral DEBE estar siempre presente a la izquierda en todas las pantallas de las pestañas Todo, Películas, Series y Canales en directo: la vista general, las rejillas de las entradas del menú lateral, la pantalla de categoría de "Ver todo", las búsquedas "Buscar en…" y las fichas de película, serie y canal. Sus opciones son siempre las de la pestaña activa del menú superior. NO hay menú lateral en Ajustes (ni en las pantallas que se abren desde Ajustes), en los resultados de la búsqueda global de la lupa ni en el reproductor, que ocupa toda la pantalla.
- **FR-010a**: Si se elige una entrada del menú lateral desde una pantalla abierta encima de la pestaña (una ficha, "Ver todo" o "Buscar en…"), esa pantalla DEBE cerrarse y el contenido principal de la pestaña DEBE mostrar la rejilla de la entrada elegida.
- **FR-011**: En la pestaña Todo, el menú lateral DEBE contener solo "♥ Favoritos" y "▶ Seguir viendo", con el contenido de todas las pestañas juntas.
- **FR-012**: En Películas y en Series, el menú lateral DEBE contener, en este orden, "♥ Favoritos" de esa pestaña, "▶ Seguir viendo" de esa pestaña y todas sus categorías, en el mismo orden en que las da el proveedor.
- **FR-013**: En Canales en directo, el menú lateral DEBE contener "♥ Favoritos" de canales y todas las categorías de canales. NO incluye "Seguir viendo".
- **FR-014**: Favoritos y Seguir viendo DEBEN aparecer siempre en el menú lateral de las pestañas que los tienen, aunque estén vacíos.

**Menú lateral: aspecto y comportamiento**

- **FR-015**: El menú lateral DEBE estar cerrado mientras no tenga el foco ni el ratón encima. Cerrado, solo muestra iconos, abreviaturas o logos, sin nombres.
- **FR-016**: Al recibir el foco (con el mando o el teclado, pulsando la flecha izquierda desde la primera columna del contenido) o, en escritorio y con el puntero del mando de la TV, al pasar el ratón o el puntero por encima, el menú lateral DEBE desplegarse y mostrar, junto a cada icono, abreviatura o logo, el nombre de la entrada.
- **FR-017**: Al desplegarse, el menú lateral DEBE superponerse al contenido, sin desplazarlo ni redimensionarlo.
- **FR-018**: El menú lateral DEBE cerrarse al perder el foco (flecha derecha, Atrás o elegir una entrada) o, con el ratón o el puntero, al sacarlo de él, siempre que no tenga el foco del teclado o del mando.
- **FR-018a**: Con el mando o el teclado, la flecha arriba en la primera entrada del menú lateral DEBE cerrarlo y llevar el foco a la pestaña activa del menú superior. La flecha abajo desde el menú superior DEBE llevar el foco al contenido, nunca al menú lateral. **Excepción:** si el contenido no tiene ningún elemento que se pueda enfocar (una entrada vacía o una pestaña sin contenido), la flecha abajo desde el menú superior DEBE llevar el foco al menú lateral: a la entrada elegida o, si no hay ninguna, a la primera. Dentro del menú lateral, las flechas arriba y abajo NO dan la vuelta: en la última entrada, la flecha abajo no hace nada.
- **FR-019**: Favoritos DEBE mostrarse con el icono ♥ y Seguir viendo con el icono ▶.
- **FR-020**: Cada categoría DEBE mostrarse, con el menú cerrado, con una abreviatura de 1–4 caracteres (normalmente 2–3; 4 solo con un año) sacada de su nombre, sin tener en cuenta los prefijos de país o idioma del proveedor. Regla: si una palabra es un año (4 cifras que empiezan por 19 o 20), se usa el año completo; si una palabra es un número o código corto de hasta 3 caracteres (como "4K" o "3D"), se usa entera; si no, con una sola palabra se usan sus 3 primeras letras y con varias, la inicial de cada una, hasta 3. Si el nombre no tiene letras ni números, se usa su primer carácter. Las abreviaturas se muestran en mayúsculas y sin tildes. Ejemplos: "ES | Acción" → "ACC", "Documentales" → "DOC", "Ciencia Ficción" → "CF", "Cine Español" → "CE", "4K UHD" → "4K", "Películas 2024" → "2024", "★★★" → "★".
- **FR-021**: En la pestaña Series, si el nombre de una categoría hace referencia a una plataforma conocida (ver Supuestos), su entrada DEBE mostrar el logo de esa plataforma en lugar de la abreviatura. La comparación no distingue mayúsculas, minúsculas ni tildes, y el nombre de la plataforma DEBE aparecer como palabra o palabras sueltas, separadas por espacios o signos, no dentro de otra palabra: "Amazon Prime" lleva el logo de Prime Video, pero "Primera temporada" no; "HBO Max" lleva el de HBO Max, pero "Maximum" no. Los nombres que llevan "+" se reconocen con o sin él ("Disney" y "Disney+", "Movistar" y "Movistar+").
- **FR-022**: Con el menú desplegado, los nombres demasiado largos DEBEN cortarse con "…", y si las entradas no caben, el menú DEBE desplazarse para mantener visible la que tiene el foco.
- **FR-023**: La entrada elegida en el menú lateral DEBE quedar marcada visualmente mientras se muestra su contenido.

**Menú lateral: contenido principal**

- **FR-024**: Al entrar en una pestaña DEBE mostrarse su vista general, con las mismas filas que tiene hoy (en Todo: Seguir viendo, Favoritos, Películas añadidas recientemente, Series añadidas recientemente y Canales en directo; en Películas, Series y Canales en directo: una fila por categoría).
- **FR-025**: Al elegir una entrada del menú lateral, el contenido principal DEBE mostrar solo los elementos de esa entrada en una rejilla, con el nombre de la entrada como título, y el foco DEBE pasar al primer elemento de la rejilla.
- **FR-026**: Seguir viendo DEBE mostrar cada elemento con su barra de progreso y, al elegirlo, reproducirlo desde el punto guardado, igual que la fila actual.
- **FR-027**: Desde la rejilla de una entrada del menú lateral, pulsar Atrás o volver a pulsar la pestaña activa en el menú superior DEBE devolver a la vista general de la pestaña.
- **FR-028**: Si Favoritos o Seguir viendo están vacíos, al elegirlos DEBE mostrarse un mensaje que lo indique ("Aún no tienes favoritos" o "No tienes nada a medias").

**Favoritos (antes "Mi lista")**

- **FR-029**: "Mi lista" DEBE pasar a llamarse "Favoritos" en toda la app: fila de la pestaña Todo, menú lateral y botones de la ficha ("Añadir a Favoritos" / "Quitar de Favoritos"). Los elementos que el usuario ya tenía en Mi lista DEBEN conservarse.

**Plataformas y textos**

- **FR-030**: El menú superior y el menú lateral DEBEN funcionar igual en la TV (con el mando) y en la app de escritorio (con teclado y ratón).
- **FR-031**: Todos los textos nuevos o cambiados DEBEN existir en español de España y en inglés, y cambiar al elegir el idioma en Ajustes.

### Key Entities *(include if feature involves data)*

- **Entrada del menú lateral**: cada elemento del menú lateral de una pestaña. Es de uno de estos tipos: Favoritos, Seguir viendo o Categoría. Tiene un nombre, un distintivo visual (icono, abreviatura o logo de plataforma) y un contenido asociado (los elementos que se muestran al elegirla).
- **Categoría**: agrupación de películas, series o canales que define el proveedor IPTV. Tiene un nombre y una lista de elementos. Ya existe; esta feature solo la muestra de otra forma.
- **Plataforma conocida**: servicio de streaming reconocible por su nombre (por ejemplo Netflix) que tiene un logo propio incluido en la app. Se usa para elegir el distintivo de las categorías de series.
- **Favoritos**: la actual "Mi lista", renombrada. Conserva sus datos, que se guardan por cuenta.
- **Seguir viendo**: el progreso guardado de películas y episodios. Ya existe; ahora también se puede filtrar por pestaña.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Al abrir la app, la pestaña "Todo" está activa y "🔍 Buscar" es la primera opción del menú superior en el 100 % de los arranques, en la TV y en escritorio.
- **SC-002**: Desde la vista general de Películas o Series, llego a una categoría cualquiera de las 10 primeras del menú lateral con un máximo de 12 pulsaciones del mando (contando las de ir al menú, recorrerlo y elegir).
- **SC-003**: Al llevar el foco o el ratón al menú lateral, veo los nombres de las entradas en menos de medio segundo, y el contenido de detrás no se mueve.
- **SC-004**: Estando en la pestaña Series, busco con la lupa el título exacto de una película del catálogo y aparece entre los resultados en el 100 % de los intentos.
- **SC-005**: Tras cerrar una búsqueda (borrar el texto o pulsar Atrás), vuelvo a la misma pestaña, la misma vista y el mismo elemento con el foco que tenía antes de buscar.
- **SC-006**: En la pestaña Todo, al elegir Favoritos en el menú lateral, veo todas las películas, series y canales que he marcado como favoritos, y ninguno más.
- **SC-007**: En Películas, al elegir Favoritos o Seguir viendo en el menú lateral, solo aparecen películas; en Series, solo series.
- **SC-008**: Con un proveedor que tenga una categoría de series con el nombre de una plataforma conocida, esa entrada muestra el logo de la plataforma con el menú cerrado.
- **SC-009**: Tras actualizar la app, los títulos que tenía en "Mi lista" aparecen en "Favoritos" sin perder ninguno.
- **SC-010**: Con el idioma en inglés, ningún texto del menú superior, del menú lateral ni de los mensajes de vacío aparece en español.

## Assumptions

- **Plataformas conocidas (lista inicial)**: Netflix, HBO Max (también "HBO" o "Max"), Disney+ (también "Disney"), Prime Video (también "Amazon" o "Prime"), Apple TV+, Movistar+, SkyShowtime, Paramount+, Filmin y Atresplayer. Los logos van incluidos en la app; no se descargan de internet. La lista se puede ampliar en futuras versiones.
- **Logos solo en Series**: tal y como se ha pedido, los logos de plataforma se aplican solo a las categorías de Series. Las categorías de Películas y de Canales en directo usan siempre abreviaturas.
- **Seguir viendo en Series**: muestra los episodios a medias tal y como hoy aparecen en la fila "Seguir viendo" (con la indicación de temporada y episodio).
- **Favoritos en Canales en directo**: muestra los canales marcados como favoritos; al elegir uno se abre como hoy desde cualquier fila de canales.
- **Rejilla de una categoría de canales**: al elegir una categoría en Canales en directo se muestra en rejilla, igual que en las demás pestañas. El panel de información del canal con el foco se mantiene como hoy.
- **Búsqueda dentro de una categoría**: la pantalla de categoría que hoy se abre con "Ver todo" se mantiene, con su buscador; esta feature no la elimina.
- **Orden de Favoritos**: del más reciente al más antiguo, como hoy en Mi lista. **Orden de Seguir viendo**: el mismo que hoy.
- **Datos**: no se guarda ningún dato nuevo del usuario. Favoritos usa los datos existentes de Mi lista, y no se recuerda entre sesiones qué entrada del menú lateral estaba elegida.
- **Fuera de alcance**: cambiar el diseño de las fichas, del reproductor o de Ajustes; reordenar u ocultar categorías; incluir canales en directo en la búsqueda de la lupa.
