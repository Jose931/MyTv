# Guía de validación: menú lateral y nuevo menú superior con búsqueda

**Feature**: [spec.md](./spec.md) · **Contratos**: [contracts/](./contracts/) · **Datos**: [data-model.md](./data-model.md)

Esta guía sirve para comprobar que la feature funciona de principio a fin:

- Las secciones 1 a 3 son para el responsable: preparan el equipo y los datos.
- Las secciones 4 a 8 se hacen **solo usando la app**, con el mando en la TV o con el teclado y el ratón en Windows, como pide el Principio IV.

---

## 1. Requisitos previos

- Node.js y las dependencias instaladas (`npm install`).
- Para Windows: `mpv.exe` en `windows/resources/mpv/` (ver el README de esa carpeta).
- Para la TV: la TV LG en modo desarrollador y emparejada con `ares-setup-device`, como en la spec 001.
- Los 10 logos en `assets/platforms/`, con su procedencia anotada en `assets/platforms/LEEME.md`.

## 2. Comprobaciones automáticas

```powershell
npm test          # incluye tests/unit/side-menu.test.ts y la paridad de textos ES/EN
npm run typecheck
npm run build     # falla si falta algún logo de plataforma
```

Resultado esperado: todo en verde.

## 3. Preparar los datos de prueba

El servidor simulado ([tools/mock-data/catalog.json](../../tools/mock-data/catalog.json)) incluye categorías pensadas para esta feature (research D-16):

- **Series**: "ES | Netflix", "Series HBO Max", "DISNEY+", "Primera temporada" y "Netflix y HBO".
- **Películas**: "4K UHD", "Ciencia Ficción", "Películas 2024", una con un nombre muy largo y más de 30 categorías en total.

```powershell
npm run mock          # servidor Xtream simulado
npm run dev:windows   # en otra ventana: la app de escritorio
```

Para la TV:

```powershell
npm run package:webos
npm run install:webos
```

Inicia sesión con la cuenta del servidor simulado.

Con la cuenta recién iniciada, sin favoritos ni nada a medias, haz primero las comprobaciones de **"Entradas vacías"** (§5). Si la cuenta ya tiene datos de pruebas anteriores, quita los favoritos desde las fichas y ve hasta el final lo que esté a medias.

Después, desde las fichas:

- añade a Favoritos **una película, una serie y un canal**;
- deja **una película y un episodio** a medias (reproduce más de 10 segundos y sal).

## 4. Menú superior y lupa (US2)

| # | Hago | Veo | Comprueba |
|---|------|-----|-----------|
| 4.1 | Abro la app ya identificado | La pestaña activa es **Todo**. Arriba, en este orden: "🔍 Buscar", "Todo", "Películas", "Series", "Canales en directo", "Ajustes". No hay pestaña "Buscar" aparte | FR-001, FR-002, SC-001 |
| 4.2 | Voy a la pestaña Series y pulso "🔍 Buscar" | Aparece un campo de texto dentro de la barra superior, listo para escribir. "Series" sigue marcada | FR-003, FR-004 |
| 4.3 | Escribo el título exacto de una **película** | Al momento de dejar de escribir, el contenido de Series se sustituye por las filas "Películas" y "Series". La película aparece. El menú lateral no se ve. Con el foco en la primera tarjeta de los resultados, pulso ←: no pasa nada | FR-005, FR-006, SC-004 |
| 4.4 | Escribo algo que no existe ("zzzz") | "No se han encontrado resultados" | FR-008 |
| 4.5 | Antes de buscar, dejo el foco en la 3.ª fila, 4.ª tarjeta de Series; subo a 🔍, busco algo y luego borro todo el texto | El campo se cierra, veo Series igual que antes, con la misma fila desplazada | FR-007, SC-005 |
| 4.6 | Repito 4.5, pero cierro con Atrás (Esc en el teclado) | Igual que 4.5 | FR-007 |
| 4.7 | Con resultados en pantalla, pulso "Películas" en el menú superior | La búsqueda se cierra y veo la pestaña Películas | Edge Cases |
| 4.8 | En Películas pulso "Buscar en Películas" | Se abre la búsqueda de siempre, solo de películas | FR-009 |
| 4.9 | Busco con la lupa, abro una película de los resultados y vuelvo con Atrás | Vuelvo a los mismos resultados | research D-15 |
| 4.10 | Al abrir la app, sin bajar al contenido, pulso 🔍, escribo algo y borro el texto. Repito llegando a la barra con ↑ desde el menú lateral | En los dos casos el foco queda en "🔍 Buscar", y el menú lateral no se abre | FR-007 |

## 5. Menú lateral por pestaña (US1)

### Entradas vacías (hacer antes de preparar los datos de §3)

| # | Hago | Veo | Comprueba |
|---|------|-----|-----------|
| 5.23 | Elijo ♥ Favoritos en Canales en directo | "Aún no tienes favoritos", y el foco está en "Canales en directo" del menú superior. Pulso ↓: el menú lateral se abre con el foco en ♥ Favoritos | FR-014, FR-018a, FR-028, research D-15 |
| 5.24 | Elijo ▶ Seguir viendo en Series | "No tienes nada a medias" | FR-028 |
| 5.29 | Abro la ficha de una película, abro el menú lateral y elijo ▶ Seguir viendo | La ficha se cierra, veo "No tienes nada a medias" y el foco está en "Películas" del menú superior | FR-010a, FR-028, research D-15 |

### Con los datos de §3 preparados

| # | Hago | Veo | Comprueba |
|---|------|-----|-----------|
| 5.1 | Abro Películas y miro la izquierda | Una columna estrecha con ♥, ▶ y una abreviatura por categoría ("ACC", "COM", "CF", "4K", "2024"…), sin nombres. "2024" cabe entero en su recuadro | FR-015, FR-019, FR-020 |
| 5.2 | Con el foco en la primera tarjeta, pulso ← | El menú se despliega **por encima** del contenido, que no se mueve, y veo el nombre junto a cada distintivo. El foco está en la primera categoría | FR-016, FR-017, SC-003 |
| 5.3 | Cuento pulsaciones: desde la primera tarjeta, ←, ↓ hasta la 10.ª categoría y OK | Como mucho **12** pulsaciones (deben salir 11) | SC-002 |
| 5.4 | Elijo "Acción" | El menú se cierra. Veo solo películas de Acción en rejilla, con el título "Acción", y el foco en la primera. En el menú cerrado, "ACC" queda marcada | FR-023, FR-025 |
| 5.5 | Abro el menú y pulso → | El menú se cierra y el foco vuelve a la misma tarjeta | FR-018 |
| 5.6 | Abro el menú y pulso Atrás | Igual que 5.5 | FR-018 |
| 5.7 | Abro el menú, subo hasta la primera entrada (♥) y pulso ↑ | El menú se cierra y el foco está en "Películas" del menú superior | FR-018a |
| 5.8 | Desde ahí pulso ↓ | El foco va al contenido, no al menú lateral | FR-018a |
| 5.9 | En el menú, bajo hasta la última entrada y pulso ↓ otra vez | No pasa nada (no vuelve al principio). Mientras bajaba, la lista se desplazaba para que siempre se viera la entrada enfocada | FR-018a, FR-022 |
| 5.10 | Con la rejilla de Acción en pantalla, pulso Atrás | Vuelvo a la vista general de Películas (una fila por categoría) | FR-027 |
| 5.11 | Elijo de nuevo Acción y pulso la pestaña "Películas" del menú superior | Vuelvo a la vista general | FR-027 |
| 5.12 | En Películas elijo ♥ Favoritos y luego ▶ Seguir viendo | Solo la película favorita; solo la película a medias, con su barra de progreso | FR-012, SC-007 |
| 5.13 | Elijo la película de Seguir viendo | Se reproduce desde donde la dejé | FR-026 |
| 5.14 | En Series elijo ♥ Favoritos y ▶ Seguir viendo | Solo la serie favorita; solo el episodio a medias, con "T… E…" | SC-007 |
| 5.15 | Abro el menú de Canales en directo | ♥ Favoritos y las categorías de canales, **sin** Seguir viendo | FR-013 |
| 5.16 | Elijo una categoría de canales | Rejilla de canales, con el panel de información del canal enfocado arriba | Supuestos |
| 5.17 | Abro Ajustes | No hay menú lateral | FR-010 |
| 5.18 | En Películas, abro la ficha de una película, luego "Ver todo" de una categoría y luego "Buscar en Películas" | En las tres pantallas sigue el menú lateral de Películas | FR-010, US1-11 |
| 5.19 | Desde la ficha de una película, abro el menú lateral y elijo "Comedia" | La ficha se cierra y veo la rejilla de Comedia en Películas | FR-010a |
| 5.20 | En una ficha, abro el menú y pulso ↑ en la primera entrada | No pasa nada | research D-15 |
| 5.21 | Reproduzco algo | En el reproductor no hay menú lateral | FR-010 |
| 5.22 | En una película con un nombre de categoría muy largo, abro el menú | El nombre se corta con "…" sin salirse del menú | FR-022 |
| 5.30 | En la rejilla de Acción voy a la 2.ª fila, 3.ª tarjeta, abro la ficha y vuelvo con Atrás | Veo la rejilla de Acción con el foco en la misma tarjeta | research D-12 |

### Ratón (Windows) o puntero del mando (TV)

| # | Hago | Veo | Comprueba |
|---|------|-----|-----------|
| 5.25 | Paso el ratón por encima del menú lateral | Se despliega | FR-016, US1-6 |
| 5.26 | Saco el ratón | Se cierra y el foco queda donde estaba antes | FR-018, US1-6 |
| 5.27 | Hago clic en una categoría | Rejilla de esa categoría | FR-025 |
| 5.28 | Abro el menú con ←, paso el ratón por encima y lo saco | El menú sigue abierto y el foco sigue en el menú | FR-018 |

## 6. Menú lateral de Todo (US3)

| # | Hago | Veo | Comprueba |
|---|------|-----|-----------|
| 6.1 | En Todo, abro el menú lateral | Solo "♥ Favoritos" y "▶ Seguir viendo" | FR-011 |
| 6.2 | Elijo Favoritos | La película, la serie y el canal favoritos juntos, del más reciente al más antiguo, y nada más | SC-006 |
| 6.3 | Elijo Seguir viendo | La película y el episodio a medias, con barra de progreso. Al elegir uno se reproduce desde donde lo dejé | FR-026 |
| 6.4 | Vuelvo con Atrás a la vista general de Todo | Filas "Seguir viendo", "**Favoritos**", "Películas añadidas recientemente", "Series añadidas recientemente" y "Canales en directo" | FR-024, FR-029 |

## 7. Logos en Series (US4)

| # | Hago | Veo | Comprueba |
|---|------|-----|-----------|
| 7.1 | Abro Series y miro el menú cerrado | "ES \| Netflix" y "Netflix y HBO" muestran el logo de Netflix; "Series HBO Max", el de HBO Max; "DISNEY+", el de Disney+ | FR-021, SC-008 |
| 7.2 | Miro "Primera temporada" y "Series de comedia" | Abreviaturas "PT" y "SDC", sin logo | FR-021 |
| 7.3 | Despliego el menú | Cada logo va acompañado del nombre completo de la categoría | US4-3 |
| 7.4 | Abro Películas | Ninguna categoría de películas lleva logo, aunque mencione una plataforma | Supuestos |

## 8. Favoritos, datos e idioma

| # | Hago | Veo | Comprueba |
|---|------|-----|-----------|
| 8.1 | Abro la ficha de una película | Botón "Añadir a Favoritos" o "Quitar de Favoritos"; en ningún sitio pone "Mi lista" | FR-029 |
| 8.2 | Instalo la nueva versión encima de la anterior, con cosas en "Mi lista" | Todas aparecen en Favoritos | SC-009 |
| 8.3 | En Ajustes elijo English y recorro el menú superior, el menú lateral y los mensajes de vacío | Todo en inglés ("Search", "Favorites", "Continue watching", "You have no favorites yet"…) | FR-031, SC-010 |
| 8.4 | Elijo una categoría en Películas, voy a Ajustes y pulso "Actualizar contenido" | Al terminar estoy en Ajustes. Al volver a Películas veo la vista general, y el menú lateral tiene las categorías actualizadas | Edge Cases |

## 9. Cierre

- Repasar las secciones 4, 5, 6 y 7 completas **en la TV** con el mando (FR-030); las filas 5.25–5.28, con el puntero del mando. En la sección 7, comprobar que los logos se ven nítidos y centrados en su caja clara.
- Revisar la feature contra los cinco principios de la constitución antes de darla por terminada.
