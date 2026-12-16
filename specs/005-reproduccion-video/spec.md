# Feature Specification: MyTv – Mejoras en la reproducción de vídeo y en Seguir viendo

**Feature Branch**: `feat/005-reproduccion-video`

**Created**: 2026-12-16

**Status**: Draft

**Input**: Descripción del usuario (resumida): "Pulir lo que sale en la reproducción de vídeo y al volver a verlo una vez abierto. Corregir ciertos parones mínimos que se detectan en la reproducción. Al salir de un vídeo, preguntar si se quiere parar e indicar el minuto. Al abrir un título de Seguir viendo, ir antes a su ficha (en una serie, con la temporada y el capítulo ya seleccionados) y, al reproducir, elegir entre retomarlo o empezar desde el principio. Botón Aceptar en Audio y subtítulos, y recordar la elección. Botón en la ficha para quitar el título de Seguir viendo, con confirmación. En las series, botones 'Ver siguiente capítulo' en los créditos y 'Saltar introducción' en la introducción."

**Decisiones tomadas con el usuario (2026-12-16)**:

- **De dónde sale el momento de la introducción**: de una **base de datos pública de internet**, gratuita y mantenida por su comunidad. Si no tiene el dato de un capítulo, el botón no aparece.
- **Cuándo sale "Ver siguiente capítulo"**: al empezar los créditos, si esa base de datos conoce el momento; si no, **cuando faltan 60 segundos** para el final.
- **Si no se pulsa "Ver siguiente capítulo"**: el capítulo sigue hasta el final y allí sale la cuenta atrás "Siguiente episodio en 10 s", como hoy.
- **Audio y subtítulos en una serie**: lo elegido vale para **toda la serie**, no solo para ese capítulo.
- **Nombre del botón de la ficha**: **"Dejar de ver"**.
- **Ficha de una película a medias**: se mantienen los dos botones. **Continuar** retoma sin preguntar; **Reproducir** muestra el mensaje para elegir.
- **Parones**: son tirones breves (la imagen se congela un momento y sigue), sin un patrón claro, y se notan en la TV y en Windows, tanto en películas y series como en canales en directo.

**Vocabulario**: "capítulo" y "episodio" significan lo mismo. Un título está **a medias** cuando está en Seguir viendo con un minuto guardado.

## Clarifications

### Session 2026-12-16

- Q: Si los controles están a la vista cuando aparece "Saltar introducción" o "Ver siguiente capítulo", ¿qué queda seleccionado para el OK del mando? → A: Con los controles ocultos, el botón sale seleccionado. Con los controles a la vista, sale sin quitar la selección: se llega a él con las flechas y queda seleccionado cuando los controles se ocultan.
- Q: Si se sale de un capítulo cuando ya han empezado los créditos, ¿se da por visto y Seguir viendo pasa al siguiente? → A: Sí, si se sale con "Ver siguiente capítulo" ya en pantalla o pasado el 95 %, lo que ocurra antes. El último capítulo de una serie y las películas siguen solo con el 95 %.
- Q: Si no es seguro qué serie es en la base de datos pública, ¿se usan los datos de la más probable? → A: No. Solo se usan si la coincidencia es segura: el proveedor da un identificador de la serie, o coinciden el nombre y el año, o el nombre coincide y es único. Si hay dudas, se actúa como si no hubiera datos. *(Ajustado en la aclaración siguiente.)*
- Q: ¿Hacen falta las tres formas de identificar la serie? → A: No. Solo se usa el identificador que da el proveedor, que traen el 97 % de sus series. La base de datos pública no permite buscar por nombre, y hacerlo exigiría una segunda base de datos para el 3 % restante. Sin identificador, se actúa como si no hubiera datos.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver vídeo sin tirones (Priority: P1)

Pongo una película, un capítulo o un canal y la imagen va fluida, sin congelarse un momento cada cierto tiempo, en la TV y en el ordenador.

**Why this priority**: afecta a todo lo que se ve en la app, en los dos dispositivos. El resto de mejoras luce poco si la imagen da tirones.

**Independent Test**: ver 30 minutos seguidos de una película y de un canal en cada dispositivo, contar los tirones y comparar con la cuenta hecha antes del cambio.

**Acceptance Scenarios**:

1. **Given** una conexión y un proveedor que funcionan bien, **When** veo 30 minutos seguidos de una película o un capítulo sin tocar nada, **Then** la imagen y el sonido no se congelan.
2. **Given** las mismas condiciones, **When** veo 30 minutos seguidos de un canal en directo, **Then** la imagen y el sonido no se congelan.
3. **Given** un vídeo en reproducción, **When** aparecen o desaparecen los controles o un botón del reproductor, **Then** la imagen no da tirones.
4. **Given** un corte de conexión de verdad, **When** el vídeo no puede seguir, **Then** veo "Reconectando…" y la app reintenta, como hoy.

---

### User Story 2 - Retomar un título desde su ficha (Priority: P1)

Elijo un título de Seguir viendo y llego a su ficha, no directamente al vídeo. Si es una serie, ya están seleccionados la temporada y el capítulo en que me quedé. Al reproducir, elijo entre seguir donde lo dejé o empezar desde el principio.

**Why this priority**: es el cambio principal en la forma de volver a un vídeo, y la ficha es donde se apoya también "Dejar de ver".

**Independent Test**: dejar a medias una película y un capítulo, abrir los dos desde Seguir viendo y reproducirlos con cada una de las dos opciones.

**Acceptance Scenarios**:

1. **Given** una película a medias, **When** la elijo en Seguir viendo (en la fila de inicio o en el menú lateral), **Then** veo su ficha y no empieza a reproducirse.
2. **Given** una serie a medias en la temporada 2, capítulo 5, **When** la elijo en Seguir viendo, **Then** veo su ficha con la temporada 2 abierta y el capítulo 5 seleccionado.
3. **Given** la ficha de una película a medias, **When** pulso Reproducir, **Then** un mensaje me pregunta si quiero retomarla, indicando el minuto, o verla desde el principio.
4. **Given** la ficha de una serie, **When** pulso OK en el capítulo que tengo a medias, **Then** veo el mismo mensaje con el minuto de ese capítulo.
5. **Given** ese mensaje, **When** elijo retomar, **Then** el vídeo empieza en el minuto guardado; **When** elijo desde el principio, **Then** empieza en el minuto 0.
6. **Given** ese mensaje, **When** pulso Atrás, **Then** se cierra, sigo en la ficha y el minuto guardado no cambia.
7. **Given** la ficha de una película a medias, **When** pulso Continuar, **Then** se retoma en el minuto guardado sin preguntar.
8. **Given** una película que no está a medias, o un capítulo distinto del que tengo a medias, **When** lo reproduzco, **Then** empieza desde el principio sin preguntar.

---

### User Story 3 - Confirmar antes de salir del vídeo (Priority: P2)

Estoy viendo una película o un capítulo y pulso Atrás. Antes de salir, la app me pregunta si quiero parar y me dice en qué minuto se queda.

**Why this priority**: evita salir sin querer y deja claro dónde se retomará, pero hoy ya se puede salir y el minuto ya se guarda.

**Independent Test**: salir de una película con cada una de las formas posibles, cancelar una vez y confirmar otra, y comprobar el minuto en la ficha.

**Acceptance Scenarios**:

1. **Given** una película o un capítulo en reproducción, **When** pulso Atrás o Parar en el mando, Esc en el teclado o el botón "← Atrás" de los controles, **Then** el vídeo se pausa y un cuadro me pregunta si quiero dejar de reproducirlo, con el minuto en que se para.
2. **Given** ese cuadro, **When** confirmo, **Then** vuelvo a la pantalla anterior y el título queda en Seguir viendo en ese minuto.
3. **Given** ese cuadro, **When** cancelo o pulso Atrás, **Then** el cuadro se cierra y el vídeo sigue donde estaba. Si ya lo había pausado yo, sigue en pausa.
4. **Given** un canal en directo, **When** pulso Atrás, **Then** salgo directamente, sin preguntas.

---

### User Story 4 - Elegir audio y subtítulos con Aceptar, y que se recuerde (Priority: P2)

Abro Audio y subtítulos, marco lo que quiero y pulso Aceptar: se aplica todo a la vez y la ventana se cierra. Cuando retomo ese título, o paso a otro capítulo de la serie, se mantiene mi elección.

**Why this priority**: ahorra repetir la misma elección en cada capítulo y cada vez que se retoma un vídeo.

**Independent Test**: elegir audio y subtítulos en un capítulo, pulsar Aceptar, salir, retomar y pasar al capítulo siguiente, comprobando el idioma cada vez.

**Acceptance Scenarios**:

1. **Given** la ventana de Audio y subtítulos abierta, **When** marco otro audio u otros subtítulos, **Then** la marca cambia, pero lo que se oye y se ve sigue igual hasta que pulso Aceptar.
2. **Given** que he marcado un audio y unos subtítulos, **When** pulso Aceptar, **Then** se aplican los dos y la ventana se cierra.
3. **Given** que he marcado algo distinto, **When** pulso Atrás en lugar de Aceptar, **Then** la ventana se cierra y no cambia nada.
4. **Given** una película que dejé a medias con audio en inglés y subtítulos en español, **When** la retomo o la empiezo desde el principio, **Then** empieza con audio en inglés y subtítulos en español.
5. **Given** una serie en la que elegí audio y subtítulos, **When** veo cualquier otro capítulo mientras la serie siga en Seguir viendo, **Then** empieza con la misma elección.
6. **Given** que elegí "Desactivados" en los subtítulos, **When** retomo el título, **Then** empieza sin subtítulos.
7. **Given** un capítulo que no tiene el idioma elegido, **When** lo reproduzco, **Then** empieza con el audio o los subtítulos que trae por defecto, sin avisos, y mi elección se conserva para los demás.

---

### User Story 5 - Quitar un título de Seguir viendo (Priority: P2)

Tengo a medias una película o una serie que ya no me interesa. Abro su ficha, pulso "Dejar de ver", confirmo y desaparece de Seguir viendo.

**Why this priority**: hoy no hay ninguna forma de limpiar esa lista sin ver el título hasta el final.

**Independent Test**: dejar a medias una película y una serie, quitarlas desde su ficha y comprobar que ya no están en Seguir viendo en ninguno de los dos dispositivos.

**Acceptance Scenarios**:

1. **Given** un título que está en Seguir viendo, **When** abro su ficha desde cualquier sitio de la app, **Then** veo el botón "Dejar de ver".
2. **Given** un título que no está en Seguir viendo, **When** abro su ficha, **Then** ese botón no aparece.
3. **Given** la ficha de un título a medias, **When** pulso "Dejar de ver", **Then** un cuadro me pide confirmación y avisa de que se borrará el minuto guardado.
4. **Given** ese cuadro, **When** confirmo, **Then** sigo en la ficha, desaparecen "Dejar de ver" y, en una película, también "Continuar", y el título ya no está en Seguir viendo.
5. **Given** ese cuadro, **When** cancelo o pulso Atrás, **Then** no cambia nada.
6. **Given** un título que acabo de quitar, **When** lo reproduzco, **Then** empieza desde el principio, sin preguntar y con el audio y los subtítulos por defecto.

---

### User Story 6 - Pasar al siguiente capítulo en los créditos (Priority: P2)

Cuando empiezan los créditos de un capítulo aparece el botón "Ver siguiente capítulo". Lo pulso y empieza el siguiente al momento.

**Why this priority**: ahorra esperar al final en cada capítulo. Funciona siempre, aunque no se conozca el momento exacto de los créditos.

**Independent Test**: ver el final de un capítulo con capítulo siguiente, pulsar el botón y comprobar que empieza el siguiente.

**Acceptance Scenarios**:

1. **Given** un capítulo con otro después y cuyo inicio de créditos se conoce, **When** empiezan los créditos, **Then** aparece "Ver siguiente capítulo".
2. **Given** un capítulo con otro después y sin ese dato, **When** faltan 60 segundos para el final, **Then** aparece el mismo botón.
3. **Given** el botón en pantalla, **When** pulso OK (o hago clic en él), **Then** empieza el siguiente capítulo desde el principio, el actual se da por visto y Seguir viendo pasa al nuevo.
4. **Given** el botón en pantalla, **When** no lo pulso, **Then** el capítulo sigue y, al terminar, sale "Siguiente episodio en 10 s", como hoy.
5. **Given** el último capítulo de la serie, o una película, **When** llegan los créditos, **Then** no aparece el botón.
6. **Given** el botón en pantalla, **When** salgo del capítulo y confirmo, **Then** el capítulo se da por visto y Seguir viendo pasa al siguiente, sin empezar.

---

### User Story 7 - Saltar la introducción (Priority: P3)

Empieza la introducción de un capítulo y aparece el botón "Saltar introducción". Lo pulso y voy directo a donde empieza el capítulo.

**Why this priority**: es cómodo, pero depende de que la base de datos pública conozca la serie, así que no saldrá en todos los capítulos.

**Independent Test**: reproducir un capítulo cuya introducción se conozca, pulsar el botón y comprobar que se salta; reproducir otro sin datos y comprobar que no sale.

**Acceptance Scenarios**:

1. **Given** un capítulo cuya introducción se conoce, **When** empieza la introducción, **Then** aparece "Saltar introducción".
2. **Given** el botón en pantalla, **When** pulso OK (o hago clic en él), **Then** el vídeo salta al final de la introducción y el botón desaparece.
3. **Given** el botón en pantalla, **When** no lo pulso, **Then** la introducción se ve entera y el botón desaparece al terminar.
4. **Given** un capítulo sin introducción o sin datos, **When** lo veo, **Then** no aparece el botón ni ningún aviso.
5. **Given** una película, **When** la veo, **Then** no aparece el botón.

---

### Edge Cases

**Salir del vídeo**

- **El vídeo aún no ha empezado** (está cargando, o sale "Reconectando…" antes de verse nada): Atrás sale directamente, porque no hay ningún minuto que mostrar. Si había uno guardado, se conserva.
- **Durante "Reconectando…", con el vídeo ya empezado**: Atrás muestra el cuadro con el último minuto visto. Si la reconexión falla con el cuadro abierto, el cuadro se cierra y se muestra el error de siempre.
- **Durante la cuenta atrás "Siguiente episodio en 10 s"**: Atrás la cancela y sale sin preguntar, como hoy.
- **Con la ventana de Audio y subtítulos abierta**: Atrás solo cierra esa ventana.
- **Salgo antes de los 10 primeros segundos**: el cuadro aparece igual, pero el título no entra en Seguir viendo, como hoy.
- **Salgo habiendo visto más del 95 %, o con "Ver siguiente capítulo" en pantalla**: el título se da por visto, aunque el cuadro muestre el minuto.
- **Retrocedo desde los créditos y salgo antes de que vuelvan a empezar**: el capítulo no se da por visto y se guarda el minuto.
- **Cierro la app, apago la TV o pulso el botón de inicio del mando**: no se pregunta nada; el minuto se guarda como hoy o, si ya se mostraba "Ver siguiente capítulo", el capítulo se da por visto.
- **Dejo un cuadro abierto y vuelvo a la app tras 30 minutos fuera**: se elige perfil, como hoy, y el cuadro ya no está.

**Retomar**

- **El siguiente capítulo está en Seguir viendo sin empezar** (terminé el anterior): la ficha lo muestra seleccionado y, al reproducirlo, empieza desde el principio sin preguntar.
- **El capítulo a medias ya no existe en el proveedor**: la ficha se abre por la primera temporada, sin errores.
- **El minuto cambia desde otro dispositivo con la ficha abierta**: el mensaje muestra el último minuto que conozca la app al pulsar Reproducir.
- **Elijo desde el principio y salgo enseguida** (antes de 10 segundos): se conserva el minuto que había guardado.

**Audio y subtítulos**

- **El vídeo no tiene subtítulos o tiene un solo audio**: la ventana lo muestra como hoy y Aceptar la cierra.
- **Las pistas no indican su idioma** (aparecen como "Pista 1", "Pista 2"): se recuerda su posición en la lista.
- **Hay varias pistas del mismo idioma**: se usa la que esté en la misma posición que la elegida entre las de ese idioma; si no existe, la primera de ese idioma.

**Botones del reproductor**

- **El botón aparece mientras uso los controles**: la selección no se mueve, así que OK sigue pulsando el control en el que estaba.
- **Quiero pausar con el botón seleccionado**: uso la tecla de pausa del mando, o muestro antes los controles con una flecha.
- **Retrocedo hasta la introducción o los créditos**: el botón vuelve a aparecer.
- **Avanzo más allá del final de la introducción**: el botón desaparece.
- **Los datos no encajan con mi vídeo** (por ejemplo, caen fuera de su duración): se descartan. No sale "Saltar introducción", y "Ver siguiente capítulo" sale a falta de 60 segundos.
- **El proveedor no da el identificador de la serie**: se actúa como si no hubiera datos.
- **La base de datos pública no responde o no hay conexión con ella**: el vídeo empieza con normalidad, sin avisos, y se actúa como si no hubiera datos.
- **No se conoce la duración del capítulo ni el inicio de sus créditos**: no sale el botón y queda la cuenta atrás al terminar.
- **El capítulo siguiente está en otra temporada**: cuenta como siguiente, igual que hoy.

## Requirements *(mandatory)*

### Functional Requirements

**Fluidez**

- **FR-001**: La app DEBE reproducir películas, episodios y canales en directo sin congelar la imagen ni el sonido, en la TV y en Windows, mientras la conexión y el proveedor entreguen el vídeo con normalidad.
- **FR-002**: Ninguna tarea de la propia app durante la reproducción (guardar el minuto, sincronizar, mostrar controles o botones) DEBE interrumpir la imagen o el sonido.
- **FR-003**: La corrección de los tirones NO DEBE retrasar el comienzo de un vídeo ni el cambio de canal más de 2 segundos respecto a hoy, ni quitar el aviso "Reconectando…" y sus reintentos cuando hay un corte real.

**Salir de la reproducción**

- **FR-004**: Al salir de una película o un episodio que ya ha empezado, la app DEBE pausarlo y pedir confirmación, indicando el minuto en que se para con el mismo formato que el tiempo de los controles. Se aplica a todas las formas de salir desde el reproductor (Atrás, Parar, Esc y el botón "← Atrás").
- **FR-005**: Al confirmar, la app DEBE guardar el minuto mostrado, salvo que el título se dé por visto (FR-020a) o que el minuto no llegue a los 10 segundos, como hoy, y volver a la pantalla anterior. Al cancelar o pulsar Atrás, DEBE cerrar el cuadro y dejar el vídeo como estaba, en marcha o en pausa.
- **FR-006**: Los canales en directo NO DEBEN pedir confirmación al salir.

**Retomar desde la ficha**

- **FR-007**: Al elegir un título de Seguir viendo, en la pantalla de inicio o en el menú lateral, la app DEBE abrir su ficha en lugar de reproducirlo.
- **FR-008**: La ficha de una serie que está en Seguir viendo DEBE abrirse con la temporada y el episodio en que se quedó el usuario ya seleccionados.
- **FR-009**: Al pulsar Reproducir en una película a medias, o elegir el episodio a medias de una serie, la app DEBE preguntar si se quiere retomar, indicando el minuto, o ver desde el principio. Atrás cierra el mensaje sin reproducir. Se aplica siempre, se haya llegado a la ficha desde donde se haya llegado.
- **FR-010**: En la ficha de una película a medias, el botón Continuar DEBE mantenerse y retomarla sin preguntar.
- **FR-011**: Lo que no esté a medias DEBE reproducirse desde el principio sin preguntar.

**Audio y subtítulos**

- **FR-012**: La ventana de Audio y subtítulos DEBE tener un botón Aceptar. Marcar una opción no cambia nada hasta pulsarlo; al pulsarlo se aplican a la vez el audio y los subtítulos marcados y se cierra la ventana. Atrás la cierra sin aplicar nada. Vale también para los canales en directo.
- **FR-013**: La app DEBE recordar el audio y los subtítulos aceptados (incluido "Desactivados") de cada película y cada serie mientras estén en Seguir viendo, y aplicarlos al volver a reproducirlos. En una serie valen para todos sus episodios.
- **FR-014**: Si un vídeo no tiene el audio o los subtítulos recordados, DEBE empezar con los suyos por defecto, sin avisos y sin olvidar la elección.
- **FR-015**: La elección DEBE pertenecer al perfil en uso, sincronizarse entre dispositivos igual que Seguir viendo y borrarse cuando el título sale de esa lista. La de los canales en directo no se recuerda.

**Dejar de ver**

- **FR-016**: La ficha de una película o serie DEBE mostrar el botón "Dejar de ver" solo cuando ese título esté en Seguir viendo del perfil en uso.
- **FR-017**: "Dejar de ver" DEBE pedir confirmación y avisar de que se borra el minuto guardado. Al confirmar, DEBE quitar el título de Seguir viendo y borrar su minuto y su elección de audio y subtítulos, en todos los dispositivos. En una serie se quita la serie entera. Los Favoritos no cambian.

**Siguiente capítulo**

- **FR-018**: En los episodios que tienen uno siguiente, la app DEBE mostrar el botón "Ver siguiente capítulo" desde que empiezan los créditos o, si no se sabe cuándo empiezan, desde que faltan 60 segundos para el final.
- **FR-019**: Al pulsarlo, la app DEBE reproducir al momento el siguiente episodio desde el principio, sin confirmación ni cuenta atrás, dar por visto el actual y dejar el nuevo en Seguir viendo.
- **FR-020**: Si no se pulsa, al terminar el episodio DEBE mostrarse la cuenta atrás "Siguiente episodio en 10 s", como hoy.
- **FR-020a**: Si el usuario deja un episodio, de cualquier forma, en un punto en el que se muestra "Ver siguiente capítulo", la app DEBE darlo por visto y dejar el siguiente en Seguir viendo, sin empezar. Además se mantiene la regla actual del 95 %, que es la única que se aplica a las películas y al último episodio de una serie.

**Saltar introducción**

- **FR-021**: En los episodios cuya introducción se conoce, la app DEBE mostrar el botón "Saltar introducción" mientras dura. Al pulsarlo, el vídeo DEBE continuar en el punto donde termina.
- **FR-022**: Si no se conoce la introducción, el botón NO DEBE aparecer, ni tampoco ningún aviso.

**Datos de introducción y créditos**

- **FR-023**: La app DEBE obtener los momentos de introducción y créditos de una base de datos pública de internet. Consultarla NO DEBE retrasar el comienzo del vídeo y, si falla o no tiene datos, la reproducción DEBE seguir con normalidad.
- **FR-023a**: La app DEBE identificar la serie solo por el identificador que dé el proveedor, nunca por su nombre. Si el proveedor no lo da, DEBE actuar como si no hubiera datos.
- **FR-024**: A esa base de datos solo DEBE enviarse lo necesario para identificar el episodio (identificador de la serie, temporada y número). NUNCA los datos de la cuenta MAIN, del perfil ni de la IPTV, ni direcciones de reproducción.

**Manejo, idioma y plataformas**

- **FR-025**: Los botones "Ver siguiente capítulo" y "Saltar introducción" DEBEN aparecer aunque los controles estén ocultos, y sin tapar los subtítulos ni la barra de progreso. Con los controles ocultos DEBEN estar ya seleccionados, para poder pulsarlos con un solo OK (que en ese caso no pausa el vídeo). Con los controles a la vista NO DEBEN quitar la selección al elemento que la tenga: se llega a ellos con las flechas y quedan seleccionados cuando los controles se ocultan. Las demás teclas hacen lo mismo que hoy.
- **FR-026**: Todo lo nuevo DEBE funcionar en la TV y en Windows, y poder usarse por completo con el mando (flechas, OK y Atrás) y con ratón y teclado.
- **FR-027**: Todos los textos nuevos DEBEN existir en español de España y en inglés.

### Qué cambia respecto a specs anteriores

| Spec anterior | Antes | Con esta spec |
|---|---|---|
| 001, historia 2 (escenario 7) | Al pulsar Atrás durante una reproducción, se detiene y se vuelve a la pantalla anterior. | En películas y episodios se pide antes confirmación (FR-004 y FR-005). En los canales, igual que hoy (FR-006). |
| 001, historia 6 (escenario 2), y 003, FR-026 | Al elegir un título de Seguir viendo se reproduce desde el punto guardado. | Se abre su ficha, y desde ella se retoma o se empieza de nuevo (FR-007 a FR-009). |
| 003, historia 3 (Todo → Seguir viendo) | Al elegir un título se reproduce desde donde se dejó. | Igual que el anterior: se abre su ficha. |
| 001, menú de audio y subtítulos | Cada opción se aplica al marcarla. | Se aplica al pulsar Aceptar (FR-012). |
| 001, SC-006 | Cambiar el audio o los subtítulos lleva 4 pulsaciones como máximo. | Con Aceptar son 6 como máximo por la opción contigua (7 si se cambian los dos), y la reproducción sigue en el mismo punto. |
| 001, FR-022b | Al siguiente episodio se pasa con la cuenta atrás del final. | La cuenta atrás se mantiene y se añade el botón en los créditos (FR-018 a FR-020). |
| 001, FR-025 | Un episodio se da por visto al pasar del 95 %. | También si se deja cuando ya se muestra "Ver siguiente capítulo" (FR-020a). |
| 004, historia 3 (escenario 3) | Al abrir en otro dispositivo un título de Seguir viendo, continúa donde se dejó. | Se abre su ficha, y desde ella se retoma en ese punto (FR-007 a FR-010). |
| 004, FR-033 | El servicio de cuentas guarda las listas con el minuto de cada título. | Guarda también el audio y los subtítulos elegidos (FR-015). |

El resto de las specs 001 a 004 sigue igual.

### Key Entities *(include if feature involves data)*

- **Progreso de visionado (Seguir viendo)**: ya existe. Minuto en que se dejó una película o el episodio de una serie. Pertenece a un perfil. Ahora incluye también la elección de audio y subtítulos.
- **Elección de audio y subtítulos**: idioma y posición del audio y de los subtítulos aceptados, o "Desactivados". Una por película o por serie; desaparece con el progreso al que pertenece.
- **Momentos de un episodio**: inicio y fin de la introducción e inicio de los créditos, si se conocen. Vienen de la base de datos pública y no son datos del usuario.

## Success Criteria *(mandatory)*

Todos se comprueban usando la app, sin herramientas técnicas.

### Measurable Outcomes

- **SC-001**: Antes de cambiar nada, veo 30 minutos de una película y 30 de un canal en la TV y en Windows, y apunto los tirones de cada prueba. Después del cambio repito las cuatro con el mismo contenido y cuento como máximo 1 tirón en cada una. Si una prueba no lo cumple, pongo ese contenido en otro reproductor del mismo dispositivo: si allí también da tirones, vienen del proveedor o de la conexión.
- **SC-002**: Elijo 5 títulos de Seguir viendo, entre películas y series, y en los 5 llego a la ficha. En las series, la temporada y el capítulo en que me quedé ya están seleccionados.
- **SC-003**: Desde la ficha de un título a medias retomo el vídeo a menos de 10 segundos del minuto que indica el mensaje, y empiezo desde el minuto 0 si elijo el principio.
- **SC-004**: Salgo de una película con Atrás, Parar y el botón de los controles, y las tres veces veo el cuadro con el minuto. Al confirmar, la ficha ofrece retomar en ese mismo minuto, con 10 segundos de diferencia como máximo.
- **SC-005**: En un capítulo elijo otro audio y otros subtítulos, pulso Aceptar, salgo, lo retomo y paso al capítulo siguiente: las tres veces suena y se lee lo elegido, sin volver a abrir la ventana.
- **SC-006**: Marco otro audio y pulso Atrás: sigue sonando el de antes. Cambiar el audio o los subtítulos por la opción contigua y pulsar Aceptar me lleva 6 pulsaciones como máximo desde que se abre la ventana (7 si cambio los dos), y el vídeo sigue en el mismo punto.
- **SC-007**: Pulso "Dejar de ver" en una película y en una serie y confirmo: desaparecen de Seguir viendo al momento y, la siguiente vez que abro la app en el otro dispositivo, tampoco están allí.
- **SC-008**: En 5 capítulos que tienen otro después, el botón "Ver siguiente capítulo" aparece siempre antes del final y, al pulsarlo, el siguiente empieza en menos de 10 segundos.
- **SC-009**: En 5 capítulos en los que aparece "Saltar introducción", al pulsarlo en al menos 4 el vídeo queda a menos de 5 segundos del final real de la introducción.
- **SC-010**: En un capítulo en el que no aparece "Saltar introducción", el vídeo empieza igual de rápido y no veo ningún error.
- **SC-011**: Hago todo lo anterior en la TV usando solo el mando y siempre veo qué elemento está seleccionado. Al cambiar el idioma a inglés no queda ningún texto nuevo en español.

## Assumptions

- **Causa de los tirones**: todavía no se conoce. Como pasan en los dos dispositivos y con todo tipo de contenido, la causa puede ser común a la app, o estar en el proveedor o la conexión. El primer paso del plan es averiguarla. La app no puede arreglar un vídeo que el proveedor entrega con cortes.
- **Base de datos de introducciones y créditos**: existe al menos una candidata gratuita (TheIntroDB). El plan debe comprobar, con el proveedor real del usuario, que las series se pueden identificar en ella y cuántas de las que ve están incluidas. Si no fuera viable, se avisa al usuario antes de construir la historia 7; la historia 6 sigue funcionando a falta de 60 segundos.
- **Cobertura desigual**: es normal que muchos capítulos no tengan "Saltar introducción", sobre todo en series poco conocidas o españolas.
- **Selección inicial en los cuadros**: en el de salir, el botón de salir (no se pierde nada, el minuto se guarda); en el de retomar, la opción de retomar; en "Dejar de ver", Cancelar, porque borra datos.
- **El vídeo sigue en marcha** mientras la ventana de Audio y subtítulos está abierta, como hoy.
- **Un capítulo a medias por serie**: como hoy, de cada serie solo se recuerda el último capítulo visto.
- **Texto "Siguiente episodio en 10 s"**: no cambia, aunque los botones nuevos digan "capítulo", como pidió el usuario.
- **La TV puede ofrecer menos pistas** de audio o subtítulos que Windows para el mismo vídeo. En ese caso se aplica FR-014.
- **Fuera de alcance** (se anota para futuras specs si se quiere): saltar la introducción en películas, buscar por su nombre los datos de las series sin identificador, saltar el resumen de capítulos anteriores, marcar introducciones a mano o enviarlas a la base de datos, saltar siempre de forma automática, quitar varios títulos de Seguir viendo a la vez, un idioma de audio y subtítulos preferido para toda la app y recordar el de los canales.
