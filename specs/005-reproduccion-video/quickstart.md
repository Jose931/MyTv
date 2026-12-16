# Guía de validación: mejoras en la reproducción y en Seguir viendo

**Feature**: [spec.md](./spec.md) · **Contratos**: [contracts/](./contracts/) · **Datos**: [data-model.md](./data-model.md)

- Las secciones 1 a 3 son para el responsable del desarrollo.
- Las secciones 4 a 10 se hacen **solo usando la app** (Principio IV), con el mando en la TV y con teclado y ratón en Windows. La única excepción es la versión de diagnóstico que se usa en la sección 4: la prepara antes el responsable del desarrollo.

---

## 1. Requisitos previos

- Lo mismo que en las specs 001 y 004: `npm install`, `mpv.exe` en su carpeta y la TV en modo desarrollador.
- La cuenta de IPTV solo admite **una conexión**: no se puede probar en los dos dispositivos a la vez.
- El servicio de cuentas **no** hay que publicarlo de nuevo.

## 2. Comprobaciones automáticas

```powershell
npm test          # incluye los casos M-01 a M-13 de contracts/momentos.md
npm run typecheck
npm run build
```

Resultado esperado: todo en verde.

## 3. Probar en local

Con el proveedor simulado, que también responde como TheIntroDB:

```powershell
npm run mock -- --media C:\ruta\video.mp4 --duration 600   # duración real del vídeo, en segundos
npm run service:dev
$env:MYTV_INTRO_URL = "http://localhost:8787/v4"
npm run dev:windows
```

| Serie simulada | Qué prueba |
|---|---|
| Agentes Especiales | Introducción y créditos conocidos |
| La Comisaría | Sin identificador |
| Misterios de Medianoche | Con identificador y sin datos |
| La Casa del Faro | Datos de un vídeo con otra duración |
| Galaxia Lejana | La base de datos no responde |

**Capítulo que ya no existe** (T026): con el servidor en marcha, dejo a medias el capítulo 2 de la temporada 2 de Agentes Especiales y lo borro de `tools/mock-data/catalog.json`. Al elegir la serie en Seguir viendo, la ficha se abre por la primera temporada, sin errores y con algo seleccionado. Después, deshacer el cambio en el fichero.

`MYTV_INTRO_URL` solo vale para esa ventana de PowerShell. Ciérrala antes de empaquetar.

Empaquetar e instalar: `npm run package:windows`, `npm run package:webos` y `npm run install:webos`.

**Después de instalar, en cada dispositivo**: Ajustes → Actualizar contenido. Sin ese paso, "Saltar introducción" puede tardar hasta 24 horas en aparecer (research D-05).

---

## 4. Fluidez (US1)

### 4.1 Antes de cambiar nada

Se hace con la versión de diagnóstico (`node tools/build.mjs --platform <webos|windows> --diag`). Elige una película y un canal, y apúntalos: después se repite con los mismos.

| Prueba (30 min) | Contenido | Segundos hasta que empieza | Tirones que he visto | Tirones que marca la app, por tipo |
|---|---|---|---|---|
| Película en la TV | | | | |
| Canal en la TV | | | | |
| Película en Windows | Dragonheart 4 | unos 5 (una vez, 8,6) | Ninguno | |
| Canal en Windows | | unos 3 | Ninguno | |

En cada dispositivo, desde un canal, paso al siguiente 5 veces y apunto los segundos que tarda en verse cada uno. Apunto también el primer canal: después se repite con los mismos.

| Cambio de canal | Primer canal | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| En la TV | | | | | | |
| En Windows | | | | | | |

**Windows, 2026-12-16**: el usuario da las pruebas por buenas. Los canales tardan unos 3 segundos de media, sin apuntar cada cambio; la comparación de FR-003 se hace con esa media.

**TV, 2026-12-16**: unos 3,5 segundos de media en empezar. Faltan los tirones.

Con los datos de los tirones se elige la corrección en research D-03.

### 4.2 Después de la corrección

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 4.2.1 | Repito las cuatro pruebas con el mismo contenido | Como máximo 1 tirón en cada una | SC-001 |
| 4.2.2 | Si una no lo cumple, pongo ese contenido en otro reproductor del mismo dispositivo | Si allí también da tirones, vienen del proveedor o de la conexión | SC-001 |
| 4.2.3 | Repito los 5 cambios de canal y comparo los segundos con las dos tablas de 4.1 | Como máximo 2 más que antes, al empezar y al cambiar de canal | FR-003 |
| 4.2.4 | Durante un vídeo, muestro y oculto los controles 10 veces | La imagen no da tirones | US1-3 |
| 4.2.5 | Desconecto la red 20 segundos con una película y con un canal | "Reconectando…" y después sigue | US1-4 |
| 4.2.6 | En la TV, dejo una película en pausa 5 minutos y la reanudo | Durante la pausa no sale "Reconectando…" ni se reanuda sola | research D-02 |

## 5. Retomar desde la ficha (US2)

Preparación: dejo a medias 2 películas y 3 series (una, en la temporada 2).

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 5.1 | Elijo los 5 títulos en Seguir viendo: unos en la fila de inicio y otros en el menú lateral | Siempre la ficha. En las series, la temporada y el capítulo en que me quedé están seleccionados | SC-002 |
| 5.2 | En una película pulso Continuar | Sigue sin preguntar | US2-7 |
| 5.3 | Pulso Reproducir | Un cuadro con el minuto, con Retomar seleccionado | US2-3 |
| 5.4 | Pulso Atrás | Sigo en la ficha, con el mismo minuto | US2-6 |
| 5.5 | Reproducir → Retomar | Empieza a menos de 10 segundos de ese minuto | SC-003 |
| 5.6 | Reproducir → Desde el principio, y salgo antes de 10 segundos | Empieza en el minuto 0. La ficha conserva el minuto de antes | SC-003, Edge Cases |
| 5.7 | En una serie, pulso OK en el capítulo a medias y después en otro | En el primero pregunta; en el otro empieza sin preguntar | US2-4, US2-8 |
| 5.8 | Abro la ficha de un título a medias desde el buscador | Lo mismo que desde Seguir viendo | FR-009 |
| 5.9 | En la ficha de un título a medias, desconecto la red, elijo Retomar y la vuelvo a conectar antes de un minuto | "Reconectando…" y después empieza en el minuto guardado, no desde el principio | FR-009 |
| 5.10 | Abro la ficha de una película a medias en un dispositivo. En el otro la veo unos minutos más, salgo y espero 30 segundos. En el primero cambio a otra ventana (en la TV, botón de inicio), vuelvo a MyTv y pulso Reproducir | El cuadro muestra el minuto nuevo | Edge Cases |
| 5.11 | Elijo en Seguir viendo una serie y me fijo mientras carga la ficha. Salgo del vídeo y me vuelvo a fijar. Repito sin red | Siempre hay algo seleccionado: primero un botón y, al llegar los episodios, el capítulo guardado. Sin red se queda en el botón y el mando responde | SC-011 |

## 6. Salir del vídeo (US3)

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 6.1 | En una película, pulso Atrás, después Parar y después "← Atrás" en los controles. En Windows, también Esc | Siempre el cuadro con el minuto y el vídeo en pausa | SC-004 |
| 6.2 | Cancelo | El vídeo sigue | US3-3 |
| 6.3 | Pauso, pulso Atrás y cancelo | Sigue en pausa | US3-3 |
| 6.4 | Confirmo | Vuelvo a la ficha, que ofrece retomar en ese minuto (10 segundos de diferencia como máximo) | SC-004 |
| 6.5 | En un canal pulso Atrás | Salgo sin preguntas | US3-4 |
| 6.6 | Pulso Atrás mientras carga. Después, sin red, elijo Retomar en un título a medias y pulso Atrás cuando sale "Reconectando…" | Las dos veces salgo sin preguntas, y la ficha conserva el minuto | Edge Cases |
| 6.7 | Desconecto la red, espero a "Reconectando…" y pulso Atrás. Dejo el cuadro abierto más de un minuto | Sale el cuadro. Al fallar la reconexión, se cierra y sale el error | Edge Cases |
| 6.8 | Dejo que termine un capítulo y, durante "Siguiente episodio en 10 s", pulso Atrás | Se cancela y vuelvo a la ficha sin preguntas | Edge Cases |
| 6.9 | En la TV, con el cuadro de salir abierto, pulso el botón de inicio del mando y vuelvo a MyTv pasados 30 minutos. Repito con el cuadro de Retomar de una ficha | "¿Quién está viendo?", sin ningún cuadro encima | Edge Cases |
| 6.10 | Avanzo una película hasta pasar el 95 %, pulso Atrás y confirmo | Sale el cuadro con el minuto. La película ya no está en Seguir viendo | Edge Cases |

## 7. Audio y subtítulos (US4)

Preparación: una serie con al menos 2 audios y subtítulos.

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 7.1 | Marco otro audio y pulso Atrás | Sigue sonando el de antes | SC-006 |
| 7.2 | Marco otro audio y otros subtítulos, los contiguos a los marcados, y pulso Aceptar, contando las pulsaciones. Repito cambiando solo el audio | Cambian los dos a la vez, con 7 como máximo. Solo el audio, con 6 como máximo. El vídeo sigue en el mismo punto | SC-006 |
| 7.3 | Salgo, retomo el capítulo y paso al siguiente | Siempre suena y se lee lo elegido | SC-005 |
| 7.4 | Elijo "Desactivados", salgo y retomo | Sin subtítulos | US4-6 |
| 7.5 | Veo un capítulo que no tiene ese idioma y después otro que sí | El primero, con lo suyo por defecto; el segundo, con mi elección | US4-7 |
| 7.6 | Abro ese título en el otro dispositivo | La misma elección, si el dispositivo ofrece esa pista | FR-015 |
| 7.7 | En una película elijo otro audio y otros subtítulos, y salgo. La abro con Retomar y después con Desde el principio | Las dos veces, con lo elegido | US4-4 |
| 7.8 | En un canal con varias pistas marco otra y pulso Atrás. Repito con Aceptar. Después cambio de canal y vuelvo | Con Atrás no cambia nada; con Aceptar se aplica. Al volver al canal, lo suyo por defecto | FR-012, FR-015 |

## 8. Dejar de ver (US5)

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 8.1 | Abro la ficha de un título a medias y la de otro que no lo está | "Dejar de ver" solo en el primero | US5-1, US5-2 |
| 8.2 | Pulso "Dejar de ver" y cancelo | No cambia nada | US5-5 |
| 8.3 | Lo pulso y confirmo, en una película y en una serie | Sigo en la ficha, sin ese botón ni Continuar. Ya no está en Seguir viendo. Si era favorito, lo sigue siendo | SC-007, FR-017 |
| 8.4 | Espero 30 segundos y abro la app en el otro dispositivo | Tampoco está allí | SC-007 |
| 8.5 | Lo reproduzco | Empieza desde el principio, con el audio y los subtítulos por defecto | US5-6 |

## 9. Siguiente capítulo e introducción (US6 y US7)

Series con datos comprobados el 2026-12-16 (temporada 1, capítulo 2): Breaking Bad, Friends, Juego de Tronos, Dark y The Crown. Sin datos: Aquí no hay quien viva.

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 9.1 | Veo el final de 5 capítulos que tienen otro después, uno de ellos sin datos | El botón sale siempre antes del final; sin datos, a falta de 60 segundos | SC-008 |
| 9.2 | Lo pulso | El siguiente empieza desde el principio en menos de 10 segundos, y no en pausa | SC-008 |
| 9.3 | No lo pulso | Al terminar sale "Siguiente episodio en 10 s", y el siguiente empieza solo | FR-020 |
| 9.4 | Con el botón en pantalla, salgo y confirmo | En la ficha está seleccionado el capítulo siguiente, sin empezar | US6-6 |
| 9.5 | En cuanto sale el botón, cuento 3 segundos y cierro la app (o apago la TV) | Al volver, Seguir viendo está en el siguiente | FR-020a, Edge Cases |
| 9.6 | Con el botón en pantalla, retrocedo 5 minutos, espero 15 segundos y salgo | Se guarda el minuto del capítulo actual | Edge Cases |
| 9.7 | Veo el último capítulo de una serie y el final de una película | No sale el botón | US6-5 |
| 9.8 | En 5 capítulos con "Saltar introducción", lo pulso | En al menos 4 queda a menos de 5 segundos del final real. El botón desaparece | SC-009 |
| 9.9 | No lo pulso; después retrocedo hasta la introducción | Desaparece al terminar y vuelve a salir al retroceder | US7-3, Edge Cases |
| 9.10 | Veo un capítulo sin datos y una película | No sale el botón ni ningún aviso, y el vídeo empieza igual de rápido | SC-010 |
| 9.11 | Con subtítulos activados, miro los dos botones con los controles ocultos y a la vista | No tapan los subtítulos ni la barra | FR-025 |
| 9.12 | Con los controles ocultos, pulso OK cuando sale un botón. Repito con los controles a la vista | Primero pulsa el botón. Después, la selección no se mueve del control en el que estaba | FR-025 |
| 9.13 | Veo el final de un capítulo con datos de los créditos | "Ver siguiente capítulo" sale cuando empiezan los créditos, no a falta de 60 segundos | US6-1 |
| 9.14 | Miro la imagen mientras aparecen y desaparecen los botones | No da tirones | US1-3 |

## 10. Mando e idioma

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 10.1 | Repito 5 a 9 en la TV solo con el mando | Siempre veo qué está seleccionado | SC-011 |
| 10.2 | Cambio el idioma a inglés y repaso las pantallas, los cuadros y los botones nuevos | Ningún texto en español | SC-011 |

## 11. Antes de dar la spec por terminada

- [x] Eliminados `src/app/player/diag.ts` y la opción `--diag` (research D-01).
- [ ] Leídas las condiciones de uso de TheIntroDB (research D-04). **Sin leer**: el usuario decide seguir (2026-12-16); ver plan.md.
- [x] Revisión contra los cinco principios de la constitución (resultado en plan.md).
