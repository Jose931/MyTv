# Feature Specification: MyTv – Ordenar el contenido, canales favoritos a mano y título en el reproductor

**Feature Branch**: `feat/007-orden-favoritos-titulo`

**Created**: 2026-12-21

**Status**: Terminada (2026-12-21)

**Input**: Descripción del usuario (resumida): "Quiero ordenar series y películas por valoración, fecha de la película, etc., con un desplegable en Todo, Películas y Series. Por ejemplo, busco Harry Potter, ordeno por fecha y me sale la saga en orden. También quiero poder añadir canales a favoritos antes de empezar a verlos, y verlos luego en Favoritos de Canales. Y al reproducir una película o una serie, arriba a la izquierda tiene que salir qué estoy viendo: el nombre de la película o el de la serie con temporada y capítulo."

**Decisiones tomadas con el usuario (2026-12-21)**:

- **Fecha para ordenar**: el año de estreno, no la fecha en que se subió el título al servidor.
- **Opciones del desplegable**: Valoración (mejor primero), Fecha (más antigua primero), Fecha (más reciente primero) y Alfabético A–Z.
- **Dónde está el desplegable**: en las categorías de Películas y Series y en los resultados de cualquier búsqueda (desde Todo, Películas o Series). No en Favoritos ni en Seguir viendo.
- **Recordar el orden**: por perfil. La primera vez se ve el orden de hoy. Cuando el usuario elige otro, ese perfil lo mantiene en todas las categorías y búsquedas, también tras cerrar la app.
- **Canal a favoritos**: con un botón en el panel del canal, junto a "Programación". Al pulsar OK en un canal se sigue reproduciendo al momento.
- **Título en el reproductor**: solo mientras se ven los controles, arriba a la izquierda.
- **Título de un episodio**: serie, temporada, capítulo y título del episodio (p. ej. "The Office · T2 E5 · Halloween"). Si no hay título del episodio, solo "The Office · T2 E5".

**Lo que ya existe y se reutiliza**:

- Los canales ya pueden estar en favoritos (desde su "Guía", con "Añadir a Favoritos") y la pestaña Canales ya tiene la entrada "Favoritos" en el menú lateral. Esta feature solo añade el botón en el panel del canal.
- Hoy las películas y series se muestran con lo último subido al servidor primero, y lo que no tiene fecha va al final, por orden alfabético. A esto lo llamamos **orden de siempre**.

**Vocabulario**:

- **Desplegable de orden**: el control con el que se elige cómo se ordena una lista de películas o series.
- **Año de estreno**: el año en que se estrenó la película o empezó la serie, no el año en que se subió al servidor.
- **Guía**: la pantalla con la programación de un canal. En la app se abre con el botón "Programación" del panel del canal.
- **Panel del canal**: la zona que muestra el logo, el nombre y la categoría del canal seleccionado en la pestaña Canales, con el botón "Programación".

## Clarifications

### Session 2026-12-21

- Q: Si el catálogo del proveedor no trae el año de estreno, ¿de dónde se saca para ordenar por fecha? → A: Del catálogo si viene; si no, del nombre del título (p. ej. "… (2001)"); si no está en ninguno, el título va al final.
- Q: ¿Deben las tarjetas mostrar la valoración o el año de cada título? → A: Las tarjetas de películas y series muestran siempre la valoración, sea cual sea el orden. El año no se muestra en las tarjetas.
- Q: En "Favoritos" de Canales, ¿qué pasa al quitar el canal seleccionado con el botón del panel? → A: Desaparece al momento y la selección pasa al canal siguiente, o al anterior si era el último. Si la lista se queda vacía, se ve el aviso de lista vacía de hoy.
- Q: El proveedor no da el título del episodio por separado, sino dentro de un texto como "Veep 1080p - S01E02 - Yogur helado". ¿Qué se toma como título? → A: Lo que va detrás del código de temporada y capítulo (S01E02), sin etiquetas finales como "[1080p]". Si solo dice "Episodio 1", se trata como si no hubiera título. Si el texto no lleva código, se usa tal cual.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ordenar películas y series (Priority: P1)

Entro en una categoría de Películas o de Series, o hago una búsqueda, y con el desplegable de orden elijo cómo verlas: por valoración, por fecha de estreno (en un sentido o en el otro) o por orden alfabético. Si busco "Harry Potter" y ordeno por fecha, de la más antigua a la más reciente, la saga sale en el orden en que se estrenó.

**Why this priority**: es lo que más se ha pedido y lo que más cambia el uso diario: encontrar lo mejor valorado o seguir una saga en orden.

**Independent Test**: buscar "Harry Potter", elegir "Fecha: más antigua primero" y comprobar que las películas salen de la primera a la última de la saga. Después entrar en una categoría de Series y elegir "Valoración" para comprobar que las mejor valoradas salen arriba.

**Acceptance Scenarios**:

1. **Given** una categoría de Películas abierta, **When** miro la pantalla, **Then** veo el desplegable de orden, que muestra el orden activo.
2. **Given** el desplegable de orden abierto, **When** miro sus opciones, **Then** veo "Valoración", "Fecha: más antigua primero", "Fecha: más reciente primero", "Alfabético A–Z" y "Orden de siempre".
3. **Given** una búsqueda de "Harry Potter" con las películas de la saga en los resultados, **When** elijo "Fecha: más antigua primero", **Then** las películas salen en orden de estreno, de la de 2001 a la de 2011.
4. **Given** una categoría de Series, **When** elijo "Valoración", **Then** las series salen de mayor a menor valoración y las que no tienen valoración van al final.
5. **Given** una categoría de Películas, **When** elijo "Alfabético A–Z", **Then** las películas salen por nombre, de la A a la Z.
6. **Given** una búsqueda general desde Todo con películas y series en los resultados, **When** elijo un orden, **Then** se aplica tanto a las películas como a las series, que siguen separadas por tipo como hoy.
7. **Given** que he elegido "Valoración" en una categoría, **When** abro otra categoría u otra búsqueda con el mismo perfil, **Then** ya sale ordenada por valoración.
8. **Given** que he elegido "Valoración", **When** cierro MyTv y la vuelvo a abrir con el mismo perfil, **Then** las categorías y búsquedas siguen ordenadas por valoración.
9. **Given** otro perfil que nunca ha elegido orden, **When** abre una categoría, **Then** la ve en el orden de siempre.
10. **Given** el desplegable de orden, **When** lo manejo solo con el mando (flechas, OK y Atrás), **Then** puedo abrirlo, elegir una opción y cerrarlo sin elegir nada.
11. **Given** cualquier lista de películas o series (categorías, búsquedas, inicio, Favoritos o Seguir viendo), **When** miro una tarjeta de un título con valoración, **Then** veo su valoración (p. ej. "★ 8,1"), sea cual sea el orden activo.
12. **Given** un título sin valoración o con valoración 0, **When** miro su tarjeta, **Then** no aparece ninguna valoración.

---

### User Story 2 - Ver qué estoy reproduciendo (Priority: P2)

Mientras veo una película o un episodio, cuando aparecen los controles veo arriba a la izquierda qué estoy viendo: el nombre de la película o, en una serie, la serie con la temporada, el capítulo y el título del episodio.

**Why this priority**: es un cambio pequeño y muy visible. Evita dudas al retomar un episodio o tras pasar al siguiente.

**Independent Test**: reproducir una película, pulsar una tecla para que salgan los controles y leer su nombre arriba a la izquierda. Repetir con un episodio y con el paso automático al siguiente episodio.

**Acceptance Scenarios**:

1. **Given** una película en reproducción, **When** aparecen los controles, **Then** veo su nombre arriba a la izquierda.
2. **Given** el episodio 5 de la temporada 2 de una serie, con título "Halloween", **When** aparecen los controles, **Then** veo "<nombre de la serie> · T2 E5 · Halloween" arriba a la izquierda.
3. **Given** un episodio sin título del episodio, **When** aparecen los controles, **Then** veo "<nombre de la serie> · T2 E5".
4. **Given** los controles a la vista, **When** se ocultan, **Then** el título se oculta con ellos y no tapa la imagen.
5. **Given** que paso al siguiente episodio, ya sea con "Siguiente episodio" o con la cuenta atrás, **When** aparecen los controles, **Then** el título muestra el nuevo episodio.
6. **Given** el título a la vista, **When** miro los botones "← Atrás" y "Audio y subtítulos", **Then** siguen visibles y se pueden usar como antes.
7. **Given** un canal en directo, **When** veo la banda del directo, **Then** sigue igual que hoy, porque ya muestra el nombre del canal.

---

### User Story 3 - Marcar un canal como favorito desde su panel (Priority: P3)

En la pestaña Canales selecciono un canal y, en su panel, junto a "Programación", pulso el botón de favoritos sin tener que reproducirlo. Después, en "Favoritos" del menú lateral de Canales, lo encuentro y lo pongo directamente.

**Why this priority**: ya se puede hacer desde la "Guía" de cada canal. Esto lo hace más rápido, pero no habilita nada nuevo.

**Independent Test**: en Canales, seleccionar un canal que no está en favoritos, pulsar el botón de favoritos del panel, abrir "Favoritos" en el menú lateral de Canales y ver el canal. Volver a pulsar el botón y comprobar que desaparece de Favoritos.

**Acceptance Scenarios**:

1. **Given** un canal seleccionado que no está en favoritos, **When** miro su panel, **Then** veo junto a "Programación" un botón para añadirlo a favoritos.
2. **Given** ese botón, **When** lo pulso, **Then** el canal pasa a favoritos sin empezar a reproducirse y el botón cambia para indicar que ya está en favoritos y que se puede quitar.
3. **Given** un canal en favoritos, **When** abro "Favoritos" en el menú lateral de Canales, **Then** el canal aparece, y al pulsar OK sobre él se reproduce.
4. **Given** un canal en favoritos seleccionado, **When** pulso el botón del panel, **Then** el canal sale de favoritos y deja de aparecer en "Favoritos".
5. **Given** un canal añadido desde el panel, **When** abro su "Guía", **Then** la Guía también indica que está en favoritos, y al revés.
6. **Given** un canal seleccionado, **When** pulso OK sobre él, **Then** se reproduce al momento, como hoy.
7. **Given** que estoy en "Favoritos" de Canales con un canal seleccionado, **When** lo quito con el botón del panel, **Then** desaparece al momento de la lista y queda seleccionado el siguiente, o el anterior si era el último.
8. **Given** que en "Favoritos" de Canales solo queda un canal, **When** lo quito con el botón del panel, **Then** veo el aviso de lista vacía de hoy.

---

### Edge Cases

- **Títulos sin año de estreno**: al ordenar por fecha, en cualquiera de los dos sentidos, van al final y entre ellos por orden alfabético.
- **Nombre con un número que no es un año** (p. ej. "2012" como título o "Blade Runner 2049"): se toma como año solo si está entre 1900 y el año actual. "Blade Runner 2049" no tiene año en el nombre. "2012" sí lo tendría, pero solo se usa si el catálogo no trae año.
- **Nombre con varios años**: se usa el último que cumpla la regla.
- **Títulos sin valoración o con valoración 0**: al ordenar por valoración van al final, por orden alfabético.
- **Empates** (mismo año o misma valoración): se ordenan alfabéticamente entre ellos.
- **Nombres con mayúsculas o tildes**: el orden alfabético no distingue mayúsculas de minúsculas ni letras con tilde de las que no la llevan (Á = A, Ñ = N).
- **Nombres con artículo o prefijo**: no se saltan. "El Padrino" va con la E y "The Office" con la T.
- **Lista vacía o con un solo título**: el desplegable de orden se ve igual y no da error.
- **Tarjeta con nombre largo y valoración**: la valoración se sigue viendo entera y, si no cabe todo, se corta el nombre.
- **Nombre largo en el reproductor**: se corta con puntos suspensivos sin tapar "← Atrás" ni "Audio y subtítulos".
- **Película o serie sin nombre conocido en el reproductor**: no se muestra título y el resto de controles sigue igual.
- **Cambio de perfil**: cada perfil ve su propio orden recordado, o el orden de siempre si nunca eligió uno.
- **Cerrar sesión y volver a entrar**: todos los perfiles vuelven a "Orden de siempre".
- **Catálogo grande**: al cambiar el orden en una categoría con miles de títulos, la lista se reordena sin que la app se quede colgada.
- **Panel sin canal seleccionado**: el botón de favoritos aparece desactivado, como hoy "Programación".
- **Canal favorito que el proveedor ya no ofrece**: sigue como hoy, sin aparecer en Favoritos.

## Requirements *(mandatory)*

### Functional Requirements

**Ordenar (US1)**

- **FR-001**: Las categorías de Películas y de Series, la vista "Ver todo" de cada una de esas dos pestañas (todos sus títulos en una sola rejilla) y los resultados de las búsquedas (general desde Todo y "Buscar en…" dentro de Películas, Series o una de sus categorías) DEBEN mostrar un desplegable de orden.
- **FR-002**: El desplegable de orden NO DEBE aparecer en Favoritos, Seguir viendo, la pestaña Canales ni las filas de la pantalla de inicio ni de cada pestaña (las filas por categoría siguen como siempre; para ordenar el total, "Ver todo en Películas" o "Ver todo en Series").
- **FR-003**: El desplegable DEBE ofrecer estas opciones: "Orden de siempre", "Valoración", "Fecha: más antigua primero", "Fecha: más reciente primero" y "Alfabético A–Z".
- **FR-004**: "Valoración" DEBE ordenar de mayor a menor valoración. Los títulos sin valoración o con valoración 0 van al final.
- **FR-005**: Las dos opciones de fecha DEBEN ordenar por año de estreno, cada una en su sentido. Los títulos sin año de estreno van al final en ambos casos.
- **FR-005a**: El año de estreno de cada título DEBE tomarse del catálogo del proveedor si viene. Si no viene, DEBE sacarse del nombre del título cuando lleve un año de cuatro cifras entre 1900 y el año actual, por ejemplo "Harry Potter y la piedra filosofal (2001)". Si no se encuentra por ninguna de las dos vías, el título no tiene año de estreno.
- **FR-006**: "Alfabético A–Z" DEBE ordenar por nombre sin distinguir mayúsculas ni tildes.
- **FR-007**: En cualquier orden, los títulos empatados o los que quedan al final por falta de dato DEBEN ordenarse alfabéticamente entre ellos.
- **FR-008**: "Orden de siempre" DEBE ser el orden de hoy: lo último subido al servidor primero y, sin fecha, por orden alfabético.
- **FR-009**: En la búsqueda general, el orden elegido DEBE aplicarse dentro de cada grupo (películas y series), sin mezclarlos.
- **FR-010**: El orden elegido DEBE guardarse por perfil y aplicarse a todas las categorías y búsquedas de ese perfil, también tras cerrar y abrir la app. Un perfil que nunca eligió orden ve "Orden de siempre".
- **FR-011**: El desplegable DEBE poder usarse por completo con el mando (abrir, moverse, elegir y cerrar con Atrás sin cambiar nada) y también con ratón y teclado en Windows.
- **FR-012**: El desplegable DEBE mostrar en todo momento cuál es el orden activo.
- **FR-012a**: Todas las tarjetas de películas y series, en cualquier pantalla, DEBEN mostrar siempre la valoración del título en la escala del proveedor, redondeada a un decimal y con una estrella delante (por ejemplo, "★ 8,1" en español y "★ 8.1" en inglés). Si el título no tiene valoración o es 0, no se muestra nada. Las tarjetas de canales no cambian.
- **FR-012b**: Las tarjetas NO DEBEN mostrar el año de estreno.

**Título en el reproductor (US2)**

- **FR-013**: Al reproducir una película, su nombre DEBE mostrarse arriba a la izquierda solo mientras se ven los controles.
- **FR-014**: Al reproducir un episodio, DEBE mostrarse "<serie> · T<temporada> E<capítulo> · <título del episodio>", o "<serie> · T<temporada> E<capítulo>" si no hay título del episodio, con la misma regla de visibilidad. El título del episodio es el texto que sigue al código de temporada y capítulo en el nombre que da el proveedor. "Episodio <n>" cuenta como sin título (ver Clarifications).
- **FR-015**: Al pasar a otro episodio, el título DEBE actualizarse al nuevo.
- **FR-016**: El título NO DEBE tapar ni desplazar los botones "← Atrás" y "Audio y subtítulos", que siguen funcionando igual. Si no cabe, se corta con puntos suspensivos.
- **FR-017**: La reproducción de canales en directo NO cambia.

**Canales favoritos (US3)**

- **FR-018**: El panel del canal DEBE tener, junto a "Programación", un botón que añade el canal seleccionado a favoritos o lo quita, según su estado.
- **FR-019**: El texto del botón DEBE indicar el estado: añadir si el canal no está en favoritos y quitar si ya está.
- **FR-020**: Pulsar el botón NO DEBE iniciar la reproducción.
- **FR-021**: Los favoritos marcados desde el panel DEBEN ser los mismos que los de la "Guía" del canal y aparecer en "Favoritos" del menú lateral de Canales, con el mismo comportamiento que hoy (por perfil y sincronizados entre dispositivos).
- **FR-022**: Pulsar OK sobre un canal DEBE seguir reproduciéndolo al momento.
- **FR-022a**: Al quitar un canal desde el panel estando en "Favoritos" de Canales, DEBE desaparecer de la lista al momento y la selección DEBE pasar al canal siguiente, o al anterior si era el último. Si la lista se queda vacía, se muestra el aviso de lista vacía de hoy.

**General**

- **FR-023**: Todos los textos nuevos (opciones del desplegable, botón de favoritos, formato del título y de la valoración) DEBEN estar en español y en inglés (Constitución, principio II).

### Key Entities *(include if feature involves data)*

- **Preferencia de orden**: el orden elegido por un perfil. Puede ser "Orden de siempre", "Valoración", "Fecha: más antigua primero", "Fecha: más reciente primero" o "Alfabético A–Z". Hay una por perfil y por defecto es "Orden de siempre".
- **Título (película o serie)**: además de lo que ya tiene (nombre, valoración, fecha de subida), necesita su **año de estreno**, sacado del catálogo o de su nombre (FR-005a), o ninguno.
- **Favorito de canal**: el que ya existe (perfil + canal). No cambia.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Busco "Harry Potter", elijo "Fecha: más antigua primero" y las películas de la saga que ofrece mi proveedor salen en su orden de estreno, sin ninguna fuera de sitio.
- **SC-002**: En una categoría de Películas y otra de Series elijo "Valoración" y, al recorrer los 20 primeros títulos leyendo la valoración de cada tarjeta, cada uno tiene una valoración igual o menor que el anterior, y ninguno sin valoración aparece antes que uno con valoración.
- **SC-003**: Desde cualquier categoría o búsqueda cambio el orden abriendo el desplegable, moviéndome a la opción y pulsando OK (6 pulsaciones del mando como mucho tras llegar al desplegable), y la lista se ve reordenada en menos de 2 segundos, también en la TV LG y en la categoría más grande de mi proveedor.
- **SC-004**: Elijo un orden, cierro MyTv, la vuelvo a abrir con el mismo perfil y las categorías y búsquedas siguen en ese orden. Otro perfil sigue viendo el suyo.
- **SC-005**: En 5 películas y 5 episodios distintos, al pulsar una tecla durante la reproducción, veo arriba a la izquierda el título correcto (con temporada, capítulo y título del episodio en las series), y cuando se ocultan los controles el título desaparece.
- **SC-006**: Añado un canal a favoritos desde su panel en 2 pulsaciones del mando o menos tras seleccionarlo, sin que empiece a reproducirse, y lo veo en "Favoritos" de Canales.
- **SC-007**: Con la app en inglés, todos los textos nuevos aparecen en inglés.

## Assumptions

- **Año de estreno**: sale del catálogo del proveedor o, si no viene, del nombre del título (FR-005a). No se abre la ficha de cada título para conseguirlo. En el plan se comprueba qué envía el proveedor.
- **"Orden de siempre"** se añade como quinta opción del desplegable. Es el orden de partida (decisión de recordar por perfil) y la única forma de volver a él después de haber elegido otro.
- **La preferencia de orden se guarda en el dispositivo**, por perfil. No se sincroniza entre dispositivos, porque no se ha pedido y es lo más simple (Constitución, principio I). Se borra al cerrar sesión, como el resto de datos de la cuenta guardados en el dispositivo, y al eliminar el perfil. Al volver a entrar se ve "Orden de siempre".
- **"Todo"** no tiene categorías propias: en esa pestaña el desplegable aparece en los resultados de la búsqueda general.
- **Valoración**: se usa la que da el proveedor en el catálogo, en su misma escala.
- **Favoritos de canales**: se reutilizan los que ya existen (por perfil y sincronizados con la cuenta MyTv). No se cambian ni su almacenamiento ni la entrada "Favoritos" del menú lateral.
- **Fuera de alcance**: ordenar canales, ordenar Favoritos y Seguir viendo, filtros (por género, año, etc.), cambiar la ficha de película o serie, y mostrar el título fuera de los controles (por ejemplo, unos segundos al empezar).
