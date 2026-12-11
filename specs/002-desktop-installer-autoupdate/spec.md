# Feature Specification: MyTv – Instalador de escritorio y actualización automática al iniciar

**Feature Branch**: `002-desktop-installer-autoupdate` (sin rama propia por ahora; se trabaja sobre `master`)

**Created**: 2026-12-09

**Status**: Draft

**Input**: Descripción del usuario: "Quiero crear un instalador para la aplicación de escritorio y que al entrar en la aplicación compruebe si la versión es la misma que tengo en el repositorio. Si es distinta, que actualice la aplicación. El usuario instala la aplicación en el ordenador con su logo en el escritorio, que sea una TV. Al iniciar la aplicación, si hay alguna actualización pendiente, que la haga. Si no hay actualización o falla la descarga, se queda con la versión anterior. De momento no vamos a generar el instalador para la TV."

**Decisiones tomadas con el usuario (2026-12-09)**:

- **Qué es una "versión nueva"**: solo la que el responsable del proyecto **publica a propósito** con su número de versión (por ejemplo, 1.1.0). Los cambios del día a día en el repositorio no llegan a los usuarios hasta que se publica una versión.
- **Dónde se publican las versiones**: en el **repositorio público** del proyecto. La app consulta las versiones sin claves ni credenciales.
- **Cómo se actualiza**: de forma **automática al abrir la app**, con una pantalla de progreso. Al terminar, la app se reinicia sola ya actualizada. No se pregunta al usuario, pero puede pulsar "Omitir" para entrar con la versión actual (ver Clarifications).
- **Icono**: se usa el **logo de MyTv que aporta el usuario** (televisor azul claro con un botón de reproducir amarillo sobre un cuadrado azul oscuro redondeado), guardado en [assets/logo/](../../assets/logo/). Se usa en el escritorio, en el menú Inicio, en el instalador y en la propia ventana de la app. (Sustituye a la decisión inicial de diseñar un icono propio; ver Clarifications, sesión 2026-12-11.)

## Clarifications

### Session 2026-12-09

- Q: Mientras se descarga una versión nueva al abrir la app, ¿puede el usuario saltarse la actualización para entrar ya con la versión que tiene? → A: Sí. La pantalla de actualización tiene un botón "Omitir" que cancela la descarga, abre la versión actual y vuelve a intentar la actualización en el siguiente inicio.
- Q: Cuando la app se actualiza sola, ¿debe aparecer la ventana del instalador de Windows con sus pasos, o todo ocurre sin que se vea nada más que la pantalla "Actualizando…" de MyTv? → A: Actualización silenciosa. Solo se ve la pantalla "Actualizando…" de MyTv; la app se cierra y se vuelve a abrir sola sin mostrar el instalador.
- Q: La primera vez que se instala MyTv a mano, ¿el instalador debe ser casi automático o un asistente con varios pasos en el que se elige dónde instalarla? → A: Asistente con pasos: idioma, carpeta de instalación elegible, confirmación y "Finalizar" con la casilla "Abrir MyTv".
- Q: Al desinstalar MyTv, ¿qué debe pasar con los datos guardados en el ordenador (cuenta del proveedor, Mi lista, Seguir viendo y preferencias)? → A: El desinstalador pregunta "¿Borrar también tus datos (cuenta, Mi lista, Seguir viendo y preferencias)?", con "No" por defecto.
- Q: Al publicar una versión nueva, ¿quién genera el instalador de Windows y lo sube a la página de versiones del repositorio? → A: El responsable, desde su ordenador: cambia el número de versión, genera el instalador con un comando y lo publica siguiendo la guía. La clave para publicar está solo en su ordenador, nunca en el repositorio.

### Session 2026-12-11

- Q: ¿Qué icono se usa: uno diseñado para la feature o el logo propio del usuario? → A: El logo propio del usuario, que lo ha aportado en SVG y en PNG de 16, 32, 48, 64, 128, 256, 512 y 1024 px, además de dos logotipos horizontales (fondo claro y fondo oscuro). Todo está en `assets/logo/`. Los logotipos horizontales se guardan para usos futuros y no forman parte de esta feature.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Instalar MyTv en Windows y abrirla desde el escritorio (Priority: P1)

Descargo el instalador de MyTv de la página de versiones publicadas del proyecto y lo ejecuto. Un asistente me guía paso a paso: elijo el idioma (español o inglés), puedo cambiar la carpeta de instalación o dejar la que propone, confirmo y pulso "Finalizar", con la casilla "Abrir MyTv" marcada. No me pide permisos de administrador. Al terminar tengo en el escritorio un acceso directo llamado "MyTv" con un icono de televisor, y otro en el menú Inicio. Hago doble clic en el icono y la app se abre.

**Why this priority**: sin una app instalada no hay nada que actualizar. Es lo mínimo que aporta valor por sí solo: poder instalar MyTv y abrirla como cualquier otro programa.

**Independent Test**: en un ordenador con Windows sin MyTv, descargar el instalador de la última versión publicada, ejecutarlo y abrir la app desde el icono del escritorio.

**Acceptance Scenarios**:

1. **Given** un ordenador con Windows 10/11 sin MyTv, **When** ejecuto el instalador y sigo sus pasos, **Then** la instalación termina sin pedir permisos de administrador y aparece en el escritorio un acceso directo "MyTv" con icono de televisor.
2. **Given** MyTv recién instalada, **When** hago doble clic en el icono del escritorio, **Then** se abre la app con el mismo icono de televisor en la ventana y en la barra de tareas.
3. **Given** MyTv recién instalada, **When** abro el menú Inicio y busco "MyTv", **Then** aparece la app con su icono y se puede abrir desde ahí.
4. **Given** que inicio el instalador, **When** elijo el idioma, **Then** puedo elegir entre español (por defecto) e inglés, y todos los textos del instalador se muestran en el idioma elegido.
5. **Given** el asistente de instalación, **When** cambio la carpeta propuesta por otra de mi elección, **Then** MyTv se instala en esa carpeta y funciona igual.
6. **Given** el último paso del asistente con la casilla "Abrir MyTv" marcada, **When** pulso "Finalizar", **Then** MyTv se abre. Si desmarco la casilla, el asistente se cierra sin abrirla.
7. **Given** MyTv instalada, **When** la desinstalo desde la configuración de Windows ("Aplicaciones instaladas"), **Then** desaparecen la app, el acceso directo del escritorio y el del menú Inicio.
8. **Given** que desinstalo MyTv, **When** el desinstalador pregunta "¿Borrar también tus datos (cuenta, Mi lista, Seguir viendo y preferencias)?" y dejo la respuesta por defecto ("No"), **Then** al reinstalar la app sigo con la sesión iniciada y conservo Mi lista, Seguir viendo y las preferencias.
9. **Given** que desinstalo MyTv, **When** respondo "Sí" a esa pregunta, **Then** al reinstalar la app empieza de cero: pide los datos de acceso y Mi lista y Seguir viendo están vacíos.

---

### User Story 2 - Actualizar automáticamente a la versión nueva al abrir la app (Priority: P1)

Tengo MyTv instalada. El responsable del proyecto ha publicado una versión más moderna. Abro la app desde el escritorio y, antes de la pantalla habitual, veo "Actualizando a la versión X…" con una barra de progreso. Cuando termina, la app se cierra y se vuelve a abrir sola, ya en la versión nueva. Sigo teniendo mi sesión, Mi lista, Seguir viendo y mi idioma como antes. Si no hay versión nueva, la app arranca como siempre sin que yo note nada.

**Why this priority**: es el objetivo principal de la feature. Evita tener que descargar e instalar cada versión a mano.

**Independent Test**: con la versión 1.0.0 instalada y la versión 1.1.0 publicada, abrir la app y comprobar que se actualiza sola y que en Ajustes aparece la versión 1.1.0.

**Acceptance Scenarios**:

1. **Given** la versión 1.0.0 instalada y la versión 1.1.0 publicada, **When** abro la app, **Then** veo la pantalla "Actualizando a la versión 1.1.0…" con el progreso de la descarga.
2. **Given** que la actualización ha terminado de descargarse, **When** se completa, **Then** la app se reinicia sola sin que aparezca ninguna ventana del instalador y, al abrir Ajustes, veo "Versión 1.1.0".
3. **Given** que la app se ha actualizado, **When** entra en la versión nueva, **Then** sigo con la sesión iniciada y conservo Mi lista, Seguir viendo y el idioma elegido.
4. **Given** la versión instalada es la misma que la última publicada, **When** abro la app, **Then** no aparece ninguna pantalla de actualización y la app arranca con normalidad.
5. **Given** la versión 1.0.0 instalada y publicadas la 1.1.0 y la 1.2.0, **When** abro la app, **Then** se actualiza directamente a la 1.2.0, sin pasar por la 1.1.0.
6. **Given** la app en inglés, **When** se actualiza, **Then** la pantalla de actualización y sus mensajes se muestran en inglés.
7. **Given** la pantalla "Actualizando a la versión 1.1.0…", **When** pulso "Omitir", **Then** se cancela la descarga, la app se abre con la versión 1.0.0 sin mostrar ningún aviso de error y, la próxima vez que la abra, vuelve a intentar la actualización.

---

### User Story 3 - Seguir usando la versión actual si la actualización no es posible (Priority: P1)

Abro la app sin conexión a internet, o la descarga de la versión nueva se corta a medias. La app no se queda bloqueada ni rota: arranca con la versión que ya tenía. Si la descarga había empezado y falló, veo un aviso breve: "No se ha podido actualizar. Se abrirá la versión actual." La próxima vez que abra la app lo volverá a intentar.

**Why this priority**: una actualización fallida nunca puede dejarme sin poder ver la tele. Es tan crítica como la propia actualización (CL1 del usuario).

**Independent Test**: con una versión nueva publicada, desconectar internet (o cortarlo durante la descarga), abrir la app y comprobar que arranca con la versión anterior y todos los datos intactos.

**Acceptance Scenarios**:

1. **Given** que el ordenador no tiene conexión a internet, **When** abro la app, **Then** arranca con la versión instalada en un máximo de 10 segundos de espera adicional y sin mensajes de error.
2. **Given** que la descarga de la versión nueva ha empezado, **When** se corta la conexión, **Then** veo el aviso "No se ha podido actualizar. Se abrirá la versión actual." y la app arranca con la versión anterior.
3. **Given** que una actualización falló, **When** vuelvo a abrir la app con conexión, **Then** se vuelve a intentar la actualización.
4. **Given** que cierro la ventana durante la descarga, **When** vuelvo a abrir la app, **Then** la versión instalada sigue funcionando y la actualización se vuelve a intentar.

---

### User Story 4 - Publicar una versión nueva (Priority: P2)

Como responsable del proyecto, cuando quiero que los usuarios reciban cambios, publico una versión nueva desde mi ordenador: cambio el número de versión a uno mayor que el anterior, genero el instalador de Windows con un comando y lo publico en la página de versiones del repositorio. Sigo una guía escrita paso a paso, para no olvidar nada.

**Why this priority**: sin versiones publicadas no hay nada a lo que actualizar. Tiene P2 porque solo la hace el responsable y no afecta al uso diario.

**Independent Test**: siguiendo la guía, publicar la versión 1.1.0 y comprobar que aparece en la página de versiones del repositorio con su instalador descargable.

**Acceptance Scenarios**:

1. **Given** cambios listos para entregar, **When** sigo la guía de publicación, **Then** aparece una versión nueva en la página de versiones del repositorio con su número y el instalador de Windows descargable.
2. **Given** la versión nueva publicada, **When** un usuario con una versión anterior abre la app, **Then** recibe la actualización (User Story 2).

---

### Edge Cases

- **Versión publicada más antigua que la instalada** (por ejemplo, se publicó por error): la app NO vuelve atrás y arranca con la versión instalada.
- **Versión publicada sin instalador de Windows** (por ejemplo, una versión solo para TV en el futuro): se trata como si no hubiera actualización.
- **La comprobación tarda demasiado** (conexión muy lenta o página de versiones sin responder): pasados 10 segundos, la app deja de esperar y arranca con la versión instalada.
- **Descarga incompleta o dañada**: no se instala nunca. La app arranca con la versión anterior y lo vuelve a intentar en el siguiente inicio.
- **Instalar encima de una versión ya instalada** (con el instalador a mano): se sustituye la versión y se conservan la sesión, Mi lista, Seguir viendo y las preferencias.
- **Carpeta de instalación protegida** (el usuario elige una carpeta en la que no puede escribir sin permisos de administrador): el asistente avisa de que no se puede instalar ahí y pide elegir otra o volver a la propuesta por defecto.
- **Aviso de seguridad de Windows al instalar** (por ser un instalador sin firma comercial): la guía de instalación explica cómo continuar.
- **Abrir la app por segunda vez mientras se actualiza**: no se lanza una segunda actualización. Se muestra la ventana que ya está abierta.
- **La instalación silenciosa falla a mitad** (por ejemplo, un antivirus bloquea un fichero o el disco se llena), con la app ya cerrada: la app no puede mostrar ningún aviso. Si después MyTv no se abre, basta con descargar el instalador de la última versión e instalarlo encima: se conservan la sesión, Mi lista, Seguir viendo y las preferencias (FR-007). La guía de instalación lo explica.

## Requirements *(mandatory)*

### Functional Requirements

**Instalación**

- **FR-001**: El proyecto DEBE ofrecer un instalador de MyTv para Windows 10/11 que se pueda descargar desde la página de versiones publicadas del repositorio.
- **FR-002**: El instalador DEBE instalar la app para el usuario actual sin pedir permisos de administrador.
- **FR-025**: El instalador DEBE ser un asistente con estos pasos: elegir idioma, elegir la carpeta de instalación, confirmar y "Finalizar". La carpeta propuesta por defecto NO DEBE requerir permisos de administrador. El último paso DEBE incluir la casilla "Abrir MyTv", marcada por defecto, que abre la app al pulsar "Finalizar".
- **FR-026**: Las actualizaciones automáticas DEBEN instalar la versión nueva en la misma carpeta que eligió el usuario al instalar.
- **FR-003**: Al terminar la instalación DEBEN existir un acceso directo "MyTv" en el escritorio y otro en el menú Inicio, ambos con el icono de televisor de MyTv.
- **FR-004**: La ventana de la app y su botón en la barra de tareas DEBEN mostrar el mismo icono de televisor.
- **FR-029**: El icono de televisor de MyTv (FR-003, FR-004 y el del instalador y desinstalador) DEBE ser el logo del usuario guardado en `assets/logo/`, usando la versión dibujada para cada tamaño (16 a 256 px) para que se vea nítido también en tamaño pequeño.
- **FR-005**: El instalador DEBE mostrarse en español por defecto y permitir elegir inglés. Todos sus textos DEBEN existir en ambos idiomas.
- **FR-006**: La app DEBE poder desinstalarse desde la configuración de Windows. Al desinstalarla desaparecen la app y sus accesos directos.
- **FR-027**: Al desinstalar, el desinstalador DEBE preguntar "¿Borrar también tus datos (cuenta, Mi lista, Seguir viendo y preferencias)?", con "No" como respuesta por defecto y en el idioma elegido al instalar (español o inglés). Con "No" los datos se conservan para una futura reinstalación; con "Sí" se borran del ordenador por completo, incluidos el servidor, el usuario y la contraseña del proveedor. Las actualizaciones automáticas NUNCA hacen esta pregunta ni borran datos.
- **FR-007**: Instalar una versión encima de otra (a mano o por actualización) DEBE conservar la sesión, Mi lista, Seguir viendo y las preferencias del usuario.

**Comprobación y actualización al iniciar**

- **FR-008**: Cada vez que se abre, antes de mostrar su pantalla habitual, la app DEBE consultar cuál es la última versión publicada en el repositorio público del proyecto.
- **FR-009**: Solo se considera "versión nueva" una versión publicada con un número mayor que el de la instalada y que incluya instalador de Windows. Si la versión publicada es igual o menor, la app arranca con normalidad sin mostrar nada.
- **FR-010**: Si hay versión nueva, la app DEBE descargarla e instalarla automáticamente, sin preguntar. Durante el proceso DEBE mostrar una pantalla con el texto "Actualizando a la versión X…" y el progreso.
- **FR-011**: Si hay varias versiones nuevas, la app DEBE actualizarse directamente a la más reciente.
- **FR-012**: Al terminar la actualización, la app DEBE reiniciarse sola y abrirse ya en la versión nueva, sin que el usuario tenga que hacer nada. Durante todo el proceso solo se ve la pantalla "Actualizando…" de MyTv: no aparece ninguna ventana ni paso del instalador.
- **FR-013**: La app DEBE instalar una versión descargada solo si la descarga está completa e intacta.
- **FR-014**: La app DEBE descargar las versiones únicamente de la página de versiones publicadas del repositorio oficial del proyecto, sin usar claves, contraseñas ni otros secretos. Como única excepción, para pruebas, puede leerlas de un servidor en el propio ordenador (`localhost`); nunca de otra dirección.
- **FR-015**: La comprobación de versión se hace solo al abrir la app, no mientras se está usando.
- **FR-024**: Mientras se descarga la versión nueva, la pantalla de actualización DEBE ofrecer un botón "Omitir". Al pulsarlo se cancela la descarga, se mantiene intacta la versión instalada, la app arranca con esa versión sin mostrar aviso de error y la actualización se vuelve a intentar en el siguiente inicio.

**Fallos**

- **FR-016**: Si no hay conexión o la comprobación no responde en 10 segundos, la app DEBE arrancar con la versión instalada sin mostrar errores.
- **FR-017**: Si la descarga de la versión nueva falla, o no se puede lanzar su instalación, la app DEBE mantener intacta la versión instalada, mostrar el aviso "No se ha podido actualizar. Se abrirá la versión actual." y arrancar con esa versión.
- **FR-018**: Tras un fallo, la app DEBE volver a intentar la actualización la siguiente vez que se abra.
- **FR-019**: Si se abre la app mientras ya se está actualizando, NO DEBE empezar una segunda actualización. Se muestra la ventana existente.

**Idioma y visibilidad de la versión**

- **FR-020**: La pantalla de actualización y sus avisos DEBEN mostrarse en el idioma elegido en la app (español por defecto, o inglés).
- **FR-021**: La app DEBE mostrar en Ajustes su número de versión instalada (por ejemplo, "Versión 1.1.0"), para que el usuario pueda comprobar que se ha actualizado.

**Publicación y documentación**

- **FR-022**: El proyecto DEBE incluir una guía en español para el responsable, que explique paso a paso cómo publicar una versión nueva desde su ordenador: cambiar el número de versión, generar el instalador de Windows con un comando y publicarlo en la página de versiones del repositorio.
- **FR-028**: La clave que permite publicar versiones en el repositorio DEBE estar solo en el ordenador del responsable. NUNCA se guarda en el código ni en el repositorio (Principio V).
- **FR-023**: La guía de instalación en Windows (ya prevista en la spec 001, FR-032) DEBE explicar cómo descargar el instalador, cómo instalar y cómo continuar si Windows muestra un aviso de seguridad. La guía DEBE existir en español y en inglés (Principio II).

### Key Entities *(include if feature involves data)*

- **Versión publicada**: entrega de MyTv que el responsable publica a propósito en el repositorio. Tiene un número de versión (mayor.menor.parche, por ejemplo 1.1.0), una fecha y el instalador de Windows.
- **Versión instalada**: número de versión de la app que hay en el ordenador del usuario. Se compara con la última versión publicada al abrir la app.
- **Datos del usuario**: sesión (incluidos el servidor, el usuario y la contraseña del proveedor), Mi lista, Seguir viendo y preferencias (spec 001). Se conservan en cualquier instalación o actualización. Solo se borran si el usuario lo pide al desinstalar (FR-027).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Una persona sin conocimientos técnicos, siguiendo la guía, instala MyTv en Windows en menos de 5 minutos y la abre con doble clic en el icono de televisor del escritorio.
- **SC-002**: Con una versión nueva publicada, abro la app y veo "Actualizando a la versión X…". Sin pulsar nada más, en menos de 3 minutos (con una conexión doméstica normal) la app está abierta y en Ajustes aparece el número de la versión nueva.
- **SC-003**: Cuando no hay versión nueva y hay una conexión doméstica normal, la app llega a su pantalla habitual sin ninguna pantalla de actualización y con no más de 3 segundos de espera adicional respecto a la versión anterior a esta feature. Sin conexión, o si la página de versiones no responde, la espera adicional nunca pasa de 10 segundos (FR-016).
- **SC-004**: En el 100 % de las pruebas sin conexión o con la descarga cortada a medias, la app se abre con la versión anterior y se puede ver contenido con normalidad.
- **SC-005**: Tras actualizar, en el 100 % de los casos sigo con la sesión iniciada y veo la misma Mi lista, el mismo Seguir viendo y el mismo idioma que antes.
- **SC-006**: Con la app en inglés, todos los textos de la pantalla de actualización y de sus avisos se ven en inglés. Con el instalador en inglés, todos los textos del instalador se ven en inglés.

## Assumptions

- Las versiones se numeran como mayor.menor.parche (1.0.0, 1.1.0…). La versión actual de la app de escritorio es la 1.0.0 (la que figura hoy en el proyecto). Las versiones nuevas serán 1.1.0, 1.2.0, etc.
- El repositorio del proyecto es público, así que la app consulta y descarga las versiones sin credenciales (Principio V de la constitución).
- El instalador no lleva una firma comercial de pago. Windows puede mostrar un aviso de seguridad la primera vez y la guía explica cómo continuar (Principio I: no se añade un coste ni un trámite que hoy no hace falta).
- Mostrar el número de versión en Ajustes (FR-021) se incluye porque hace falta para comprobar la actualización usando solo la app (Principio IV).
- El tiempo máximo de espera de la comprobación (10 segundos) es un valor por defecto razonable para no retrasar el arranque cuando la conexión falla.
- El usuario de la app y el responsable que publica las versiones pueden ser la misma persona (uso personal).

### Fuera de alcance

- Instalador y actualización automática para la TV LG (webOS).
- Preguntar al usuario antes de actualizar, elegir una fecha u hora para actualizar o actualizar en segundo plano mientras se usa la app. Lo único previsto es el botón "Omitir" de la pantalla de actualización (FR-024).
- Volver a una versión anterior (desactualizar).
- Canales de versiones de prueba (beta) o notas de versión dentro de la app.
- Instaladores para macOS o Linux.
- Generar y publicar el instalador de forma automática desde el repositorio. Se puede proponer en una spec futura.
