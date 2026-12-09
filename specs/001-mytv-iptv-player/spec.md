# Feature Specification: MyTv – Reproductor IPTV para TV LG y Windows

**Feature Branch**: `001-mytv-iptv-player` (sin rama propia por ahora; se trabaja sobre `master`)

**Created**: 2026-12-09

**Status**: Draft

**Input**: Descripción del usuario: "MyTv es una herramienta de IPTV: con un enlace y unas credenciales descarga una lista de canales en directo, series y películas que puedo ver. Quiero usarla en una smart TV (instalable y manejable con el mando) y como aplicación de escritorio en mi ordenador. Quiero entrar, buscar y seleccionar el contenido para verlo como en una plataforma de streaming moderna."

**Decisiones tomadas con el usuario (2026-12-09)**:

- El proveedor entrega el contenido mediante una cuenta **Xtream Codes** (servidor + usuario + contraseña).
- Plataformas de la v1: **televisores LG (webOS)** y **Windows**.
- La app de LG se instala en **modo desarrollador** (uso personal). Publicarla en la tienda de LG queda para una spec futura. Hay una guía de instalación en [docs/instalacion-lg-webos.md](../../docs/instalacion-lg-webos.md).
- Extras de la v1: **Seguir viendo**, **Mi lista (favoritos)**, **Guía de TV** y **ficha de detalles**.
- Clasificación: cada título muestra su **tipo** (Película / Serie / Canal) y la **categoría del proveedor**.
- El buscador general busca solo en **películas y series**. Los canales se buscan desde su propio apartado.
- Si la cuenta caduca o deja de ser válida: **aviso previo y vuelta a la pantalla de acceso**, conservando Mi lista y Seguir viendo.
- El título "PresupuestosPro" y el párrafo del freelancer que venían en la descripción eran restos de otra plantilla y no forman parte de esta feature.

## Clarifications

### Session 2026-12-09

- Q: Si cierro sesión y entro con otra cuenta distinta (otro usuario u otro servidor), ¿qué pasa con Mi lista y Seguir viendo de la cuenta anterior? → A: Cada cuenta (servidor + usuario) tiene su propia Mi lista y su propio Seguir viendo. Al entrar con otra cuenta se empieza vacío; si se vuelve a la cuenta anterior, sus datos siguen ahí.
- Q: Cuando termina un episodio de una serie y existe el siguiente, ¿qué debe hacer la app? → A: Aparece "Siguiente episodio en 10 s" con cuenta atrás y se reproduce automáticamente salvo que se pulse Atrás. Las películas y el último episodio de una serie vuelven a la pantalla anterior al terminar.
- Q: Mientras veo un canal en directo, ¿puedo pasar al canal anterior o al siguiente sin salir del reproductor? → A: Sí, con Arriba/Abajo (y Canal+/Canal− del mando si existen; flechas Arriba/Abajo en Windows), recorriendo los canales de la misma categoría.
- Q: ¿Cuánto debe esperar la app a que responda el servidor del proveedor antes de mostrar el error, y cuánto tiempo debe reintentar si se corta la conexión mientras veo algo? → A: Servidor: 30 s sin respuesta. Reintento durante la reproducción: 60 s.
- Q: En la vista "Todo" de la pantalla de inicio, ¿en qué orden aparecen las filas de contenido? → A: Seguir viendo, Mi lista, y luego tres filas resumen: "Películas añadidas recientemente", "Series añadidas recientemente" y "Canales en directo", cada una con "Ver todo" que lleva a su apartado (donde se navega por categorías).
- Q: Cuando ocurre un error, ¿debe la app guardar un registro de esos errores y dónde lo debes poder consultar? → A: Sí. Se guardan en el dispositivo los últimos errores (fecha y hora, tipo, contenido afectado y mensaje), visibles en Ajustes → Registro de errores, con un botón para borrarlo. Nunca sale del dispositivo.
- Q: ¿Cuántos errores debe guardar el registro como máximo antes de que se empiecen a borrar solos los más antiguos? → A: Los últimos 50 errores.
- Q: ¿Qué errores deben quedar en el registro: solo los que se muestran en pantalla, o también los fallos que la app resuelve sola sin avisar? → A: Solo los errores que se muestran en pantalla con un mensaje.
- Q: ¿El registro de errores es uno solo para todo el dispositivo, o uno por cada cuenta, y qué le pasa al cerrar sesión? → A: Uno solo para todo el dispositivo; se conserva al cerrar sesión y al cambiar de cuenta, solo se vacía con "Borrar registro", y cada entrada indica el usuario con el que ocurrió, si había uno.
- Q: Si no consigo entrar, ¿puedo consultar el registro de errores desde la propia pantalla de acceso? → A: Sí. La pantalla de acceso tiene un enlace "Registro de errores" que abre la misma pantalla que en Ajustes (consultar y borrar).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Acceder con mi cuenta y cargar el catálogo (Priority: P1)

La primera vez que abro MyTv, introduzco los datos que me ha dado mi proveedor (servidor, usuario y contraseña). La app comprueba la cuenta, descarga todo el contenido y lo organiza en Canales en directo, Películas y Series, cada uno con sus categorías. Las siguientes veces que abro la app entro directamente, sin volver a escribir nada.

**Why this priority**: sin acceso y sin catálogo no hay nada que ver. Es la base de todo lo demás.

**Independent Test**: abrir la app recién instalada, introducir unas credenciales válidas y comprobar que aparecen los tres apartados con sus categorías y títulos. Cerrar la app, volver a abrirla y comprobar que entra sin pedir credenciales.

**Acceptance Scenarios**:

1. **Given** la app recién instalada, **When** la abro, **Then** veo la pantalla de acceso con los campos Servidor, Usuario y Contraseña.
2. **Given** la pantalla de acceso, **When** introduzco credenciales válidas y pulso Entrar, **Then** veo un indicador de progreso mientras se carga y después la pantalla de inicio con el contenido organizado en Canales en directo, Películas y Series.
3. **Given** la pantalla de acceso, **When** introduzco un usuario o contraseña incorrectos, **Then** veo un mensaje claro ("Usuario o contraseña incorrectos") y sigo en la pantalla de acceso, sin perder lo que había escrito en Servidor y Usuario.
4. **Given** que ya accedí antes y la cuenta sigue vigente, **When** vuelvo a abrir la app, **Then** entro directamente a la pantalla de inicio sin introducir credenciales.
5. **Given** que estoy dentro de la app, **When** pulso "Actualizar contenido" en Ajustes, **Then** el catálogo se vuelve a descargar y aparecen los títulos nuevos que haya añadido el proveedor.
6. **Given** la pantalla de acceso tras un intento fallido, **When** pulso "Registro de errores", **Then** veo el registro con ese error (la misma pantalla que en Ajustes) y, al pulsar Atrás, vuelvo a la pantalla de acceso con lo que había escrito.

---

### User Story 2 - Explorar el catálogo y reproducir con el mando (Priority: P1)

Desde la pantalla de inicio elijo ver todo, solo películas, solo series o solo canales en directo. Navego por las categorías con las flechas del mando, abro la ficha de un título (carátula, sinopsis, año, valoración y, en las series, temporadas y episodios) y pulso Reproducir. En el ordenador hago lo mismo con teclado y ratón.

**Why this priority**: es el uso principal de la app: encontrar algo navegando y verlo.

**Independent Test**: con el catálogo cargado y usando solo el mando de la TV, entrar en Películas, elegir una categoría, abrir una película, reproducirla y volver atrás con el botón Atrás. Repetir con un episodio de una serie y con un canal en directo.

**Acceptance Scenarios**:

1. **Given** la pantalla de inicio, **When** elijo Películas, Series o Canales en directo, **Then** veo solo el contenido de ese tipo, agrupado por las categorías del proveedor.
2. **Given** la pantalla de inicio, **When** elijo Todo, **Then** veo, en este orden, las filas "Seguir viendo" y "Mi lista" (si tienen algo), y después "Películas añadidas recientemente", "Series añadidas recientemente" y "Canales en directo"; cada una de estas tres tiene "Ver todo", que me lleva a su apartado.
3. **Given** cualquier listado, **When** miro un título, **Then** veo su tipo (Película, Serie o Canal) y la categoría del proveedor a la que pertenece (p. ej. "Documentales").
4. **Given** una película o serie, **When** la abro, **Then** veo su ficha con carátula, título, sinopsis, año y valoración (cuando el proveedor los facilite) y la opción de reproducir.
5. **Given** la ficha de una serie, **When** elijo una temporada, **Then** veo sus episodios y puedo reproducir cualquiera de ellos.
6. **Given** que estoy en la TV, **When** uso solo las flechas, OK y Atrás del mando, **Then** puedo llegar a cualquier pantalla y título, siempre veo qué elemento está seleccionado, y Atrás me devuelve a la pantalla anterior.
7. **Given** un contenido en reproducción, **When** pulso Atrás, **Then** la reproducción se detiene y vuelvo a la pantalla desde la que lo abrí.
8. **Given** una película o episodio en reproducción, **When** uso los controles, **Then** puedo pausar, reanudar, avanzar y retroceder.
9. **Given** un episodio que termina y tiene uno siguiente, **When** llega al final, **Then** veo "Siguiente episodio en 10 s" con una cuenta atrás y, al llegar a cero, empieza el siguiente episodio; si pulso Atrás durante la cuenta atrás, no se reproduce y vuelvo a la pantalla desde la que abrí el episodio.
10. **Given** una película o el último episodio de una serie, **When** llega al final, **Then** vuelvo a la pantalla desde la que lo abrí.

---

### User Story 3 - Buscar contenido (Priority: P2)

Escribo parte de un título en el buscador y la app me devuelve las películas y series que lo contienen, aunque no escriba los acentos. También puedo buscar solo dentro de Películas, solo dentro de Series, solo dentro de Canales en directo, o solo dentro de una categoría concreta.

**Why this priority**: con catálogos de miles de títulos, buscar es la forma más rápida de encontrar algo concreto, pero navegar ya permite usar la app sin buscador.

**Independent Test**: buscar "camion" desde el buscador general y comprobar que aparece una película o serie cuyo título contiene "Camión". Repetir la búsqueda dentro de una categoría y comprobar que solo salen resultados de esa categoría.

**Acceptance Scenarios**:

1. **Given** el buscador general, **When** escribo una palabra, **Then** veo todas las películas y series cuyo título la contiene, agrupadas por tipo, sin distinguir mayúsculas de minúsculas ni acentos ("accion" encuentra "Acción").
2. **Given** el buscador general, **When** escribo el nombre de un canal en directo, **Then** el canal no aparece en los resultados (los canales se buscan desde su apartado).
3. **Given** el apartado Películas, Series o Canales en directo, **When** busco una palabra, **Then** solo veo resultados de ese apartado.
4. **Given** que estoy dentro de una categoría, **When** busco una palabra, **Then** solo veo resultados de esa categoría.
5. **Given** cualquier búsqueda, **When** no hay coincidencias, **Then** veo el mensaje "No se han encontrado resultados".
6. **Given** que estoy en la TV, **When** abro el buscador, **Then** puedo escribir con el teclado en pantalla usando el mando.

---

### User Story 4 - Elegir subtítulos e idioma del audio mientras veo algo (Priority: P2)

Durante la reproducción abro un menú con el mando y activo o desactivo los subtítulos, elijo su idioma y cambio el idioma del audio entre los que tenga disponibles ese contenido.

**Why this priority**: es imprescindible para ver contenido en versión original o en otro idioma, pero solo aporta valor cuando ya se puede reproducir.

**Independent Test**: reproducir un contenido que tenga varias pistas de audio y subtítulos, cambiar el audio y activar unos subtítulos con el mando, y comprobar que el cambio se ve y se oye sin que el vídeo vuelva al principio.

**Acceptance Scenarios**:

1. **Given** un contenido en reproducción, **When** abro el menú de audio y subtítulos, **Then** veo la lista de idiomas de audio y de subtítulos disponibles para ese contenido, además de la opción "Desactivados" para los subtítulos.
2. **Given** el menú abierto, **When** elijo un idioma de subtítulos, **Then** los subtítulos aparecen en ese idioma y la reproducción sigue en el mismo punto.
3. **Given** el menú abierto, **When** elijo "Desactivados", **Then** dejan de verse los subtítulos.
4. **Given** el menú abierto, **When** elijo otro idioma de audio, **Then** se oye en ese idioma y la reproducción sigue en el mismo punto.
5. **Given** un contenido sin subtítulos o con un único audio, **When** abro el menú, **Then** veo "No hay subtítulos disponibles" o solo el audio existente, sin opciones vacías ni errores.

---

### User Story 5 - Gestionar la cuenta: caducidad, actualización y cierre de sesión (Priority: P2)

En Ajustes veo mi usuario y la fecha de caducidad del servicio, puedo actualizar el contenido, cambiar el idioma de la app y cerrar sesión. Si la cuenta va a caducar, la app me avisa. Si caduca o el proveedor deja de aceptarla, la app me lo explica y me lleva a la pantalla de acceso.

**Why this priority**: evita sorpresas y permite cambiar de cuenta, pero la app ya es útil sin esto.

**Independent Test**: abrir Ajustes y comprobar que aparecen el usuario y la fecha de caducidad. Cerrar sesión y comprobar que vuelve a la pantalla de acceso. Entrar con una cuenta caducada y comprobar el mensaje.

**Acceptance Scenarios**:

1. **Given** que estoy dentro de la app, **When** abro Ajustes, **Then** veo el usuario, el servidor y la fecha de caducidad del servicio.
2. **Given** una cuenta a la que le quedan 7 días o menos, **When** abro la app, **Then** veo un aviso con la fecha de caducidad, que puedo cerrar.
3. **Given** una cuenta caducada o que el proveedor ya no acepta, **When** abro la app o intento reproducir algo, **Then** veo un mensaje que explica el motivo ("Tu servicio caducó el 01/12/2026" o "El proveedor ha rechazado tus credenciales") y vuelvo a la pantalla de acceso.
4. **Given** que vuelvo a acceder después de caducar, **When** entro con la misma cuenta renovada, **Then** conservo mi lista y el historial de Seguir viendo.
5. **Given** Ajustes, **When** pulso "Cerrar sesión" y lo confirmo, **Then** vuelvo a la pantalla de acceso y la contraseña deja de estar guardada en el dispositivo.
6. **Given** que cierro sesión, **When** entro con otra cuenta (otro usuario u otro servidor), **Then** Mi lista y Seguir viendo aparecen vacíos; y si después vuelvo a entrar con la cuenta anterior, recupero los suyos.
7. **Given** que ha ocurrido algún error (p. ej. un contenido que no se pudo reproducir), **When** abro Ajustes → Registro de errores, **Then** veo ese error con su fecha y hora, su tipo, el contenido afectado y el mensaje, del más reciente al más antiguo; y si pulso "Borrar registro" y lo confirmo, la lista queda vacía con el texto "No hay errores registrados".
8. **Given** Ajustes, **When** cambio el idioma entre Español e Inglés, **Then** todos los textos de la app cambian al idioma elegido, y la próxima vez que abra la app se mantiene ese idioma.

---

### User Story 6 - Seguir viendo y Mi lista (Priority: P3)

Si dejo una película o un episodio a medias, al volver aparece en la fila "Seguir viendo" de la pantalla de inicio y continúa desde donde lo dejé. Puedo añadir películas, series y canales a "Mi lista" para encontrarlos rápido.

**Why this priority**: es lo que hace que la app se sienta como una plataforma moderna, pero no es imprescindible para ver contenido.

**Independent Test**: ver 10 minutos de una película, salir, volver a la pantalla de inicio y continuarla desde "Seguir viendo". Añadir un título a Mi lista, cerrar la app, abrirla y comprobar que sigue ahí.

**Acceptance Scenarios**:

1. **Given** una película o episodio que dejé a medias, **When** vuelvo a la pantalla de inicio, **Then** aparece el primero en la fila "Seguir viendo" con una barra que indica cuánto llevo visto.
2. **Given** un título de "Seguir viendo", **When** lo reproduzco, **Then** continúa desde el punto donde lo dejé.
3. **Given** una película o episodio que he visto hasta el final, **When** vuelvo a la pantalla de inicio, **Then** ya no aparece en "Seguir viendo" (en una serie aparece el episodio siguiente, si existe).
4. **Given** la ficha de una película o serie, o un canal, **When** pulso "Añadir a Mi lista", **Then** aparece en la sección "Mi lista" de la pantalla de inicio, y puedo quitarlo desde el mismo sitio.
5. **Given** que cierro y vuelvo a abrir la app, **When** miro "Seguir viendo" y "Mi lista", **Then** su contenido se mantiene.
6. **Given** un título de Mi lista o de Seguir viendo que el proveedor ha retirado, **When** actualizo el contenido, **Then** desaparece de esas filas sin causar errores.

---

### User Story 7 - Guía de TV de los canales en directo (Priority: P3)

En los canales en directo veo qué programa se emite ahora y cuál va a continuación, y puedo consultar la programación del canal.

**Why this priority**: ayuda a elegir canal, pero los canales se pueden ver sin guía.

**Independent Test**: entrar en Canales en directo y comprobar que, en un canal con guía, aparecen el programa actual y el siguiente con su hora.

**Acceptance Scenarios**:

1. **Given** el listado de canales, **When** selecciono un canal con guía, **Then** veo el título y el horario del programa actual y del siguiente.
2. **Given** un canal, **When** abro su programación, **Then** veo los programas de las próximas horas con su hora de inicio, según los ofrezca el proveedor.
3. **Given** un canal sin guía, **When** lo selecciono, **Then** veo "Sin información de programación" y puedo reproducirlo igualmente.
4. **Given** un canal en reproducción, **When** pulso OK o Información, **Then** veo encima de la imagen el programa actual y el siguiente.
5. **Given** un canal en reproducción, **When** pulso Arriba/Abajo (o Canal+/Canal− del mando; o las flechas Arriba/Abajo del teclado en Windows), **Then** pasa a reproducirse el canal siguiente o anterior de la misma categoría, en el orden del listado, y veo brevemente su nombre y el programa actual. Al llegar al último canal de la categoría, el siguiente es el primero, y al revés.

---

### Edge Cases

- **Sin conexión a internet** al abrir la app o al acceder: mensaje "No hay conexión a internet" con opción de reintentar; la app no se cierra.
- **El servidor del proveedor no responde o tarda mucho**: si pasan 30 segundos sin recibir respuesta, mensaje claro ("El servidor del proveedor no responde") con opción de reintentar. Una descarga del catálogo que sigue recibiendo datos no se corta por durar más de 30 segundos.
- **Servidor mal escrito** (con o sin `http://`, con espacios o barra final): la app acepta las variantes habituales; si aun así no conecta, lo indica.
- **Catálogo muy grande** (decenas de miles de títulos): la app sigue respondiendo con fluidez al navegar y buscar.
- **Un contenido no se puede reproducir** (enlace roto, formato no soportado por el dispositivo): mensaje "No se puede reproducir este contenido" y vuelta a la pantalla anterior, sin cerrar la app.
- **El proveedor rechaza la reproducción por límite de conexiones simultáneas**: mensaje que lo explica ("Has alcanzado el número máximo de dispositivos conectados").
- **La cuenta caduca mientras estoy viendo algo**: se termina la reproducción y se aplica el escenario 3 de la Historia 5.
- **Una categoría está vacía**: no se muestra.
- **Títulos sin carátula o sin sinopsis**: se muestra una imagen genérica y la ficha sin ese dato, sin huecos rotos.
- **Se corta la conexión durante la reproducción**: aviso ("Reconectando…") y reintento automático durante 60 segundos; si se recupera, la reproducción sigue (en películas y episodios, desde el mismo punto); si no, mensaje y vuelta a la pantalla anterior.
- **El modo desarrollador de la TV LG caduca**: la app puede dejar de abrirse o desaparecer de la TV. Queda fuera del control de la app y se explica cómo evitarlo y cómo resolverlo en la guía de instalación.

## Requirements *(mandatory)*

### Functional Requirements

**Acceso y cuenta**

- **FR-001**: La app DEBE pedir en el primer uso el servidor, el usuario y la contraseña de la cuenta del proveedor, y solo esos tres datos.
- **FR-002**: La app DEBE comprobar las credenciales con el proveedor antes de entrar, y mostrar un mensaje comprensible si fallan (credenciales incorrectas, cuenta caducada, servidor no accesible o sin conexión).
- **FR-003**: La app DEBE recordar la sesión en el dispositivo para no pedir de nuevo las credenciales mientras la cuenta siga vigente y el usuario no cierre sesión.
- **FR-004**: Las credenciales DEBEN guardarse solo en el dispositivo del usuario; nunca se envían a nadie que no sea el propio proveedor ni se incluyen en el código.
- **FR-005**: La app DEBE mostrar en Ajustes el usuario, el servidor y la fecha de caducidad del servicio que informe el proveedor.
- **FR-006**: La app DEBE avisar al abrirse cuando falten 7 días o menos para la caducidad.
- **FR-007**: Cuando la cuenta caduque o el proveedor la rechace, la app DEBE explicar el motivo y volver a la pantalla de acceso, conservando Mi lista, Seguir viendo y el idioma elegido.
- **FR-008**: El usuario DEBE poder cerrar sesión desde Ajustes, con confirmación. Al cerrar sesión se borra la contraseña guardada.

**Catálogo**

- **FR-009**: Tras acceder, la app DEBE descargar el catálogo completo (canales en directo, películas y series) y organizarlo por tipo y por las categorías del proveedor.
- **FR-010**: Cada título DEBE mostrar su tipo (Película, Serie o Canal) y la categoría del proveedor a la que pertenece.
- **FR-011**: La pantalla de inicio DEBE permitir elegir entre Todo, Películas, Series y Canales en directo. Películas, Series y Canales en directo muestran su contenido agrupado por las categorías del proveedor. Todo muestra, en este orden: "Seguir viendo" y "Mi lista" (solo si tienen algún elemento), y después tres filas resumen: "Películas añadidas recientemente" y "Series añadidas recientemente" (ordenadas del añadido más reciente al más antiguo, o alfabéticamente si el proveedor no da la fecha) y "Canales en directo" (en el orden del proveedor). Cada fila resumen tiene "Ver todo", que lleva a su apartado.
- **FR-012**: Las categorías DEBEN aparecer en el orden del proveedor. Dentro de cada categoría, las películas y series se ordenan del añadido más recientemente al más antiguo cuando el proveedor facilite la fecha, y si no, por orden alfabético. Los canales en directo mantienen el orden del proveedor.
- **FR-013**: El usuario DEBE poder actualizar el catálogo a mano desde Ajustes. La app también DEBE actualizarlo automáticamente al abrirse si la última actualización tiene más de 24 horas, sin impedir el uso mientras tanto.
- **FR-014**: Las películas y series DEBEN tener una ficha con carátula, título, sinopsis, año y valoración cuando el proveedor los facilite. Las series muestran además sus temporadas y episodios.
- **FR-015**: Los canales en directo DEBEN mostrar el programa actual y el siguiente, y permitir consultar la programación de las próximas horas, cuando el proveedor ofrezca guía de TV.

**Búsqueda**

- **FR-016**: La app DEBE tener un buscador general que devuelva las películas y series cuyo título contenga el texto escrito, sin distinguir mayúsculas, minúsculas ni acentos. El buscador general no incluye canales en directo.
- **FR-017**: La app DEBE permitir buscar solo dentro de Películas, solo dentro de Series y solo dentro de Canales en directo, con las mismas reglas de coincidencia.
- **FR-018**: La app DEBE permitir buscar dentro de una categoría concreta, devolviendo solo títulos de esa categoría.
- **FR-019**: Los resultados DEBEN actualizarse mientras se escribe y mostrar un mensaje cuando no haya coincidencias.

**Reproducción**

- **FR-020**: La app DEBE reproducir canales en directo, películas y episodios de series.
- **FR-021**: En películas y episodios, el usuario DEBE poder pausar, reanudar, avanzar y retroceder.
- **FR-022**: Durante cualquier reproducción, el usuario DEBE poder activar o desactivar los subtítulos, elegir su idioma entre los disponibles y cambiar el idioma del audio entre los disponibles, sin que la reproducción vuelva al principio.
- **FR-021b**: Durante la reproducción de un canal en directo, el usuario DEBE poder pasar al canal anterior o siguiente de la misma categoría sin salir del reproductor: con Arriba/Abajo o Canal+/Canal− del mando en la TV, y con las flechas Arriba/Abajo del teclado en Windows.
- **FR-022b**: Al terminar un episodio que tiene uno siguiente, la app DEBE mostrar "Siguiente episodio en 10 s" con cuenta atrás y reproducir el siguiente automáticamente, salvo que el usuario pulse Atrás. Al terminar una película o el último episodio de una serie, la app DEBE volver a la pantalla desde la que se abrió.
- **FR-023**: Si un contenido no se puede reproducir, la app DEBE mostrar un mensaje y volver a la pantalla anterior sin cerrarse.

**Seguir viendo y Mi lista**

- **FR-024**: La app DEBE recordar en qué punto se quedó el usuario en cada película y episodio, y mostrar en la pantalla de inicio una fila "Seguir viendo" ordenada del visto más recientemente al más antiguo.
- **FR-025**: Un contenido visto casi entero (más del 95 %) DEBE considerarse terminado y salir de "Seguir viendo". En una serie lo sustituye el episodio siguiente, si existe.
- **FR-026**: El usuario DEBE poder añadir y quitar películas, series y canales de "Mi lista", que aparece en la pantalla de inicio.
- **FR-027**: Seguir viendo y Mi lista DEBEN guardarse en el dispositivo por separado para cada cuenta (identificada por servidor + usuario) y mantenerse al cerrar la app, al actualizar el catálogo, al cerrar sesión y al volver a acceder con la misma cuenta. Una cuenta distinta empieza con Mi lista y Seguir viendo vacíos y nunca ve los de otra cuenta.

**Plataformas, manejo e idioma**

- **FR-028**: La app DEBE poder instalarse y usarse en televisores LG con webOS y en ordenadores con Windows.
- **FR-029**: En la TV, todas las funciones DEBEN poder usarse solo con las flechas, OK y Atrás del mando, con el elemento seleccionado siempre visible. Los botones de reproducción del mando (reproducir, pausa, avance, retroceso), si existen, también deben funcionar.
- **FR-030**: En Windows, todas las funciones DEBEN poder usarse con ratón y con teclado.
- **FR-031**: La app DEBE estar en español de España por defecto y permitir cambiar a inglés desde Ajustes. Todos los textos visibles deben existir en los dos idiomas y el idioma elegido se recuerda.
- **FR-032**: El proyecto DEBE incluir una guía en español, pensada para alguien sin conocimientos técnicos, para instalar la app en una TV LG en modo desarrollador y renovar ese modo ([docs/instalacion-lg-webos.md](../../docs/instalacion-lg-webos.md)), y una explicación equivalente para instalarla en Windows.

**Registro de errores**

- **FR-033**: La app DEBE guardar en el dispositivo un registro de los últimos 50 errores que se hayan mostrado al usuario con un mensaje de error en pantalla (al llegar el 51.º se borra automáticamente el más antiguo), con fecha y hora, tipo de error (p. ej. sin conexión, servidor sin respuesta, credenciales rechazadas, cuenta caducada, contenido no reproducible, límite de dispositivos, conexión perdida durante la reproducción sin recuperarse), contenido afectado (si lo hay) y el mismo mensaje que se mostró. No se registran los fallos que no muestran mensaje de error (p. ej. una actualización automática del catálogo fallida, una guía de TV no disponible, un corte que se recupera solo durante el reintento o una imagen que no carga), ni los avisos del formulario de acceso que se muestran junto al campo (dirección del servidor mal escrita, usuario o contraseña vacíos).
- **FR-034**: El registro DEBE poder consultarse en Ajustes → Registro de errores y también desde un enlace "Registro de errores" en la pantalla de acceso (sin haber entrado), en ambos casos ordenado del más reciente al más antiguo, y borrarse con un botón "Borrar registro" con confirmación.
- **FR-034b**: Hay un único registro por dispositivo, compartido por todas las cuentas. Incluye los errores ocurridos en la pantalla de acceso, se conserva al cerrar sesión, al caducar la cuenta y al cambiar de cuenta, y solo se vacía con "Borrar registro". Cada entrada indica el usuario con el que ocurrió, si había uno.
- **FR-035**: El registro NUNCA DEBE salir del dispositivo ni contener la contraseña, ni direcciones de reproducción que la incluyan.

### Key Entities *(include if feature involves data)*

- **Cuenta**: la cuenta del proveedor con la que se accede. Datos: servidor, usuario, contraseña (solo en el dispositivo), fecha de caducidad y estado (activa, caducada, rechazada).
- **Categoría**: agrupación definida por el proveedor (p. ej. "Documentales"). Pertenece a un tipo (canales, películas o series) y contiene títulos.
- **Película**: título reproducible. Datos: título, categoría, carátula, sinopsis, año, valoración y fecha en que se añadió.
- **Serie**: título con temporadas. Datos: los mismos que una película, sin vídeo propio.
- **Temporada / Episodio**: una serie tiene temporadas y cada temporada tiene episodios reproducibles con número, título y duración.
- **Canal en directo**: emisión continua. Datos: nombre, categoría, logotipo y guía de programación asociada.
- **Programa (guía de TV)**: emisión de un canal con título, hora de inicio y hora de fin.
- **Progreso de visionado**: punto donde el usuario dejó una película o episodio, y cuándo la vio por última vez. Pertenece a una Cuenta (servidor + usuario).
- **Elemento de Mi lista**: referencia a una película, serie o canal que el usuario ha guardado. Pertenece a una Cuenta (servidor + usuario).
- **Preferencias**: idioma de la app y fecha de la última actualización del catálogo.
- **Entrada del registro de errores**: un error que se mostró al usuario en el dispositivo. Datos: fecha y hora, tipo de error, usuario de la cuenta (opcional), contenido afectado (opcional) y mensaje mostrado. Nunca incluye la contraseña. Pertenece al dispositivo, no a una Cuenta.

## Success Criteria *(mandatory)*

Todos se comprueban usando la app, sin herramientas técnicas.

### Measurable Outcomes

- **SC-001**: La primera vez, desde que abro la app hasta que veo el catálogo organizado pasan menos de 2 minutos, incluido escribir las credenciales, con una conexión doméstica normal.
- **SC-002**: Al abrir la app con la sesión ya guardada, veo la pantalla de inicio en menos de 10 segundos.
- **SC-003**: Desde la pantalla de inicio, en la TV, puedo buscar una película por su nombre y empezar a verla en menos de 1 minuto usando solo el mando.
- **SC-004**: Al buscar "accion", "camion" o "pelicula" aparecen todos los títulos que contienen "Acción", "Camión" o "Película", y en menos de 2 segundos desde que dejo de escribir.
- **SC-005**: En la TV, el 100 % de las pantallas y funciones se pueden usar solo con las flechas, OK y Atrás del mando, y siempre se ve qué elemento está seleccionado.
- **SC-006**: Cambiar el idioma del audio o de los subtítulos se hace con 4 pulsaciones o menos desde que se abre el menú, y la reproducción continúa en el mismo punto.
- **SC-007**: Al continuar una película desde "Seguir viendo", empieza a menos de 10 segundos del punto donde la dejé.
- **SC-008**: Al cambiar a inglés en Ajustes, no queda ningún texto visible en español (y al revés).
- **SC-009**: Una persona sin conocimientos técnicos, siguiendo solo la guía, instala la app en su TV LG en menos de 45 minutos la primera vez, y en Windows en menos de 5 minutos.
- **SC-010**: Con un catálogo de 50.000 títulos, moverse entre listados y categorías con el mando responde sin esperas apreciables (menos de medio segundo por pulsación).
- **SC-011**: Ningún error previsto (sin conexión, credenciales incorrectas, contenido no reproducible, cuenta caducada) cierra la app; todos muestran un mensaje que explica qué ha pasado.
- **SC-012**: Si el servidor del proveedor no responde, veo el mensaje de error en no más de 30 segundos. Si se corta la conexión mientras veo algo, la app reintenta sola durante 60 segundos como máximo y después me muestra un mensaje.
- **SC-013**: Tras provocar un error (p. ej. intentar reproducir un contenido roto), lo veo en Ajustes → Registro de errores con su fecha y hora, tipo, contenido y mensaje. El registro nunca muestra más de 50 errores, y en ninguno aparece la contraseña.

## Assumptions

- El usuario es una sola persona y usa una cuenta del proveedor cada vez. Puede cambiar de cuenta cerrando sesión (cada cuenta conserva sus propios datos, ver FR-027), pero no hay perfiles, varias cuentas a la vez ni control parental en la v1.
- El proveedor sigue el estándar Xtream Codes, que ofrece por separado canales, películas y series con sus categorías, la fecha de caducidad de la cuenta y, normalmente, carátulas, sinopsis y guía de TV. Si algún dato no existe, la app lo omite sin fallar.
- La disponibilidad de subtítulos e idiomas de audio depende de cada contenido del proveedor. La app solo ofrece los que vengan en el propio contenido y no busca subtítulos externos.
- La TV LG y el ordenador tienen conexión a internet. Para instalar en la TV, los dos están en la misma red doméstica.
- La TV LG es un modelo con webOS y acceso a la tienda de LG, que hace falta para instalar la app "Developer Mode".
- El modo desarrollador de LG caduca si no se renueva periódicamente (por defecto, a las 50 horas). Renovarlo es tarea del usuario, explicada en la guía.
- Seguir viendo, Mi lista y las preferencias se guardan por separado en cada dispositivo (TV y PC). No se sincronizan entre ellos en la v1.
- La v1 solo muestra el contenido; no lo descarga para ver sin conexión ni graba canales.
- **Fuera de alcance en la v1** (se anotarán para specs futuras si se quieren): otros televisores (Samsung, Android TV, Fire TV), macOS y Linux, listas M3U, publicación en la tienda de LG, perfiles, control parental, sincronización entre dispositivos, descargas, grabación, envío a Chromecast y recomendaciones personalizadas.
