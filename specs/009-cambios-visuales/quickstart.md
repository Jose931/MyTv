# Guía de validación: logo en la TV, sello en Inicio y acabado más profesional

**Feature**: [spec.md](./spec.md) · **Contratos**: [contracts/](./contracts/) · **Datos**: [data-model.md](./data-model.md)

- Las secciones 1 y 2 son para el responsable del desarrollo.
- Las secciones 3 a 12 se hacen **solo usando la app** (Principio IV): con el mando en la TV y con teclado y ratón en Windows.
- Cada paso dice qué historia o criterio de la spec comprueba.

---

## 1. Requisitos previos y comprobaciones automáticas

- Lo mismo que en las specs anteriores: `npm install`, `mpv.exe` en su carpeta y la TV en modo desarrollador.
- La TV con la **1.4.0** instalada, para comparar y para probar el aviso de «instalar a mano».
- Un monitor 4K, o el más grande que haya, para SC-011.
- La cuenta de IPTV solo admite **una conexión**: no se puede probar en los dos dispositivos a la vez.
- En la IPTV real, una categoría de Películas con **al menos 50** carátulas, para recorrer su fila en Inicio > Películas (SC-008), y algo empezado para que salga «Seguir viendo».
- El servicio de cuentas **no** hay que publicarlo de nuevo.

```powershell
npx electron tools/make-logos.cjs   # solo la primera vez, o si cambia el logo (contracts/marca.md §1)
npm test                             # incluye A- (brand-assets) y la huella del cargador
npm run typecheck
npm run build
```

Resultado esperado: todo en verde, y `git status` enseña los tres PNG generados.

## 2. Antes de cambiar nada: la 1.4.0 de referencia

Se hace **una vez, antes de la primera tarea de código**, con el código de la 1.4.0.

**Capturas en Windows** con los datos de prueba (`npm run mock`, `npm run service:dev`, `npm run dev:windows` y una cuenta de pruebas):

- Las 10 pantallas de SC-005:
  1. Inicio > Todo
  2. Inicio > Películas con el menú lateral abierto
  3. «Ver todo»
  4. Ficha de película
  5. Ficha de serie
  6. Guía de un canal
  7. Ajustes
  8. «¿Quién está viendo?»
  9. El aviso «¿Cerrar sesión?»
  10. El reproductor con los controles
- Y además: Inicio con la búsqueda abierta y «Una película con un título muy largo», y la pantalla de entrar en la cuenta con el aviso de contraseña incorrecta.
- Se guardan **fuera del repositorio** (por ejemplo, en `Imágenes\MyTv-009\antes`): Ajustes enseña el correo de la cuenta (Principio V).

**Medida en la TV** (para S-1 y SC-008): en Inicio > Películas, en la fila de la categoría de 50 carátulas (no en la pantalla de la categoría), desde la primera, mantengo pulsada → durante 5 s (cronómetro del móvil) y apunto hasta qué carátula llega el foco. Lo hago 3 veces y me quedo con la media.

---

## 3. Icono de MyTv en la TV (US1) · spike S-2

Paquete de prueba: `npm run package:webos` y `npm run install:webos`.

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 3.1 | Abro la barra de inicio de la TV y busco MyTv | El icono de MyTv: el televisor azul claro con el botón amarillo sobre el cuadrado azul oscuro, igual que en el escritorio de Windows. Debajo pone «MyTv» | US1-1, FR-001, SC-001 |
| 3.2 | Me paro encima de MyTv en la barra de inicio | Arriba a la izquierda, el icono grande, nítido | FR-002 |
| 3.3 | Abro la lista de todas las aplicaciones | El mismo icono, nítido, sin bordes borrosos ni pixelados | US1-2, FR-002 |
| 3.4 | Miro el recuadro alrededor del icono en los dos sitios | El recuadro es del azul oscuro del icono y no se nota un cuadrado dentro de otro. **Si se nota**: variante B (research D-02), se repite 3.1 a 3.4 y se apunta el resultado en research «Resultado de S-2» | D-02 |
| 3.5 | Si en 3.1 sigue saliendo el triángulo blanco, apago la TV del todo y la enciendo | El icono nuevo. Si hace falta, se apunta en la idea de la guía en inglés (D-15) | D-15 |

## 4. Sello en Inicio (US2)

Primero en la TV y después en Windows.

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 4.1 | Entro en Inicio | Arriba a la derecha, al final del menú superior y a la altura de las pestañas, el logotipo pequeño (icono + «MyTv», con «Tv» en amarillo) | US2-1, FR-005 |
| 4.2 | Paso por Todo, Películas, Series, Canales en directo y Ajustes | El sello en el mismo sitio y con el mismo tamaño en las cinco | US2-2 |
| 4.3 | Pongo el foco en Ajustes y pulso → 10 veces | El foco no se mueve de Ajustes: nunca llega al sello | US2-3, SC-003 |
| 4.4 | Windows: paso el ratón por encima del sello y hago clic | No se resalta y no pasa nada | US2-4, FR-006 |
| 4.5 | Abro la búsqueda y escribo «Una película con un título muy largo» | El campo es algo más estrecho que en la captura de la 1.4.0. El menú superior sigue en una sola línea, con todas las pestañas enteras, y el sello entero en su sitio. El texto se desplaza dentro del campo | US2-5, FR-007, SC-003 |
| 4.6 | Con el aviso de caducidad de la IPTV arriba | El sello en el menú superior, debajo del aviso, sin taparlo | US2-6 |
| 4.7 | Abro una ficha, una categoría o «Ver todo», «Buscar en…», la guía de un canal, «¿Quién está viendo?» y el reproductor | En ninguna sale el sello | US2-7, FR-008 |
| 4.8 | Abro «¿Cerrar sesión?» desde Ajustes | El fondo oscuro del aviso tapa el sello igual que el resto | Caso límite |

## 5. Logotipo en las pantallas de acceso y carga (US3)

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 5.1 | Recorro las siete pantallas: entrar en la cuenta, crear cuenta, he olvidado la contraseña, cambiar la contraseña, confirmar la contraseña antes de cambiar de IPTV, «Conecta tu IPTV» y la descarga del contenido | En todas, arriba, el logotipo (icono + «MyTv», con «Tv» en amarillo) donde antes estaba la palabra «MyTv» | US3-1, FR-009, SC-004 |
| 5.2 | En entrar en la cuenta, escribo mal la contraseña | Se ven enteros el logotipo, los campos, el aviso y todos los botones, sin desplazar nada (comparo con la captura de la 1.4.0) | US3-2, FR-011, SC-004 |
| 5.3 | Miro el logotipo de cerca | Sin recuadro de otro color detrás, sin halo azul alrededor de las letras ni del icono | US3-3, FR-010 |
| 5.4 | Abro la pantalla de actualización (Windows) | Con el fondo nuevo, sin logotipo | Assumptions |

## 6. Sombras y profundidad (US4)

Comparo con las capturas de la 1.4.0. **Los elementos, los sitios y los colores son los mismos**; lo que cambia son las sombras.

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 6.1 | Miro una fila y una rejilla de películas, de series y de canales | Cada carátula con una sombra suave debajo. En los canales, la sombra es la del recuadro, no la del dibujo del logo | US4-1, FR-015 |
| 6.2 | Miro una carátula sin imagen | Un hueco con degradado de los tonos de la app, con la misma sombra | FR-031, caso límite |
| 6.3 | Abro la ficha de una película y la de una serie | La portada con sombra. Cada capítulo de la lista, separado del fondo | US4-2 |
| 6.4 | Miro el panel de un canal, la guía de un canal, Ajustes y el registro de errores | Recuadros y filas con una sombra suave. En Ajustes, que no tiene recuadros, los botones con su ligera profundidad | US4-3, FR-016 |
| 6.5 | Abro el menú lateral y después «¿Cerrar sesión?» | Los dos con una sombra más marcada que el resto | US4-4, FR-017 |
| 6.6 | En el reproductor abro el menú de audio y subtítulos. Espero a «Saltar introducción» y a «Ver siguiente capítulo». Corto la red un momento para ver el aviso de reconexión | Esos recuadros con sombra, que se leen bien sobre el vídeo | US4-5, FR-016 |
| 6.7 | Miro los botones de varias pantallas y las pestañas | Una ligera profundidad. La pestaña activa se distingue como antes | US4-6, FR-018 |
| 6.8 | Abro «¿Quién está viendo?» | Avatares con sombra, también el de la inicial | US4-7, caso límite |
| 6.9 | Windows: abro el reproductor y oculto los controles | Ninguna zona oscura ni sombra sobre el vídeo | Caso límite |

## 7. Foco y movimiento (US5) · spike S-1

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 7.1 | Muevo el foco por una fila de carátulas | La carátula con el foco crece un poco, se eleva con más sombra y lleva el marco amarillo con las esquinas redondeadas. La que lo pierde vuelve a su tamaño | US5-1, FR-021 |
| 7.2 | Recorro una fila entera, de la primera a la última | Ninguna carátula enfocada se corta por un borde y ninguna tapa el título de su fila. La sombra de la primera carátula no acaba en un corte recto contra el borde izquierdo (research D-09) | US5-2, FR-022, SC-007 |
| 7.3 | Recorro una rejilla («Ver todo») de arriba abajo, incluidas la primera y la última fila | Ninguna carátula enfocada se corta, ni por arriba ni por abajo | US5-2, SC-007 |
| 7.4 | Pongo el foco en «Seguir viendo» y en una carátula con valoración | La barra, el nombre, la valoración y los datos se leen enteros | US5-3 |
| 7.5 | Recorro con el foco un botón, una pestaña, una entrada del menú lateral, un capítulo, una pista de audio, un campo de texto y el recuadro del perfil | El marco amarillo sigue su forma redondeada, sin esquinas cuadradas. No crecen | US5-4, FR-020, FR-021 |
| 7.6 | En «¿Quién está viendo?» muevo el foco entre perfiles | El avatar con el foco crece, se eleva y lleva el marco redondeado. El nombre se lee entero | FR-021 |
| 7.7 | Muevo el foco, abro y cierro el menú lateral, y abro y cierro «¿Cerrar sesión?» | Cada cambio es corto y suave: nunca de golpe, nunca lento | US5-5, FR-024 |
| 7.8 | Cambio de pantalla, desplazo una fila hasta que se mueve y uso los controles del reproductor | Sin movimiento nuevo: todo cambia como antes | FR-026 |
| 7.9 | **TV (S-1)**: repito la medida de §2 con la versión nueva | El foco llega al menos igual de lejos que con la 1.4.0, sin tirones. **Si no**: se aplica el paso siguiente de research D-14, solo en la TV, se apunta y se vuelve a medir | US5-6, FR-032, SC-008 |
| 7.10 | Pulso las flechas lo más rápido que puedo durante 10 s en Inicio | La app responde a cada pulsación. Nunca espero a que acabe una animación | US5-7, FR-025, SC-009 |
| 7.11 | Cierro «¿Cerrar sesión?» con Atrás y enseguida pulso ↓ | El foco se mueve en la pantalla al momento, mientras el aviso aún se desvanece | FR-025 |
| 7.12 | Windows con el ratón: paso por encima de 10 carátulas, 5 botones y 5 entradas del menú lateral | Las carátulas crecen, se elevan y llevan el marco redondeado. Los botones y las entradas llevan el marco, sin crecer. La marca del foco no se ve mientras uso el ratón | US5-8, FR-023, SC-010 |
| 7.13 | Windows: después del ratón, pulso una flecha | Vuelve a verse el foco donde estaba, con su marco y su tamaño (spec 008) | FR-023 |

## 8. Tipografía y degradados (US6)

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 8.1 | Miro Inicio, una ficha, Ajustes y «Ver todo» | Los títulos de pantalla, de fila, de ficha y de sección se distinguen claramente del texto normal. Año, duración y categoría se distinguen de los nombres | US6-1, FR-027 |
| 8.2 | Comparo con las capturas de la 1.4.0 | Ningún texto más pequeño. Ninguno cortado con «…» donde antes se veía entero (nombres de carátulas, pestañas, títulos de fila) | US6-2, FR-028 |
| 8.3 | Miro el fondo de Inicio, de una ficha y de las pantallas de acceso | Un degradado suave, algo más claro arriba, no un color plano. Los textos se leen igual. **En la TV**: sin franjas visibles. Si se ven, research D-14, paso 4 | US6-3, FR-029 |
| 8.4 | Reproduzco un vídeo con una escena muy clara (nieve, cielo) y saco los controles. En un canal, saco la información de directo | El título, el tiempo, los botones y la información de directo se leen bien | US6-4, FR-030, SC-012 |
| 8.5 | Miro una carátula sin imagen | Un hueco cuidado, con degradado de los tonos de la app | US6-5, FR-031 |

## 9. Windows a pantalla completa en un monitor grande

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 9.1 | Pongo MyTv a pantalla completa en el monitor 4K y miro Inicio y la pantalla de entrar en la cuenta | El sello, el logotipo y las sombras, nítidos, sin bordes borrosos ni dientes de sierra | SC-011, caso límite |

## 10. En inglés

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 10.1 | Cambio la app a inglés y repito 4.1 a 4.5 y 5.1 a 5.2 | El mismo resultado. El campo de búsqueda puede quedar algo más ancho que en español, porque las pestañas son más cortas, pero nunca más que en la 1.4.0 | SC-013, US2-8, US3-4 |

## 11. Publicación e instalación a mano en la TV

Con la versión 1.5.0, siguiendo [docs/publicar-version.md](../../docs/publicar-version.md).

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 11.1 | `npm run publish:version` | El resumen dice: Windows «la recibirá sola», TV «HAY QUE INSTALARLA A MANO» | FR-003, D-03 |
| 11.2 | En Windows, con la 1.4.0, abro MyTv | Se actualiza sola, como siempre | FR-003 |
| 11.3 | En la TV, con la 1.4.0, abro MyTv | Se abre la 1.4.0 y un aviso dice que la nueva hay que instalarla desde el ordenador. Sale una vez | US1-3, SC-002 |
| 11.4 | Instalo el paquete en la TV siguiendo la guía | La instalación termina como siempre | SC-002 |
| 11.5 | Abro MyTv tras instalar | Mis datos (cuenta, perfiles, Seguir viendo) siguen ahí. A la vez: el icono nuevo, el sello en Inicio y el acabado nuevo | SC-002 |

> Para probar 11.3 sin publicar se puede usar `tools/tv-feed.mjs`, como en la spec 006 (quickstart 6.5). Con el icono cambiado, la versión de prueba ya tiene otro cargador: no hace falta `--manual`.

## 12. Comparación final con el usuario

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 12.1 | Hago las mismas 10 capturas de §2 con la versión nueva y las pongo al lado de las de la 1.4.0 | En las 10, los mismos elementos en el mismo sitio y en el mismo orden, y los mismos colores. Solo cambian de tono, con un degradado sutil, el fondo (algo más claro arriba), «Ver todo» y los huecos sin imagen | SC-005, FR-012, FR-013, FR-029, FR-031 |
| 12.2 | En esas capturas, miro las carátulas, los paneles, el menú lateral abierto y el aviso | Separados del fondo por una sombra en las 10 pantallas donde aparecen | SC-006 |
| 12.3 | El usuario compara las dos versiones | Considera que la nueva se ve más cuidada y profesional en las 10, sin echar en falta nada | SC-014 |

---

## Registro de validaciones

| Sección | Fecha | Resultado | Notas |
|---|---|---|---|
| 2 | 2026-12-22 | Omitida | Sin capturas ni medida de la 1.4.0 (T003, T004): decisión del usuario. S-1 se decidió a ojo. |
| 3 (S-2) | 2026-12-22 | Correcto | Variante A. Hizo falta apagar, desenchufar y encender la TV para ver el icono nuevo. Instalado encima, los datos se conservan. |
| 4 | 2026-12-22 | Correcto | Sello bien en la TV (T018) y en Windows (T017). Sin anchos apuntados del campo de búsqueda. |
| 5 | 2026-12-22 | Correcto | Logotipo bien en la TV (T023) y en Windows (T022). |
| 6 | 2026-12-22 | Correcto | Windows (T029), validado por el usuario. |
| 7 (S-1) | 2026-12-22 | Correcto | El primer paquete iba lento en la TV. Con el paso 1 de D-14 ampliado (todas las transiciones de foco a none, solo TV) «ya se ve fluido» (T038). Windows (T026, T037) bien. Sin medida de la 1.4.0. |
| 8 | 2026-12-22 | Correcto | Sin franjas en el degradado de la TV (T043) y Windows bien (T042). |
| 9 | 2026-12-22 | No hecha | Windows a pantalla completa en un monitor grande (T045): no se hizo; no bloqueaba la publicación. |
| 10 | 2026-12-22 | No hecha | Inglés: no se anotó una revisión aparte; sin textos nuevos en la app. |
| 11 | 2026-12-22 | Correcto | 1.4.0 repuesta en la TV (T048); 1.5.0 publicada con «HAY QUE INSTALARLA A MANO» para la TV (11.1) e instalada a mano (T050). 11.2 comprobado: la app de Windows instalada (1.4.0) se actualizó sola a la 1.5.0. El aviso de 11.3 no se anotó expresamente. |
| 12 | 2026-12-22 | Omitida | Comparación final con la 1.4.0 (T046): decisión del usuario, sin capturas de antes. |
