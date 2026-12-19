# Feature Specification: MyTv – Actualización automática en la TV LG

**Feature Branch**: `feat/006-actualiza-tv`

**Created**: 2026-12-16

**Status**: Terminada (2026-12-19)

**Input**: Descripción del usuario (resumida): "Quiero que MyTv en la TV LG se actualice sola al entrar, como ya hace en Windows. Hoy hay que instalar cada versión a mano desde el ordenador. La app instalada en la TV será un 'cargador' que, al abrirse, mira si hay una versión nueva, descarga el código de la app y arranca con él. Una versión mala nunca puede dejar la TV sin MyTv. Publico una versión una sola vez y la reciben Windows y la TV. Antes de construir nada hay que comprobar en mi TV que el código descargado funciona igual que el instalado; si no funciona, se para y se me consulta."

**Decisiones tomadas con el usuario (2026-12-16)**:

- **Enfoque**: la app instalada en la TV es un cargador que descarga el código de la app y arranca con él. No se usa la instalación de paquetes de webOS ni hace falta rootear la TV.
- **Omitir**: con el botón Atrás del mando, durante la descarga.
- **Espera máxima de la comprobación**: 10 segundos, como en Windows.
- **Una sola publicación** para Windows y la TV.
- **Versiones que necesitan instalarse a mano**: la TV no las descarga, sigue con la que tiene y avisa.
- **Comprobación previa obligatoria** en la TV del usuario (LG 50UQ75006LF, webOS 7.6.0). Si no sale bien, se para y se le consulta.
- **Última instalación a mano**: hace falta una para poner el cargador.
- **Dos intentos para una versión que ya funcionaba**: si un día no arranca, se reintenta una vez antes de abrir la versión incluida.

**Vocabulario**:

- **Cargador**: la parte de MyTv que se instala a mano en la TV. Busca versiones nuevas, las guarda y abre la que toca. No puede actualizarse a sí mismo.
- **Versión incluida**: la versión completa de MyTv que viene dentro de la instalación a mano. Siempre está en la TV.
- **Versión descargada**: la que el cargador ha recibido de internet y guardado en la TV.
- **Sitio de versiones**: el sitio de internet, propio del proyecto, de donde la TV descarga las versiones.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Comprobar en mi TV que el enfoque funciona (Priority: P1)

Antes de construir nada, se prueba en mi TV que el código descargado se comporta igual que el instalado. Recibo el resultado de cada prueba. Si alguna falla, el trabajo se para y decido yo cómo seguir.

**Why this priority**: todo lo demás depende de esto. Si la TV limita lo que puede hacer el código descargado, el resto del trabajo no serviría.

**Independent Test**: con una prueba mínima en la LG 50UQ75006LF, abrir MyTv desde código descargado, ver contenido de mi IPTV, cerrar, volver a abrir y comparar con la app instalada.

**Acceptance Scenarios**:

1. **Given** mi TV con la prueba preparada, **When** MyTv arranca desde código descargado, **Then** llego a las mismas pantallas que con la app instalada y el mando responde igual.
2. **Given** MyTv arrancada así, **When** cargo el contenido de mi IPTV y pongo un canal, una película y un capítulo, **Then** los tres se ven y se oyen igual que con la app instalada.
3. **Given** un vídeo con varios audios y subtítulos, **When** los cambio, **Then** se aplican igual que con la app instalada.
4. **Given** una TV con mi sesión, mis perfiles y mi idioma guardados por la app instalada, **When** MyTv arranca desde código descargado, **Then** los encuentra y los sigue conservando tras cerrar la app y tras apagar y encender la TV.
5. **Given** que alguna de estas pruebas falla, **When** se conoce el resultado, **Then** no se construye nada más y se me explica qué ha fallado y qué opciones hay.

---

### User Story 2 - Actualizarse sola al entrar (Priority: P1)

Abro MyTv en la TV. Si hay una versión nueva, veo "Actualizando a la versión X…" con el progreso y, al terminar, la app arranca ya con ella, con todo lo mío en su sitio. Si no la hay, se abre como siempre. No necesito el ordenador.

**Why this priority**: es el objetivo de la feature.

**Independent Test**: con el cargador instalado y una versión nueva publicada, abrir MyTv en la TV, esperar sin tocar nada y mirar la versión en Ajustes.

**Acceptance Scenarios**:

1. **Given** la TV con MyTv 1.1.0 instalada como hasta ahora, **When** instalo a mano el cargador siguiendo la guía, **Then** MyTv se abre con mi sesión, mi IPTV, mis perfiles, mi idioma, mis Favoritos y mi Seguir viendo.
2. **Given** el cargador con la versión 1.2.0 y la 1.3.0 publicada, **When** abro MyTv, **Then** veo "Actualizando a la versión 1.3.0…" con el progreso.
3. **Given** que la descarga termina, **When** no toco nada, **Then** MyTv arranca con la versión nueva y en Ajustes leo "Versión 1.3.0".
4. **Given** que se ha actualizado, **When** entro, **Then** conservo la sesión, la IPTV, los perfiles, el idioma, los Favoritos y el Seguir viendo.
5. **Given** que no hay versión nueva, **When** abro MyTv, **Then** se abre como siempre, sin mensajes ni pantallas de actualización.
6. **Given** la pantalla "Actualizando a la versión 1.3.0…", **When** pulso Atrás en el mando, **Then** se cancela la descarga, se abre la 1.2.0 sin ningún aviso y la próxima vez que entre se vuelve a intentar.
7. **Given** la 1.2.0 en la TV y publicadas la 1.3.0 y la 1.4.0, **When** abro MyTv, **Then** se actualiza directamente a la 1.4.0.
8. **Given** MyTv en inglés, **When** se actualiza, **Then** la pantalla de actualización y sus avisos salen en inglés.

---

### User Story 3 - Seguir teniendo MyTv aunque la actualización salga mal (Priority: P1)

No hay internet, el sitio de versiones no responde, la descarga se corta o la versión nueva está rota. En todos los casos MyTv se abre con una versión que funciona, sin que yo tenga que arreglar nada.

**Why this priority**: una actualización fallida nunca puede dejarme sin ver la tele. Es tan importante como la propia actualización.

**Independent Test**: abrir MyTv sin internet, cortar internet durante una descarga y publicar una versión preparada para no arrancar; en los tres casos debe abrirse una versión que funciona.

**Acceptance Scenarios**:

1. **Given** la TV sin internet, **When** abro MyTv, **Then** se abre con la última versión guardada, sin ningún aviso de actualización.
2. **Given** que el sitio de versiones está caído, bloqueado o tarda más de 10 segundos en contestar, **When** abro MyTv, **Then** ocurre lo mismo.
3. **Given** una descarga en marcha, **When** se corta o llega incompleta o dañada, **Then** se abre la versión anterior con el aviso "No se ha podido actualizar. Se abrirá la versión actual." y la próxima vez que entre se vuelve a intentar.
4. **Given** una versión recién descargada que no consigue arrancar, **When** MyTv lo detecta, **Then** vuelve sola a la versión anterior, con el mismo aviso y con todos mis datos.
5. **Given** que una versión no consiguió arrancar, **When** vuelvo a abrir MyTv, **Then** se abre directamente la anterior, sin descargar otra vez la que falló.
6. **Given** esa misma situación, **When** se publica una versión posterior que sí funciona, **Then** la TV la recibe con normalidad al entrar.

---

### User Story 4 - Publicar una vez para Windows y la TV (Priority: P2)

Como responsable del proyecto, saco una versión siguiendo la guía, una sola vez, y la reciben tanto MyTv para Windows como la TV.

**Why this priority**: sin esto no hay nada que descargar, pero solo lo hace el responsable y no afecta al uso diario.

**Independent Test**: publicar una versión siguiendo la guía y abrir MyTv en los dos aparatos.

**Acceptance Scenarios**:

1. **Given** cambios listos para entregar, **When** sigo la guía y publico una vez, **Then** al abrir MyTv en Windows y en la TV los dos se actualizan y muestran el mismo número en Ajustes.
2. **Given** una publicación que falla a medias, **When** abro MyTv en un aparato, **Then** o recibe la versión completa o no recibe nada, nunca una a medias.
3. **Given** una publicación que falló a medias, **When** repito el paso que indica la guía, **Then** queda completa para los dos aparatos con el mismo número de versión.

---

### User Story 5 - Saber que una versión hay que instalarla a mano (Priority: P2)

Sale una versión que cambia algo que el cargador no puede actualizar. La TV no la descarga: sigue funcionando con la que tiene y me dice que esa versión hay que instalarla desde el ordenador.

**Why this priority**: pasará pocas veces, pero sin el aviso la TV se quedaría anticuada sin que yo lo supiera.

**Independent Test**: publicar una versión de ese tipo, abrir MyTv en la TV, leer el aviso, comprobar que todo sigue funcionando e instalarla a mano siguiendo la guía.

**Acceptance Scenarios**:

1. **Given** la 1.3.0 en la TV y publicada una 1.4.0 que hay que instalar a mano, **When** abro MyTv, **Then** se abre la 1.3.0 y un aviso me dice que la versión 1.4.0 hay que instalarla desde el ordenador.
2. **Given** ese aviso, **When** pulso Aceptar, **Then** uso MyTv con normalidad y el aviso no vuelve a salir al abrir la app por esa misma versión.
3. **Given** que no la he instalado, **When** abro Ajustes, **Then** junto a "Versión 1.3.0" leo que la 1.4.0 está pendiente de instalar desde el ordenador.
4. **Given** que no la he instalado, **When** se publica después la 1.5.0, que también necesita el cargador nuevo, **Then** la TV tampoco la descarga y me avisa de la 1.5.0.
5. **Given** que instalo a mano la versión pendiente siguiendo la guía, **When** abro MyTv, **Then** veo la versión nueva en Ajustes, conservo todos mis datos y las siguientes versiones vuelven a llegar solas.

---

### Edge Cases

**Al entrar**

- **MyTv se quedó abierta por detrás** (salí con el botón Inicio del mando): si vuelvo antes de 30 minutos, sigo donde estaba y no se busca nada. Si vuelvo a los 30 minutos o más, cuenta como entrar de nuevo, igual que ya pasa con la elección de perfil, y se comprueba si hay versión nueva.
- **La TV acaba de encenderse y aún no tiene wifi**: se trata como si no hubiera internet. La actualización llega la próxima vez que entre.
- **Sin internet también fallan la cuenta o la IPTV**: salen los avisos de siempre de MyTv. Lo que no sale es ninguno sobre la actualización.
- **La primera vez después de instalar el cargador, sin internet o con el sitio de versiones caído**: se abre la versión incluida.

**Durante la actualización**

- **Pulso Atrás cuando la descarga ya ha terminado**: no tiene efecto; la versión nueva ya está arrancando.
- **La descarga se queda parada**: si pasa 30 segundos sin avanzar, se trata como una descarga fallida. Mientras tanto puedo omitirla con Atrás.
- **Salgo con Inicio, apago la TV o se va la luz durante la descarga**: no se pierde nada. La próxima vez se abre la versión que tenía y se vuelve a intentar.
- **Apago la TV o salgo mientras la versión nueva arranca por primera vez**: no cuenta como un fallo de esa versión. La próxima vez MyTv se abre con una versión que funciona y la nueva no queda descartada.
- **No queda sitio en la TV para guardar la versión nueva**: se trata como una descarga fallida.

**Versiones**

- **La versión publicada es igual o más antigua que la de la TV**: no se hace nada. La TV nunca baja a una versión anterior, salvo para recuperarse de una que no arranca.
- **La versión publicada solo está completa para Windows**: para la TV es como si no hubiera versión nueva.
- **La versión nueva se bloquea del todo y la TV no puede volver sola a la anterior**: basta con cerrar MyTv y volver a abrirla para que entre la anterior. MyTv no puede distinguir un bloqueo así de un corte de luz, de modo que la versión nueva tiene una segunda oportunidad la siguiente vez que se entra. Si tampoco arranca, queda descartada.
- **Falla una versión que ya había funcionado**: se reintenta una vez, para no bajar de versión por un fallo pasajero o un corte de luz. Si falla dos veces seguidas, se abre la versión incluida, con el aviso. Si se bloquea del todo, hay que cerrar MyTv y volver a abrirla, dos veces como mucho.
- **La versión nueva arranca, pero algo falla al usarla** (por ejemplo, no se ven los subtítulos): no se vuelve atrás sola. El responsable publica una versión mayor con el arreglo y la TV la recibe al entrar, porque la comprobación no depende de la versión que falla.
- **Instalo a mano una versión más antigua que la descargada**: se abre la más reciente de las dos si usan el mismo cargador. Si no, se abre la instalada, porque la descargada podría necesitar algo que ese cargador no tiene.
- **Cierro sesión o cambio de cuenta**: la versión de MyTv no cambia.

## Requirements *(mandatory)*

### Functional Requirements

**Comprobación previa**

- **FR-001**: Antes de construir la feature, se DEBE comprobar en la TV del usuario (LG 50UQ75006LF, webOS 7.6.0) que el código descargado funciona igual que el instalado en, al menos: el arranque, el mando, las peticiones a la IPTV, la reproducción de canales, películas y episodios, el cambio de audio y de subtítulos, los datos guardados y la conexión con el sitio de versiones.
- **FR-002**: Los datos que guardó la app instalada DEBEN seguir disponibles para el código descargado, y conservarse al cerrar la app y al apagar la TV. Es parte de la comprobación previa.
- **FR-003**: El resultado de cada prueba DEBE quedar por escrito. Si alguna falla, el trabajo DEBE pararse y consultarse al usuario antes de seguir.

**Comprobar si hay versión nueva**

- **FR-004**: Cada vez que se entra en MyTv en la TV, antes de mostrar la pantalla habitual, la app DEBE comprobar si hay una versión publicada más reciente que la que tiene. Entrar es abrir la app, o volver a ella tras 30 minutos o más fuera. No se comprueba en ningún otro momento.
- **FR-005**: Si no hay versión nueva, la app DEBE abrirse como siempre, sin mensajes ni pantallas de actualización.
- **FR-006**: Si no hay internet, el sitio de versiones no responde o está bloqueado, o la comprobación tarda más de 10 segundos, la app DEBE abrirse con la versión guardada más reciente que funcione, sin avisos sobre la actualización.

**Actualizar**

- **FR-007**: Si hay versión nueva, la app DEBE descargarla sin preguntar, mostrando "Actualizando a la versión X…" y el progreso. Si hay varias, DEBE ir directamente a la más reciente.
- **FR-008**: Al terminar la descarga, MyTv DEBE arrancar con la versión nueva sin que el usuario haga nada.
- **FR-009**: Durante la descarga, la pantalla DEBE indicar que se puede omitir y hacerlo con el botón Atrás del mando. Al omitir, la app DEBE abrirse con la versión que tenía, sin avisos, y volver a intentarlo la próxima vez que se entre.
- **FR-010**: Actualizar DEBE conservar la sesión, la IPTV, los perfiles, el idioma, los Favoritos y el Seguir viendo. Lo mismo vale para instalar el cargador encima de la app actual y para volver a la versión anterior.
- **FR-011**: La TV NO DEBE pasar a una versión más antigua, salvo lo previsto en FR-014 y FR-020.

**Cuando algo falla**

- **FR-012**: Si la descarga falla, se queda parada o llega incompleta o dañada, la app DEBE abrirse con la versión que tenía, mostrar el mismo aviso que en Windows ("No se ha podido actualizar. Se abrirá la versión actual.") y volver a intentarlo la próxima vez que se entre.
- **FR-013**: La versión que funcionaba DEBE conservarse en la TV hasta que la nueva haya arrancado bien.
- **FR-014**: Si una versión descargada no consigue arrancar, la app DEBE volver sola a la anterior y mostrar el aviso de FR-012. Una versión arranca bien cuando muestra su primera pantalla (el acceso, la elección de perfil o la que corresponda) en 30 segundos como máximo y sin errores que lo impidan. Si la que falla ya había funcionado antes, DEBE reintentarse una vez; si falla dos veces seguidas, se abre la versión incluida, con el mismo aviso.
- **FR-015**: La versión que no arrancó, según FR-014, NO DEBE volver a descargarse ni abrirse. La siguiente actualización será a una versión posterior. Una versión nueva que se queda bloqueada del todo cuenta como que no arrancó a la segunda vez, porque con una sola no se puede distinguir de un corte de luz.
- **FR-016**: La versión incluida en la instalación a mano DEBE estar siempre disponible como último recurso, también sin internet.
- **FR-017**: Ningún fallo de una versión descargada DEBE impedir que la TV reciba las siguientes.

**Versiones que se instalan a mano**

- **FR-018**: Si la versión publicada necesita algo que el cargador instalado no tiene, la TV NO DEBE descargarla y DEBE seguir funcionando con la que tiene. Depende del cargador que haya en la TV, no de la versión: las siguientes tampoco se descargan hasta que se instale el nuevo.
- **FR-019**: En ese caso, la app DEBE avisar de que esa versión hay que instalarla desde el ordenador, indicando su número. El aviso sale una vez por versión, al entrar. Mientras siga pendiente, DEBE verse también en Ajustes, junto a la versión.
- **FR-020**: Tras instalar a mano una versión, la app DEBE usar la más reciente entre la instalada y la descargada si las dos usan el mismo cargador, o la instalada si no, y las actualizaciones DEBEN volver a llegar solas.

**Versión a la vista**

- **FR-021**: Ajustes DEBE mostrar en la TV la versión que se está ejecutando ("Versión X"), igual que en Windows.

**Publicar**

- **FR-022**: El responsable DEBE poder publicar una versión una sola vez, con un mismo número, para Windows y para la TV.
- **FR-023**: Una versión NO DEBE ofrecerse a un aparato hasta que esté completa para él. Si la publicación falla a medias, DEBE poder repetirse sin cambiar el número de versión.
- **FR-024**: Al publicar, la versión DEBE quedar señalada como "para instalar a mano" siempre que cambie algo que el cargador no puede actualizar, sin depender de que el responsable se acuerde, y el responsable DEBE verlo antes de que se publique.
- **FR-025**: La clave para publicar DEBE estar solo en el ordenador del responsable, nunca en el código ni en el repositorio.

**Seguridad y privacidad**

- **FR-026**: La TV solo DEBE ejecutar código descargado por HTTPS desde el sitio de versiones del proyecto, sin aceptar que se la desvíe a otro sitio ni a una conexión sin cifrar.
- **FR-027**: La TV DEBE comprobar que cada versión ha llegado íntegra antes de ejecutarla. Si no lo está, no se ejecuta nunca.
- **FR-028**: Al sitio de versiones NO DEBE enviarse ningún dato de la cuenta de MyTv, del perfil ni de la IPTV, ni nada que identifique al usuario o a su TV. Solo se piden los ficheros.

**Idioma, manejo y guías**

- **FR-029**: Todos los textos nuevos DEBEN existir en español de España y en inglés, y mostrarse en el idioma elegido en la app.
- **FR-030**: Todo DEBE poder hacerse solo con el mando.
- **FR-031**: La guía de instalación en la TV DEBE explicar la última instalación a mano para poner el cargador, que después se actualiza sola, y qué hacer cuando sale el aviso de FR-019.
- **FR-032**: La guía de publicación DEBE explicar cómo publicar para los dos aparatos a la vez, cómo comprobarlo, qué hacer si falla a medias y qué ocurre con las versiones que se instalan a mano. La guía de puesta en marcha, que también describe cómo instalar y actualizar la TV, DEBE quedar de acuerdo con las otras dos.

### Qué cambia respecto a specs anteriores

| Spec anterior | Antes | Con esta spec |
|---|---|---|
| 001, FR-032 | En la TV, cada versión se instala a mano siguiendo la guía. | Solo la primera instalación y las versiones que lo necesiten (FR-018 a FR-020). |
| 002, historia 4 y FR-022 | Se publica una versión solo para Windows. | Se publica una vez para Windows y la TV (FR-022 a FR-024). |
| 002, FR-021 | La versión se ve en Ajustes solo en Windows. | También en la TV (FR-021). |
| 002, fuera de alcance | La TV no se actualiza sola. | Se actualiza sola al entrar. |
| 004, FR-016 | Al volver a la TV tras 30 minutos o más fuera, sale la elección de perfil. | Igual, pero antes se comprueba si hay versión nueva (FR-004). Si aún no se había elegido perfil, hoy sigue la misma pantalla; ahora MyTv también empieza de nuevo, y se pierde lo que se estuviera escribiendo (por ejemplo, el correo). En Windows no cambia. |

La forma en que se actualiza MyTv en Windows no cambia, y el resto de las specs 001 a 005 sigue igual.

### Key Entities *(include if feature involves data)*

- **Versión publicada**: ya existe (spec 002). Entrega de MyTv con un número (por ejemplo, 1.3.0). Ahora incluye también lo necesario para la TV, la forma de comprobar que llega íntegra y si necesita un cargador más nuevo.
- **Cargador**: lo que se instala a mano en la TV. Lleva dentro una versión completa de MyTv y determina qué versiones puede recibir esa TV.
- **Versión guardada en la TV**: una versión descargada, con su número y su estado: pendiente de arrancar por primera vez, funciona o no arrancó.
- **Datos del usuario**: sesión, IPTV, perfiles, idioma, Favoritos y Seguir viendo. No forman parte de ninguna versión y ninguna actualización los borra.

## Success Criteria *(mandatory)*

Todos se comprueban usando la app, sin herramientas técnicas. Los SC-002 a SC-010 se hacen en la LG 50UQ75006LF.

### Measurable Outcomes

- **SC-001**: Antes de empezar a construir, tengo una lista con cada prueba de FR-001 y su resultado en mi TV. Si alguna ha fallado, el trabajo está parado y se me ha consultado.
- **SC-002**: Con una versión nueva publicada, abro MyTv en la TV, veo "Actualizando a la versión X…" y, sin tocar nada ni usar el ordenador, en menos de 1 minuto está abierta y Ajustes muestra el número nuevo.
- **SC-003**: Sin versión nueva, mido 5 aperturas con la app de hoy y 5 con el cargador: de media tarda 3 segundos más como máximo, y no veo ninguna pantalla nueva.
- **SC-004**: Con el wifi de la TV desconectado, abro MyTv 5 veces: las 5 se abre, con 10 segundos más de espera como máximo y sin avisos de actualización.
- **SC-005**: Corto internet durante la descarga 3 veces: las 3 veo el aviso, MyTv se abre con la versión anterior y, al volver internet y entrar de nuevo, se actualiza.
- **SC-006**: Con una versión preparada para no arrancar, MyTv vuelve sola a la anterior en menos de 1 minuto. La siguiente vez que entro se abre directamente y, al publicar una versión buena posterior, se actualiza a ella.
- **SC-007**: Antes y después de actualizar, y también tras volver a la versión anterior, comparo la sesión, la IPTV, los perfiles, el idioma, los Favoritos y el Seguir viendo: no falta ni cambia nada.
- **SC-008**: Publico una versión una sola vez y, al abrir MyTv en Windows y en la TV, los dos muestran el mismo número en Ajustes.
- **SC-009**: Con una versión publicada que hay que instalar a mano, la TV me avisa una vez, sigo viendo contenido con normalidad y Ajustes la muestra como pendiente. Siguiendo la guía, la instalo y Ajustes muestra la versión nueva.
- **SC-010**: Pulso Atrás durante la actualización y en menos de 10 segundos estoy en MyTv con la versión que tenía. Lo hago todo con el mando y, con la app en inglés, no queda ningún texto nuevo en español.

## Assumptions

- **Solo se garantiza en la TV del usuario**: la LG 50UQ75006LF con webOS 7.6.0. En otras TV LG debería funcionar, pero no se comprueba.
- **La prueba previa puede necesitar un prototipo mínimo**, que no forma parte del producto. Debe poder hacerse sin perder la MyTv que hay hoy en la TV ni sus datos.
- **El sitio de versiones lo elige el plan**. Tiene que ser gratuito, propio del proyecto, accesible sin claves y responder bien desde la TV. Las operadoras bloquean algunos servicios durante los partidos de fútbol: en esos ratos no llegan actualizaciones, pero MyTv funciona (FR-006).
- **Qué protege la comprobación de integridad**: frente a descargas cortadas o dañadas. Quien tenga la clave para publicar puede enviar código a la TV, igual que hoy en Windows. No se añade una firma aparte (Principio I).
- **Volver tras 30 minutos fuera cuenta como entrar**: el botón Inicio del mando solo deja MyTv abierta por detrás. Sin esta regla, la TV podría pasar días sin actualizarse. En ese momento no se pierde nada, porque ya se vuelve a elegir perfil.
- **Aviso al volver a la versión anterior**: se usa el mismo que cuando falla la descarga, para que se entienda por qué no ha cambiado la versión.
- **Aviso de instalación a mano**: una vez por versión, y después solo en Ajustes, para no molestar cada vez que se enciende la TV.
- **Valores elegidos por defecto**: 30 segundos para dar por fallido un arranque, 30 segundos sin avanzar para dar por fallida una descarga y 3 segundos de espera añadida como máximo cuando no hay versión nueva (el mismo valor que en la spec 002).
- **El fichero para instalar a mano** lo genera el responsable en su ordenador, como hoy.
- **Números de versión**: los ejemplos parten de la 1.1.0, la actual. La TV y Windows comparten numeración.

### Fuera de alcance

- Renovar el modo desarrollador de LG, que sigue siendo manual. Si caduca, MyTv puede dejar de abrirse, como hoy.
- Publicar MyTv en la tienda de LG.
- Cambiar cómo se actualiza MyTv en Windows.
- Actualizar el propio cargador sin el ordenador.
- Actualizar mientras se usa la app, elegir cuándo hacerlo, volver a mano a una versión anterior, versiones de prueba para usuarios y notas de versión dentro de la app.
