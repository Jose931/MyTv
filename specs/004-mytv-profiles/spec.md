# Feature Specification: MyTv – Cuenta MAIN y perfiles sincronizados entre dispositivos

**Feature Branch**: `004-mytv-profiles` (sin rama propia por ahora; se trabaja sobre `master`)

**Created**: 2026-12-15

**Status**: Draft

**Input**: Descripción del usuario (resumida): "Se van a crear varias sesiones dentro de la aplicación, con la opción de crearlas, editarlas y eliminarlas. Inicio la aplicación en el ordenador y creo la cuenta MAIN, con contraseña; en ella enlazo la URL, el usuario y la contraseña de la IPTV. Si después entro en la TV con mi cuenta MAIN, ya está enlazada. Cada sesión tiene su propia lista de favoritos y de seguir viendo, y son las mismas en la TV y en el ordenador. Las sesiones no tienen contraseña. Cada sesión puede tener un nombre y un avatar; la imagen solo se puede añadir desde el ordenador. La cuenta y la IPTV quedan guardadas hasta que cierre sesión a mano desde Ajustes. Si ya hay una cuenta con su IPTV, la aplicación se abre directamente en la elección de sesión/perfil. Si inicio sesión y la cuenta no existe, el sistema lanza un aviso."

**Decisiones tomadas con el usuario (2026-12-15)**:

- **Dónde se guardan los datos**: en **internet**, en un servicio propio de MyTv. La cuenta MAIN, el enlace con la IPTV, los perfiles y sus listas están disponibles desde cualquier red, aunque el otro dispositivo esté apagado. Esto **cambia una regla de la spec 001** (FR-004), que decía que las credenciales de la IPTV se guardaban solo en el dispositivo.
- **Quién puede crear cuentas**: solo el propietario de MyTv y su casa. Únicamente los **correos autorizados** de antemano pueden crear una cuenta MAIN; a cualquier otro se le avisa de que no está autorizado.
- **Cómo se entra**: con **correo y contraseña**. Si se olvida la contraseña, se recibe un correo para poner otra.
- **Qué se edita de la cuenta MAIN**: la **IPTV enlazada** (salir de una para conectar otra) y la **contraseña de MAIN**. El correo no se puede cambiar.
- **Número de perfiles**: **5 como máximo** por cuenta MAIN.
- **Listas anteriores**: se **empieza de cero**. Los Favoritos y el Seguir viendo que ya había en cada dispositivo no se pasan a ningún perfil.

**Vocabulario**: en esta spec y en la app, lo que la descripción llama "sesión" se llama **perfil**, para no confundirlo con "Cerrar sesión".

## Clarifications

### Session 2026-12-15

- Q: Cuando cambias o recuperas la contraseña de MAIN, ¿deben cerrarse las sesiones que ya están abiertas en los demás dispositivos? → A: Sí, siempre. Se cierran en cuanto se conecten; el dispositivo desde el que se cambia sigue dentro.
- Q: Si tu proveedor de IPTV cambia la dirección del servidor o tu usuario, ¿qué debe pasar con los Favoritos y el Seguir viendo de cada perfil? → A: La app pregunta si es el mismo proveedor. Si lo es, todos los perfiles conservan sus listas; si no, empiezan vacías.
- Q: ¿Aceptas que quien administre el servicio de cuentas (tú) pueda, técnicamente, llegar a ver los datos de la IPTV guardados en él? → A: Sí; son datos del propio propietario. La IPTV queda asociada a la cuenta MAIN hasta que el usuario decida salir de ella para conectar otra. La app solo inicia sesión en la IPTV: el usuario y la contraseña los pone y los cambia el proveedor.
- Q: ¿Debe la app pedir la contraseña de MAIN para pulsar "Cambiar de IPTV" desde Ajustes? → A: Sí. No se pide si la IPTV ha caducado o el proveedor la rechaza, porque la app ya muestra el acceso de la IPTV.
- Q: Si sales de MyTv sin cerrarla y vuelves más tarde, ¿debe la app mostrar otra vez la elección de perfil? → A: Solo si llevaba 30 minutos o más en segundo plano; si no, sigue donde estaba con el mismo perfil.
- Q: Si el servidor de la IPTV no responde y el dispositivo no tiene contenido guardado, ¿cómo se cambia de IPTV? → A: Al aceptar el error se va al acceso de la IPTV con el servidor y el usuario escritos, sin pedir la contraseña de MAIN, igual que cuando caduca.
- Q: ¿Cómo se cierra la sesión de MAIN si no hay una IPTV válida y no se puede llegar a Ajustes? → A: Con un botón "Cerrar sesión" en la pantalla de acceso de la IPTV.
- Q: ¿Se puede cambiar el idioma antes de entrar en la cuenta? → A: Sí, en la pantalla de acceso de MAIN.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Crear mi cuenta MAIN y enlazar la IPTV una sola vez (Priority: P1)

Abro MyTv en el ordenador y creo mi cuenta MAIN con mi correo y una contraseña. La app me pide entonces los datos de la IPTV, los comprueba y los guarda en mi cuenta. Más tarde abro MyTv en la TV, entro con el mismo correo y contraseña, y la IPTV ya está conectada: no tengo que escribir sus datos con el mando.

**Why this priority**: es la base de todo lo demás. Sin una cuenta común no hay perfiles ni listas compartidas, y por sí sola ya evita escribir los datos de la IPTV en cada dispositivo.

**Independent Test**: crear una cuenta en el ordenador, enlazar la IPTV, entrar con esa cuenta en la TV y comprobar que el contenido aparece sin haber escrito allí los datos de la IPTV.

**Acceptance Scenarios**:

1. **Given** un dispositivo en el que no se ha entrado con ninguna cuenta MAIN, **When** abro la app, **Then** veo la pantalla de acceso de MAIN con Correo y Contraseña, y las opciones "Entrar", "Crear cuenta" y "He olvidado mi contraseña".
2. **Given** un correo autorizado que aún no tiene cuenta, **When** creo la cuenta con una contraseña válida, **Then** la cuenta se crea y veo directamente la pantalla de acceso de la IPTV (servidor, usuario y contraseña).
3. **Given** un correo que ya tiene cuenta, **When** intento crear otra con él, **Then** veo "Ya existe una cuenta con ese correo" y no se crea nada.
4. **Given** un correo no autorizado, **When** intento crear una cuenta, **Then** veo "Este correo no está autorizado para crear una cuenta" y no se crea nada.
5. **Given** un correo que no tiene cuenta, **When** intento entrar, **Then** veo el aviso "No existe ninguna cuenta con ese correo" y sigo en la pantalla de acceso, sin perder el correo escrito.
6. **Given** una cuenta existente, **When** entro con una contraseña incorrecta, **Then** veo "Contraseña incorrecta" y sigo en la pantalla de acceso, sin perder el correo escrito.
7. **Given** una cuenta MAIN sin IPTV enlazada, **When** entro en ella desde cualquier dispositivo, **Then** veo la pantalla de acceso de la IPTV.
8. **Given** la pantalla de acceso de la IPTV, **When** escribo unos datos correctos, **Then** quedan guardados en mi cuenta MAIN y paso a los perfiles.
9. **Given** la pantalla de acceso de la IPTV, **When** escribo unos datos que el proveedor no acepta, **Then** veo el mismo mensaje de error que hoy y no se guarda nada en la cuenta.
10. **Given** una cuenta MAIN con IPTV enlazada desde el ordenador, **When** entro con ella en la TV, **Then** no se me piden los datos de la IPTV y veo la elección de perfil.
11. **Given** que ya entré en este dispositivo y la IPTV está enlazada, **When** cierro la app y la vuelvo a abrir, **Then** veo directamente la elección de perfil, sin escribir ninguna contraseña.

---

### User Story 2 - Crear, elegir, editar y eliminar perfiles (Priority: P1)

Al abrir la app veo los perfiles de mi casa y elijo el mío, sin contraseña. Puedo añadir perfiles nuevos, cambiarles el nombre y eliminarlos, tanto con el mando en la TV como en el ordenador. Los cambios aparecen en todos los dispositivos.

**Why this priority**: es lo que separa a las personas de la casa y es imprescindible para que cada una tenga sus listas.

**Independent Test**: crear dos perfiles en el ordenador, abrir la app en la TV y comprobar que aparecen los dos; cambiar el nombre de uno y eliminar el otro desde la TV, y comprobar el resultado en el ordenador.

**Acceptance Scenarios**:

1. **Given** una cuenta MAIN con la IPTV recién enlazada y sin perfiles, **When** termino de enlazarla, **Then** la app me pide el nombre del primer perfil y, al crearlo, entro en la pantalla de inicio con él.
2. **Given** una cuenta con perfiles, **When** abro la app, **Then** veo "¿Quién está viendo?" con el nombre y el avatar de cada perfil, y las opciones "Añadir perfil" y "Editar perfiles".
3. **Given** la elección de perfil, **When** elijo uno, **Then** entro en la pantalla de inicio con sus listas, sin que se me pida contraseña.
4. **Given** menos de 5 perfiles, **When** añado uno con un nombre válido, **Then** aparece en la elección de perfil de todos los dispositivos, con Favoritos y Seguir viendo vacíos.
5. **Given** 5 perfiles, **When** veo la elección de perfil, **Then** no aparece "Añadir perfil".
6. **Given** un perfil, **When** le cambio el nombre, **Then** el nombre nuevo se ve en todos los dispositivos y conserva sus listas.
7. **Given** un nombre vacío o que ya usa otro perfil de la cuenta, **When** intento guardarlo, **Then** veo un aviso junto al campo y no se guarda.
8. **Given** dos o más perfiles, **When** elimino uno, **Then** se me pide confirmación avisando de que se borrarán sus Favoritos y su Seguir viendo; al confirmar, desaparece de todos los dispositivos.
9. **Given** un solo perfil, **When** lo edito, **Then** no se me ofrece eliminarlo.
10. **Given** que estoy usando la app con un perfil, **When** entro en Ajustes y pulso "Cambiar de perfil", **Then** vuelvo a la elección de perfil sin cerrar la sesión de MAIN.
11. **Given** que salí de la app sin cerrarla, **When** vuelvo antes de 30 minutos, **Then** sigo donde estaba con el mismo perfil; **When** vuelvo a los 30 minutos o más, **Then** veo la elección de perfil.

---

### User Story 3 - Mis listas, iguales en la TV y en el ordenador (Priority: P1)

Añado una película a Favoritos en el ordenador y dejo otra a medias. Después me siento delante de la TV, elijo mi perfil y encuentro las dos: la primera en Favoritos y la segunda en Seguir viendo, en el punto donde la dejé. Los demás perfiles no ven nada de esto.

**Why this priority**: es el motivo por el que se pide esta función.

**Independent Test**: con el mismo perfil, añadir un favorito y dejar una película a medias en el ordenador; abrir ese perfil en la TV y comprobar ambas cosas; abrir otro perfil y comprobar que no aparecen.

**Acceptance Scenarios**:

1. **Given** que añado una película a Favoritos con mi perfil en el ordenador, **When** elijo mi perfil en la TV, **Then** la película está en Favoritos.
2. **Given** que quito un elemento de Favoritos con mi perfil en la TV, **When** elijo mi perfil en el ordenador, **Then** ya no está.
3. **Given** que dejo una película o un episodio a medias en un dispositivo, **When** elijo mi perfil en el otro, **Then** aparece en Seguir viendo y, al abrirlo, continúa donde lo dejé.
4. **Given** dos perfiles A y B, **When** añado favoritos o veo contenido con A, **Then** las listas de B no cambian.
5. **Given** que no hay conexión con el servicio de cuentas pero la IPTV funciona, **When** abro la app en un dispositivo donde ya había entrado, **Then** puedo elegir perfil y ver contenido con la última copia de mis listas, y un aviso me dice que los cambios se sincronizarán más tarde.
6. **Given** que añadí un favorito sin conexión con el servicio de cuentas, **When** se recupera la conexión, **Then** el cambio se sincroniza solo y lo veo en el otro dispositivo al elegir mi perfil.

---

### User Story 4 - Gestionar la cuenta MAIN (Priority: P2)

Desde Ajustes puedo salir de la IPTV enlazada para conectar otra, cambiar la contraseña de mi cuenta y cerrar sesión. Si olvido la contraseña, puedo poner otra gracias a un correo.

**Why this priority**: hace falta con el tiempo (cambio de proveedor, contraseña olvidada), pero no para empezar a usar los perfiles.

**Independent Test**: conectar otra IPTV en un dispositivo y comprobar que el otro la usa; cerrar sesión y comprobar que vuelve la pantalla de acceso de MAIN; recuperar la contraseña con el correo y entrar con la nueva.

**Acceptance Scenarios**:

1. **Given** Ajustes, **When** los abro, **Then** veo el correo de la cuenta MAIN, el perfil en uso y, como hoy, el usuario, el servidor y la caducidad de la IPTV. Nunca veo ninguna contraseña.
2. **Given** Ajustes, **When** pulso "Cambiar de IPTV", escribo la contraseña de MAIN y después los datos de otra que el proveedor acepta, **Then** la app carga el contenido nuevo, y los demás dispositivos usan los datos nuevos la próxima vez que se abre la app, sin pedirlos.
3. **Given** Ajustes, **When** pulso "Cambiar de IPTV" y escribo mal la contraseña de MAIN, o unos datos que el proveedor no acepta, o vuelvo atrás, **Then** la cuenta conserva la IPTV anterior; si hubo un error, veo el motivo.
4. **Given** Ajustes, **When** cambio la contraseña de MAIN escribiendo la actual y la nueva, **Then** veo una confirmación y sigo dentro en ese dispositivo; los demás vuelven a la pantalla de acceso de MAIN en cuanto se conectan, y solo sirve la contraseña nueva.
5. **Given** que he olvidado la contraseña, **When** pulso "He olvidado mi contraseña" y escribo mi correo, **Then** recibo un correo con el que pongo una nueva; al entrar con ella conservo la IPTV enlazada, los perfiles y sus listas. Los dispositivos que seguían dentro vuelven a la pantalla de acceso de MAIN en cuanto se conectan.
6. **Given** Ajustes, **When** pulso "Cerrar sesión" y lo confirmo, **Then** vuelvo a la pantalla de acceso de MAIN en ese dispositivo; los demás siguen dentro, y al volver a entrar todo sigue en la cuenta.
7. **Given** que la IPTV ha caducado o el proveedor rechaza los datos, **When** abro la app o intento reproducir algo, **Then** veo el motivo y paso a la pantalla de acceso de la IPTV, con el servidor y el usuario ya escritos, sin salir de mi cuenta MAIN ni perder perfiles ni listas.
8. **Given** que conecto una IPTV con otro servidor u otro usuario y el proveedor la acepta, **When** la app me pregunta "¿Es el mismo proveedor?" y respondo que sí, **Then** todos los perfiles conservan sus Favoritos y su Seguir viendo en todos los dispositivos.
9. **Given** la misma pregunta, **When** respondo que no, **Then** las listas de todos los perfiles empiezan vacías, y si más adelante vuelvo a enlazar la IPTV anterior, las recupero.

---

### User Story 5 - Poner un avatar a un perfil desde el ordenador (Priority: P3)

En el ordenador edito un perfil y elijo una imagen como avatar. A partir de ahí, todos reconocemos ese perfil de un vistazo, también en la TV.

**Why this priority**: personaliza y ayuda a distinguir perfiles, pero estos ya funcionan con su nombre.

**Independent Test**: poner una imagen a un perfil en el ordenador y comprobar que se ve en la elección de perfil de la TV, y que en la TV no hay opción de cambiarla.

**Acceptance Scenarios**:

1. **Given** la app de Windows, **When** edito un perfil y elijo una imagen válida, **Then** la veo como avatar, recortada al centro, y después de guardar aparece también en la TV.
2. **Given** la app de la TV, **When** edito un perfil, **Then** puedo cambiar el nombre, pero no hay opción de avatar; un texto indica "El avatar se cambia desde el ordenador".
3. **Given** un perfil sin avatar, **When** se muestra, **Then** se ve la inicial de su nombre.
4. **Given** un archivo que no es una imagen admitida o que pesa demasiado, **When** lo elijo, **Then** veo un mensaje con los formatos y el tamaño admitidos, y el avatar anterior no cambia.
5. **Given** un perfil con avatar, **When** pulso "Quitar avatar" en el ordenador, **Then** vuelve a mostrarse la inicial en todos los dispositivos.

---

### Edge Cases

- **Primera apertura tras actualizar desde una versión anterior**: aparece el acceso de MAIN, aunque ya se hubiera entrado con una IPTV. Los datos de la IPTV guardados antes en el dispositivo se borran y hay que escribirlos una vez para enlazarlos. Las listas antiguas no se muestran en ningún perfil.
- **Sin conexión al entrar, crear la cuenta o recuperar la contraseña**: mensaje claro con "Reintentar"; no se pierde el correo escrito.
- **Sin conexión con el servicio de cuentas al crear, editar o eliminar un perfil, o al cambiar de IPTV o la contraseña de MAIN**: mensaje que explica que hace falta conexión; no se aplica ningún cambio.
- **Cierre de la app a medio alta** (cuenta creada, pero sin IPTV o sin perfil): al volver a abrirla se continúa en el paso pendiente.
- **El mismo elemento se cambia en dos dispositivos**: se conserva el cambio más reciente de ese elemento; los cambios sobre elementos distintos se conservan todos. Un favorito quitado no reaparece por sincronizar un dispositivo que estaba atrasado.
- **El perfil en uso se elimina desde otro dispositivo**: en la siguiente sincronización la app avisa de que ese perfil ya no existe y vuelve a la elección de perfil. Si estaba reproduciendo algo, espera a que termine o se salga.
- **Dos dispositivos crean el quinto perfil a la vez**: solo se guarda uno; el otro dispositivo avisa de que se ha llegado al máximo.
- **Se conectó otra IPTV desde otro dispositivo y los datos de este ya no valen**: antes de pedir los datos de la IPTV, la app comprueba si la cuenta MAIN ya tiene otros nuevos y, si los tiene, los usa.
- **Otro dispositivo tenía cambios en las listas sin sincronizar cuando se cambió la IPTV**: si se respondió que es el mismo proveedor, esos cambios también se conservan.
- **El proveedor me da otra contraseña para el mismo servidor y usuario**: la escribo en la pantalla de acceso de la IPTV; no se pregunta nada y las listas siguen igual.
- **Dos perfiles ven contenido a la vez en dispositivos distintos**: depende del límite de conexiones del proveedor. Si se supera, se ve el mismo mensaje que hoy.
- **Cierre de sesión con cambios sin sincronizar**: la confirmación avisa de que esos cambios se perderán.
- **La contraseña de MAIN se cambió o recuperó desde otro dispositivo**: en la siguiente sincronización, la app explica que la contraseña ha cambiado y vuelve a la pantalla de acceso de MAIN. Los cambios que ese dispositivo tuviera sin sincronizar se pierden.
- **Un favorito o un contenido a medias ya no existe en el catálogo**: no se muestra, igual que hoy.
- **Recuperación con un correo sin cuenta**: se muestra el mismo aviso que al entrar ("No existe ninguna cuenta con ese correo").
- **Varios intentos seguidos con la contraseña equivocada**: tras 5 fallos, hay que esperar 15 minutos para volver a intentarlo; la app lo explica.
- **Nombres largos de perfil en la TV**: se recortan con puntos suspensivos sin descolocar la pantalla.

## Requirements *(mandatory)*

### Functional Requirements

**Cuenta MAIN**

- **FR-001**: La app DEBE mostrar la pantalla de acceso de MAIN cuando en el dispositivo no haya ninguna cuenta abierta, con las opciones de entrar, crear cuenta y recuperar la contraseña. Desde ella se sigue pudiendo abrir el Registro de errores.
- **FR-002**: El usuario DEBE poder crear una cuenta MAIN, en la TV o en el ordenador, con un correo y una contraseña de al menos 8 caracteres, escrita dos veces. No se pide ningún otro dato.
- **FR-003**: Solo los correos autorizados de antemano por el propietario DEBEN poder crear una cuenta. El propietario gestiona esa lista fuera de la app.
- **FR-004**: Al crear una cuenta, la app DEBE avisar, sin crear nada, si el correo ya tiene cuenta o no está autorizado.
- **FR-005**: Al entrar, la app DEBE distinguir con mensajes propios que la cuenta no existe, que la contraseña es incorrecta y que no hay conexión.
- **FR-006**: Tras 5 intentos seguidos de entrar con una contraseña incorrecta, el sistema DEBE bloquear nuevos intentos en esa cuenta durante 15 minutos y explicarlo. Los dispositivos que ya estaban dentro no se ven afectados.
- **FR-007**: El usuario DEBE poder recuperar el acceso mediante un correo que le permita poner una contraseña nueva. Hacerlo DEBE conservar la IPTV enlazada, los perfiles y sus listas.
- **FR-008**: El usuario DEBE poder cambiar la contraseña de MAIN desde Ajustes, escribiendo la actual y la nueva. Cambiarla o recuperarla (FR-007) DEBE cerrar la sesión en todos los demás dispositivos en cuanto se conecten con el servicio de cuentas, con los efectos de FR-010 y un mensaje que lo explique. El dispositivo desde el que se cambia en Ajustes sigue dentro.
- **FR-009**: El dispositivo DEBE recordar la cuenta MAIN sin caducidad. La sesión solo se cierra cuando el usuario lo hace desde Ajustes o desde la pantalla de acceso de la IPTV, con confirmación, o cuando se cambia o recupera la contraseña de MAIN desde otro sitio (FR-008).
- **FR-010**: Cerrar sesión DEBE afectar solo a ese dispositivo y borrar de él la cuenta, los datos de la IPTV y la copia de perfiles y listas. Lo guardado en la cuenta MAIN no cambia.

**Enlace con la IPTV**

- **FR-011**: Cada cuenta MAIN DEBE tener como máximo una IPTV enlazada (servidor, usuario y contraseña), común a todos sus perfiles y dispositivos.
- **FR-012**: Si la cuenta MAIN no tiene IPTV enlazada, la app DEBE mostrar la pantalla de acceso de la IPTV después de crear la cuenta o de entrar en ella.
- **FR-013**: La app DEBE comprobar los datos con el proveedor antes de guardarlos en la cuenta MAIN. Si no son válidos, no se guardan y se conservan los anteriores, si los había.
- **FR-014**: La IPTV DEBE quedar enlazada a la cuenta MAIN hasta que el usuario decida cambiarla desde Ajustes ("Cambiar de IPTV"), escribiendo primero la contraseña de MAIN, con los mismos avisos y límite de intentos que al entrar (FR-005 y FR-006), y después los datos de otra. La anterior se conserva hasta que el proveedor acepte la nueva. Los demás dispositivos DEBEN usar la nueva la próxima vez que se abra la app, sin pedir sus datos. La app solo inicia sesión en la IPTV: nunca cambia el usuario ni la contraseña en el proveedor.
- **FR-015**: Si la IPTV caduca o el proveedor rechaza los datos, la app DEBE comprobar primero si la cuenta tiene datos más nuevos. Si no los tiene, DEBE explicar el motivo y mostrar la pantalla de acceso de la IPTV con el servidor y el usuario ya escritos, sin cerrar la cuenta MAIN ni pedir su contraseña. La IPTV sigue enlazada: si el proveedor la renueva con los mismos datos, DEBE volver a funcionar al abrir la app, sin escribirlos. Si el servidor no responde y el dispositivo no tiene contenido guardado, la app DEBE ofrecer Reintentar y, si se acepta el error, mostrar esa misma pantalla, sin pedir la contraseña de MAIN. Atrás devuelve a la elección de perfil.

**Perfiles**

- **FR-016**: Con la cuenta abierta y la IPTV enlazada, la app DEBE mostrar la elección de perfil cada vez que se abre, aunque solo haya uno, y también al volver a ella tras 30 minutos o más en segundo plano sin estar reproduciendo nada. Si vuelve antes, DEBE seguir donde estaba con el mismo perfil. Si no hay ningún perfil, DEBE pedir que se cree el primero.
- **FR-017**: El usuario DEBE poder crear, editar y eliminar perfiles desde la TV y desde el ordenador, sin contraseña. Cualquier persona dentro de la cuenta puede hacerlo con cualquier perfil.
- **FR-018**: Una cuenta MAIN DEBE tener 5 perfiles como máximo. Con 5 no se ofrece añadir más.
- **FR-019**: Cada perfil DEBE tener un nombre de 1 a 20 caracteres que no se repita dentro de la cuenta, sin distinguir mayúsculas de minúsculas ni contar los espacios del principio y del final.
- **FR-020**: Eliminar un perfil DEBE pedir confirmación y borrar sus Favoritos y su Seguir viendo de forma definitiva. El último perfil no se puede eliminar.
- **FR-021**: El usuario DEBE poder cambiar de perfil desde Ajustes sin cerrar sesión y sin volver a descargar el catálogo. Pulsar Atrás en esa pantalla devuelve a Ajustes con el mismo perfil.

**Avatar**

- **FR-022**: En la app de Windows, el usuario DEBE poder poner, cambiar y quitar la imagen de avatar de un perfil, eligiendo un archivo JPG, PNG o WebP de hasta 5 MB. La imagen se recorta al centro.
- **FR-023**: La app de la TV DEBE mostrar los avatares, pero no permitir cambiarlos, e indicar que se hace desde el ordenador.
- **FR-024**: Un perfil sin avatar DEBE mostrar la inicial de su nombre.

**Listas y sincronización**

- **FR-025**: Cada perfil DEBE tener sus propios Favoritos (películas, series y canales) y su propio Seguir viendo (películas y episodios), que ningún otro perfil ve ni modifica. Todo lo que hoy usa esas listas (pantalla de inicio, menú lateral y fichas) DEBE mostrar las del perfil en uso.
- **FR-026**: Los perfiles, sus avatares y sus listas DEBEN ser los mismos en todos los dispositivos con la misma cuenta MAIN. La app DEBE traer los últimos cambios al abrirse, al elegir un perfil y al volver a ella desde otra aplicación.
- **FR-027**: Con conexión, los cambios en las listas DEBEN estar disponibles para los demás dispositivos en 30 segundos como máximo, también el punto por el que va una reproducción en curso.
- **FR-028**: Si el mismo elemento se cambió en varios dispositivos, DEBE conservarse el cambio más reciente de ese elemento. Sincronizar nunca debe perder cambios hechos sobre otros elementos ni recuperar los que se quitaron.
- **FR-029**: En un dispositivo donde ya se entró, la falta de conexión con el servicio de cuentas NO DEBE impedir elegir perfil ni ver contenido. Se usa la última copia de perfiles y listas, se avisa una vez por apertura y los cambios de las listas se envían solos al recuperar la conexión.
- **FR-030**: Crear, editar y eliminar perfiles, y cambiar de IPTV o la contraseña de MAIN, DEBE requerir conexión. Sin ella se explica el motivo y no se aplica nada.
- **FR-031**: Las listas de un perfil DEBEN guardarse por separado para cada IPTV (servidor + usuario). Al conectar una IPTV con otro servidor u otro usuario, la app DEBE preguntar, después de comprobar los datos (FR-013), si es el mismo proveedor. Si lo es, las listas de todos los perfiles pasan a la IPTV nueva; si no, empiezan vacías y se recuperan al volver a la anterior.
- **FR-032**: Los Favoritos y el Seguir viendo guardados en el dispositivo por versiones anteriores NO se incorporan a ningún perfil ni se muestran. Los datos de acceso a la IPTV guardados por esas versiones DEBEN borrarse del dispositivo en la primera apertura.

**Privacidad y seguridad**

- **FR-033**: El servicio de cuentas DEBE guardar solo el correo, la contraseña de MAIN, los datos de la IPTV, los perfiles (nombre y avatar) y sus listas.
- **FR-034**: La contraseña de MAIN NO DEBE guardarse de forma que alguien pueda leerla. Los datos de la IPTV DEBEN viajar entre los dispositivos y el servicio de cuentas, y guardarse en él, cifrados, y ningún usuario puede obtenerlos sin entrar en su cuenta MAIN. Se acepta que el propietario, como administrador del servicio, pueda llegar a ellos; es necesario para conservarlos al recuperar la contraseña (FR-007).
- **FR-035**: Ninguna cuenta DEBE poder ver ni modificar datos de otra.
- **FR-036**: Ninguna contraseña DEBE aparecer escrita en Ajustes, en mensajes ni en el registro de errores. El registro de errores sigue siendo de cada dispositivo y no se sincroniza.

**Plataformas, idioma y guía**

- **FR-037**: Todas las pantallas nuevas DEBEN poder usarse por completo con el mando en la TV (flechas, OK y Atrás) y con ratón y teclado en Windows, salvo la elección de la imagen de avatar, que solo existe en Windows.
- **FR-038**: Todos los textos nuevos, incluido el correo de recuperación, DEBEN existir en español de España y en inglés. El idioma sigue siendo una preferencia de cada dispositivo y DEBE poder cambiarse también en la pantalla de acceso de MAIN.
- **FR-039**: El proyecto DEBE incluir una guía en español, para alguien sin conocimientos técnicos, que explique al propietario cómo preparar el servicio de cuentas y cómo autorizar o retirar un correo.

### Qué cambia respecto a specs anteriores

| Spec anterior | Antes | Con esta spec |
|---|---|---|
| 001, FR-001 | En el primer uso se piden los datos de la IPTV. | Primero se entra en MAIN; la IPTV solo se pide si no está enlazada. |
| 001, FR-003 y FR-008 | Se recuerda y se cierra la sesión de la IPTV. | Se recuerda y se cierra la sesión de MAIN (FR-009 y FR-010). |
| 001, FR-004 | Las credenciales de la IPTV se guardan solo en el dispositivo. | También se guardan, protegidas, en la cuenta MAIN (FR-034). |
| 001, FR-007 | Al caducar la IPTV se vuelve al acceso único. | Se va al acceso de la IPTV sin salir de MAIN (FR-015). |
| 001, FR-027, y 003 (Favoritos) | Las listas son de cada cuenta de IPTV y de cada dispositivo. | Las listas son de cada perfil y se sincronizan (FR-025 a FR-031). |

El resto de las specs 001, 002 y 003 sigue igual.

### Key Entities *(include if feature involves data)*

- **Cuenta MAIN**: la cuenta de la casa. Datos: correo (único), contraseña, IPTV enlazada (ninguna o una) y entre 0 y 5 perfiles (0 solo hasta crear el primero).
- **Correo autorizado**: correo al que el propietario permite crear una cuenta MAIN.
- **Enlace IPTV**: servidor, usuario y contraseña del proveedor. Pertenece a una cuenta MAIN y lo usan todos sus perfiles.
- **Perfil**: una persona de la casa. Datos: nombre y avatar (opcional). Pertenece a una cuenta MAIN. No tiene contraseña.
- **Favorito**: película, serie o canal guardado, con la fecha en que se añadió. Pertenece a un perfil y a una IPTV.
- **Progreso de visionado (Seguir viendo)**: punto en el que se dejó una película o un episodio, y cuándo se vio por última vez. Pertenece a un perfil y a una IPTV.
- **Dispositivo con la sesión abierta**: TV u ordenador que recuerda la cuenta MAIN y guarda una copia de sus perfiles y listas, además de los cambios pendientes de enviar.

## Success Criteria *(mandatory)*

Todos se comprueban usando la app, sin herramientas técnicas.

### Measurable Outcomes

- **SC-001**: En el ordenador, creo mi cuenta, enlazo la IPTV, creo mi primer perfil y veo el contenido en menos de 4 minutos.
- **SC-002**: En la TV, con la cuenta ya creada en el ordenador, entro y llego a la elección de perfil en menos de 2 minutos usando solo el mando, escribiendo únicamente el correo y la contraseña de MAIN.
- **SC-003**: Cierro y abro la app 10 veces en cada dispositivo, reiniciándolo al menos una vez, y siempre veo la elección de perfil en menos de 10 segundos sin que se me pida ninguna contraseña.
- **SC-004**: Añado una película a Favoritos en un dispositivo, espero 30 segundos, elijo el mismo perfil en el otro y la película está ahí. Funciona igual de la TV al ordenador y del ordenador a la TV, y también al quitarla.
- **SC-005**: Dejo una película a medias en un dispositivo y la continúo en el otro a menos de 30 segundos del punto en que la dejé.
- **SC-006**: Con dos perfiles, añado 5 favoritos y dejo 2 películas a medias en uno; en el otro no aparece ninguno de los 7.
- **SC-007**: Creo, cambio de nombre y elimino un perfil en la TV y en el ordenador, y en todos los casos el otro dispositivo muestra el resultado la siguiente vez que abro la app.
- **SC-008**: Pongo un avatar en el ordenador y lo veo en la TV la siguiente vez que abro allí la app. En la TV no encuentro ninguna opción para cambiarlo.
- **SC-009**: Intento crear una cuenta con un correo no autorizado, crear otra con un correo ya usado, entrar con un correo sin cuenta y entrar con una contraseña incorrecta: en los cuatro casos veo un mensaje distinto que explica qué pasa.
- **SC-010**: Recupero la contraseña con el correo en menos de 5 minutos y, al entrar, siguen ahí la IPTV, los perfiles y sus listas. Al abrir la app en el otro dispositivo, que seguía dentro, me pide entrar de nuevo.
- **SC-011**: Con el servicio de cuentas sin conexión y la IPTV funcionando, abro la app, elijo perfil, añado un favorito y veo una película. Al recuperar la conexión, el favorito aparece en el otro dispositivo sin que yo haga nada más.
- **SC-012**: Recorro todas las pantallas nuevas de la TV usando solo las flechas, OK y Atrás, y siempre veo qué elemento está seleccionado. Al cambiar el idioma a inglés no queda ningún texto nuevo en español.
- **SC-013**: Pulso "Cambiar de IPTV", escribo la contraseña de MAIN y la nueva dirección que me ha dado el mismo proveedor, respondo que es el mismo y, en los dos dispositivos, cada perfil conserva sus Favoritos y su Seguir viendo.
- **SC-014**: En la TV y en el ordenador, salgo de la app sin cerrarla y vuelvo a los 5 minutos: sigo con mi perfil. Repito y vuelvo a los 35 minutos: veo la elección de perfil.

## Assumptions

- **Avatar**: es de cada perfil. La cuenta MAIN no tiene avatar ni nombre propios; se identifica por su correo.
- **Servicio en internet**: hace falta un servicio en línea que MyTv no tenía. Cuál se usa, su coste y cómo protege los datos se deciden y justifican en el plan (Principio I). Se busca uno con coste cero o mínimo para uso doméstico. Si dejara de existir, no se podría entrar en dispositivos nuevos ni sincronizar.
- **Correo sin verificar al crear la cuenta**: no se envía un correo de confirmación, porque solo valen los correos autorizados y el dueño del correo siempre puede recuperar la cuenta.
- **Retirar un correo autorizado** impide crear una cuenta con él, pero no borra ni bloquea la que ya exista.
- **Dispositivo perdido o vendido**: para echarlo de la cuenta se cambia la contraseña de MAIN (FR-008). Mientras ese dispositivo no se conecte, conserva su última copia.
- **Sin cambios en directo**: si el mismo perfil está abierto a la vez en dos dispositivos, los cambios de uno se ven en el otro en los momentos que indica FR-026, no al instante.
- **Cambio de dirección del proveedor**: la app no puede saber por sí sola si es el mismo proveedor; se fía de la respuesta del usuario (FR-031). Si aun así algún contenido ya no existe en el catálogo, no se muestra.
- **Catálogo, idioma y registro de errores**: siguen guardándose en cada dispositivo.
- **Conexión**: crear la cuenta y entrar por primera vez en un dispositivo requiere internet.
- **Fuera de alcance** (se anota para futuras specs si se quiere): contraseña o PIN por perfil, perfiles infantiles y control parental, varias IPTV por cuenta o una distinta por perfil, cambiar el correo de MAIN, eliminar la cuenta MAIN desde la app (el propietario puede hacerlo en el servicio), cerrar sesión a distancia, entrar con un código o QR, importar las listas antiguas, galería de avatares prediseñados y registro abierto al público.
