# Guía de validación: cambio de perfil desde Inicio, aviso al salir, pantalla completa y manejo de ordenador en Windows

**Feature**: [spec.md](./spec.md) · **Contratos**: [contracts/](./contracts/) · **Datos**: [data-model.md](./data-model.md)

- Las secciones 1 y 2 son para el responsable del desarrollo.
- Las secciones 3 a 7 se hacen **solo usando la app** (Principio IV): con el mando en la TV y con teclado y ratón en Windows.

---

## 1. Requisitos previos y comprobaciones automáticas

- Lo mismo que en las specs anteriores: `npm install`, `mpv.exe` en su carpeta y la TV en modo desarrollador.
- Para la pantalla completa, un ordenador con **Windows 10** y otro con **Windows 11**. Para el caso de varios monitores, uno con dos monitores.
- Un ratón con rueda y botón "atrás", y un portátil con panel táctil.
- La cuenta de IPTV solo admite **una conexión**: no se puede probar en los dos dispositivos a la vez.
- Al menos **dos perfiles** en la cuenta: uno con imagen y otro sin ella.
- El servicio de cuentas **no** hay que publicarlo de nuevo.

```powershell
npm test          # incluye W- (window-state), P- (pointer), SP- (spatial) y S- (scroll), y la paridad de textos
npm run typecheck
npm run build
```

Resultado esperado: todo en verde.

## 2. Probar en local

```powershell
npm run mock
npm run service:dev
npm run dev:windows
```

- Empaquetar e instalar: `npm run package:windows`, `npm run package:webos` y `npm run install:webos`.
- Los spikes S-1 y S-2 ([contracts/ventana-windows.md §4](./contracts/ventana-windows.md)) se hacen antes de la US3, primero con `npm run dev:windows` y al final con la app instalada.

---

## 3. Recuadro del perfil (US1)

Primero en la TV y después en Windows.

| # | Hago | Veo | ✔ |
|---|---|---|---|
| 3.1 | Entro con el perfil que tiene imagen | En el menú superior, a la izquierda de 🔍, un recuadro con su imagen (US1-1) | |
| 3.2 | Paso por Todo, Películas, Series, Canales en directo y Ajustes | El recuadro, en el mismo sitio en todas (US1-2) | |
| 3.3 | Abro Inicio y miro dónde está el foco | Donde estaba antes de esta versión, no en el recuadro. Desde el contenido, ↑ lleva a la pestaña activa (US1-12) | |
| 3.4 | Pongo el foco en 🔍 y pulso ← | El foco en el recuadro (US1-3) | |
| 3.5 | Desde Películas, pulso OK en el recuadro | "¿Quién está viendo?" con el foco en mi perfil. Han sido 2 pulsaciones desde 🔍. **SC-001** (US1-5) | |
| 3.6 | Elijo el perfil sin imagen | Inicio > Todo, desde el principio, con su Seguir viendo y sus Favoritos, sin la pantalla de descarga. El recuadro enseña su inicial (US1-6) | |
| 3.7 | Repito 3.5 y 3.6 tres veces, alternando los perfiles | Cada vez, el avatar y el contenido del perfil elegido, sin pantalla de descarga. **SC-002** | |
| 3.8 | Pulso el recuadro, y en "¿Quién está viendo?" elijo el mismo perfil | Inicio > Todo, desde el principio (US1-8) | |
| 3.9 | En Series, con una entrada del menú lateral elegida, pulso el recuadro y luego Atrás | Series con la misma entrada, el mismo perfil y el foco en el recuadro (US1-7) | |
| 3.10 | Abro una ficha, una categoría, "Buscar en…", la guía de un canal y el reproductor | En ninguna está el recuadro (US1-9) | |
| 3.11 | Ajustes → Cambiar de perfil | Funciona como antes (US1-10) | |
| 3.12 | En "Editar perfiles" cambio la imagen de mi perfil y vuelvo a Inicio | El recuadro con la imagen nueva (US1-11) | |
| 3.13 | Desde otro dispositivo cambio el nombre del perfil sin imagen. Espero a que se sincronice o vuelvo a Inicio | El recuadro con la inicial nueva (FR-008) | |
| 3.14 | Con el aviso de caducidad de la IPTV visible | El recuadro sigue visible y funciona | |
| 3.15 | En la TV, abro la lupa (sin escribir) y pulso ← en el campo | El foco en el recuadro. → vuelve al campo. Pulso OK en el recuadro y después Atrás: vuelvo a Inicio con la lupa abierta y vacía (US1-7) | |
| 3.16 | En Windows, abro la lupa y escribo algo | ← y → mueven el cursor del texto. Un clic en el recuadro abre "¿Quién está viendo?". Al volver con "← Atrás", la búsqueda sigue como la dejé | |
| 3.17 | En Windows, paso el ratón por encima del recuadro y hago clic | Se resalta y, con el clic, se abre "¿Quién está viendo?". Ha sido un solo clic. **SC-001** (US1-4) | |
| 3.18 | Con la app en inglés | El recuadro no tiene texto (FR-024) | |

## 4. Aviso al salir (US2)

En la TV.

| # | Hago | Veo | ✔ |
|---|---|---|---|
| 4.1 | En Inicio, sin búsqueda ni entrada lateral, pulso Atrás | "¿Quieres salir de MyTv?", con "Cancelar" a la izquierda y con el foco, y "Salir" a la derecha (US2-1) | |
| 4.2 | Pulso OK en "Cancelar" | Sigo en Inicio, con el foco donde estaba. **SC-004** (US2-3) | |
| 4.3 | Atrás y, con el aviso abierto, Atrás otra vez | El aviso se cierra. Sigo en Inicio con el foco donde estaba (SC-004) | |
| 4.4 | Pulso Atrás 10 veces seguidas | La app no se cierra: el aviso se abre y se cierra. **SC-003** | |
| 4.5 | Atrás, → y OK en "Salir" | La app se cierra como antes (US2-2) | |
| 4.6 | Con la lupa abierta, con una entrada del menú lateral elegida o con el menú lateral abierto, pulso Atrás | Se cierra la búsqueda, vuelve la vista general o se cierra el menú, sin aviso (US2-4) | |
| 4.7 | En una ficha, una categoría o Ajustes → Registro de errores, pulso Atrás | Vuelvo a la pantalla anterior, sin aviso (US2-5) | |
| 4.8 | Abro la app y, en "¿Quién está viendo?", pulso Atrás | Sale el aviso de salida (US2-6) | |
| 4.9 | Con un aviso de conexión abierto en Inicio (por ejemplo, desconectando la red), pulso Atrás | Se cierra ese aviso, no sale el de salida (US2-7) | |
| 4.10 | Pulso el botón de Inicio del mando | La TV va a su menú como siempre, sin aviso (FR-016) | |
| 4.11 | Cambio la app a inglés y repito 4.1 | "Do you want to exit MyTv?", con "Cancel" y "Exit". **SC-007** | |
| 4.12 | En Windows, pulso Esc en Inicio | No sale ningún aviso (US2-8) | |

## 5. Pantalla completa (US3)

En Windows 10 y en Windows 11. Primero en local con `npm run dev:windows` (tasks T025) y al final con la app instalada (T026).

| # | Hago | Veo | ✔ |
|---|---|---|---|
| 5.1 | Pulso el botón de maximizar | En 1 segundo como mucho, la app ocupa todo el monitor, sin barra de título ni barra de tareas. **SC-005** (US3-1) | |
| 5.2 | Repito con doble clic en la barra de título y arrastrando la ventana arriba | Lo mismo (FR-017) | |
| 5.3 | A pantalla completa, navego y reproduzco una película, un episodio y un canal | Todo a pantalla completa. La imagen ocupa el monitor y la interfaz se ve entera y encajada. **SC-005** (US3-2) | |
| 5.4 | En una ficha, en el reproductor, con la lupa abierta y con un aviso abierto, pulso Esc | Hace lo de siempre y sigue a pantalla completa (US3-4) | |
| 5.5 | En Inicio, sin nada abierto, pulso Esc | Vuelve la ventana normal, con el tamaño y la posición de antes de maximizar. **SC-006** (US3-3) | |
| 5.6 | Repito 5.5 con el botón "atrás" del ratón | Lo mismo | |
| 5.7 | Maximizo, abro una ficha y pulso Windows + ↓ | Vuelve la ventana normal y sigo en la ficha. **SC-006** (US3-5) | |
| 5.8 | Repito 5.7 en el reproductor | Ventana normal y sigo en el reproductor | |
| 5.9 | En ventana normal, pulso Windows + ↑ | Pantalla completa (caso límite) | |
| 5.10 | A pantalla completa, escribo en la lupa y pulso Esc | Se cierra la búsqueda y sigue a pantalla completa (caso límite) | |
| 5.11 | A pantalla completa, cierro con Alt+F4 y vuelvo a abrir MyTv | Se cierra y se abre a pantalla completa. **SC-006** (US3-6) | |
| 5.12 | Quito la pantalla completa (Esc en Inicio) | Ventana normal de 1 280 × 720, centrada (caso límite) | |
| 5.13 | En ventana normal, cierro y vuelvo a abrir | Ventana normal. **SC-006** (US3-7) | |
| 5.14 | A pantalla completa, Alt+Tab a otro programa y vuelta | MyTv sigue a pantalla completa | |
| 5.15 | A pantalla completa, abro MyTv otra vez desde el escritorio | Vuelve al frente la que ya estaba, a pantalla completa | |
| 5.16 | Con dos monitores, muevo la ventana al segundo y maximizo | Ocupa el segundo monitor. Al cerrar y abrir, se abre a pantalla completa en el segundo | |
| 5.17 | Cierro a pantalla completa en el segundo monitor, lo desconecto y abro | Se abre a pantalla completa en el principal | |
| 5.18 | Cierro a pantalla completa, publico una versión de prueba (`npm run update-feed`) y dejo que se actualice | Se vuelve a abrir a pantalla completa (US3-8) | |
| 5.19 | A pantalla completa, cierro sesión y vuelvo a entrar | Sigue a pantalla completa: la preferencia es del ordenador | |
| 5.20 | En la TV, uso la app | Nada de esto cambia (US3-9) | |

## 6. Manejo de ordenador (US4)

En Windows.

| # | Hago | Veo | ✔ |
|---|---|---|---|
| 6.1 | En Inicio > Películas, paso el ratón por encima de 10 carátulas seguidas | Solo se resalta la que está debajo. La pantalla y las filas no se mueven ni una vez. **SC-008** (US4-1) | |
| 6.2 | Paso el ratón por botones, pestañas, el recuadro, el título de una fila, episodios y entradas del menú lateral | Solo se resalta lo que está debajo. La marca del foco no se ve (US4-1, US4-7) | |
| 6.3 | Miro el cursor sobre carátulas, botones, pestañas, "Ver todo", el título de una fila, el recuadro y las flechas ‹ › | Una mano. Sobre el fondo, el título de la pantalla y la programación de la guía, la flecha normal. Sobre un campo de texto, el cursor de escribir (US4-3) | |
| 6.4 | Con el ratón sobre las filas, giro la rueda de la primera a la última fila | La página baja poco a poco, sin saltar de fila en fila. Al pulsar ↓ después, el foco sigue donde estaba. **SC-009** (US4-4) | |
| 6.5 | Repito con la rueda en una rejilla de "Ver todo", en una categoría, en los resultados de la lupa, en la lista de episodios, en Ajustes (con el aviso de caducidad visible, para que no quepa), en el menú lateral abierto, en la guía de un canal y en el registro de errores | Cada zona baja y sube poco a poco, sin mover el foco (US4-4) | |
| 6.6 | Giro la rueda sobre el título de la pantalla o sobre los botones de arriba | No pasa nada (caso límite) | |
| 6.7 | Paso el ratón por una fila con más carátulas de las que caben | Sale ›. ‹ no sale, porque estoy al principio (US4-5) | |
| 6.8 | En una fila de unas 50 carátulas, pulso › hasta el final | La fila avanza lo que se ve de una vez, sin huecos vacíos. Llego al final solo con clics, sin pasar el ratón por cada carátula, y la › desaparece. **SC-009** (US4-5) | |
| 6.9 | Pulso ‹ | La fila vuelve. Al llegar al principio, ‹ desaparece | |
| 6.10 | En el portátil, deslizo dos dedos a los lados sobre una fila | La fila se desplaza hacia ese lado (US4-6) | |
| 6.11 | Hago clic en una carátula que se ve a medias | Se abre su ficha, sin desplazar antes la fila (US4-2, caso límite) | |
| 6.12 | Vuelvo con "← Atrás" y pulso ↓ | La marca del foco aparece en la carátula de la que salí, y la pantalla se desplaza hasta ella si hace falta. Con la siguiente ↓, el foco se mueve como siempre. **SC-010** (US4-8) | |
| 6.13 | Con la rueda, dejo el foco fuera de la vista y pulso → | La pantalla vuelve a donde está el foco (caso límite) | |
| 6.14 | Dejo el ratón quieto sobre una carátula y navego con las flechas | Manda el teclado: desaparece el resaltado, se ve la marca del foco y la fila se mueve con él. Al mover el ratón, vuelve el resaltado (caso límite) | |
| 6.15 | Intro, Esc, Espacio y el botón "atrás" del ratón | Como siempre (US4-8) | |
| 6.16 | En Canales en directo, paso el ratón por varios canales | El panel enseña el canal que está debajo (US4-9) | |
| 6.17 | Paso el ratón por el menú lateral y lo saco | Se abre y se cierra como antes. Un clic en una entrada la elige (US4-10) | |
| 6.18 | En el reproductor, muevo el ratón, paso por los controles, hago clic en el vídeo y giro la rueda | Los controles salen como antes y el clic hace lo de antes. La rueda no hace nada (US4-11) | |
| 6.19 | En un aviso (por ejemplo, Ajustes → Cerrar sesión), paso el ratón por los botones y hago clic en "Cancelar" | Se resalta lo que está debajo, y el clic hace lo de siempre | |
| 6.20 | En la pantalla de acceso, hago clic en un campo y escribo | Se escribe en el campo | |

## 7. La TV no cambia (FR-023, FR-034)

En la TV, con el mando normal y con el puntero del mando de LG.

| # | Hago | Veo | ✔ |
|---|---|---|---|
| 7.1 | Recorro Inicio, Películas, una categoría y una serie con las flechas | Como antes: la marca del foco siempre visible y las filas avanzan al llegar al borde (US4-12) | |
| 7.2 | Con el puntero, paso por encima de carátulas y botones | El foco va adonde apunto, como antes | |
| 7.3 | Giro la rueda del mando | El foco se mueve una fila, como antes | |
| 7.4 | Menú lateral, búsqueda, Canales en directo y reproductor | Como antes | |
| 7.5 | Pantalla completa: no hay nada que probar | No hay botón de maximizar ni cambia nada (US3-9) | |

## 8. Revisión final

- [ ] Todos los criterios de éxito marcados: SC-001 a SC-010.
- [ ] Spikes S-1 y S-2 anotados en [research.md](./research.md).
- [ ] [docs/instalacion-windows.md](../../docs/instalacion-windows.md) y [docs/en/windows-installation.md](../../docs/en/windows-installation.md) describen lo nuevo (research D-21).
- [ ] Revisión contra los cinco principios de la constitución ([plan.md](./plan.md)).
