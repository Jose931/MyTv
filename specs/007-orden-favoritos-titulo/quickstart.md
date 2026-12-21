# Guía de validación: ordenar el contenido, canales favoritos desde el panel y título en el reproductor

**Feature**: [spec.md](./spec.md) · **Contratos**: [contracts/](./contracts/) · **Datos**: [data-model.md](./data-model.md)

- Las secciones 1 y 2 son para el responsable del desarrollo.
- Las secciones 3 a 7 se hacen **solo usando la app** (Principio IV): con el mando en la TV y con teclado y ratón en Windows.

---

## 1. Requisitos previos y comprobaciones automáticas

- Lo mismo que en las specs anteriores: `npm install`, `mpv.exe` en su carpeta y la TV en modo desarrollador.
- La cuenta de IPTV solo admite **una conexión**: no se puede probar en los dos dispositivos a la vez.
- El servicio de cuentas **no** hay que publicarlo de nuevo.

```powershell
npm test          # incluye los casos de contracts/orden.md (S-, P-, año, episodios, valoración)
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

El catálogo simulado (`tools/mock-data/catalog.json`) incluye estos casos:

| Datos simulados | Qué prueba |
|---|---|
| Saga con el año en el nombre, desordenada, con una copia repetida | Orden por fecha y empates (US1-3) |
| "1917 - 2019", "2012 (2009)", "Blade Runner 2049" y una película sin año | Regla del año del nombre y títulos sin año al final |
| Películas y series con valoración con decimales, 0, vacía y nula | Orden por valoración y "★" en las tarjetas |
| Series con `releaseDate` en la lista | El año sale del catálogo |
| Episodios "Serie - S01E02 - Título [1080p]", "Serie S01E03" y "Serie - S01E04 - Episodio 4" | Título en el reproductor (US2) |

Empaquetar e instalar: `npm run package:windows`, `npm run package:webos` y `npm run install:webos`.

**Después de instalar, en cada dispositivo**: Ajustes → Actualizar contenido. Sin ese paso, el orden por fecha de las series puede usar solo el año del nombre durante 24 horas como mucho (research D-02).

---

## 3. Ordenar (US1)

Con el proveedor real, primero en Windows y después en la TV.

| # | Hago | Veo | ✔ |
|---|---|---|---|
| 3.1 | Abro Películas, elijo una categoría en el menú lateral | Encima de la rejilla, el botón "Orden: Orden de siempre" | |
| 3.2 | Pulso OK en el botón | La ventana "Ordenar por" con Valoración, Fecha: más antigua primero, Fecha: más reciente primero, Alfabético A–Z y Orden de siempre. Esta última lleva ✓ y tiene el foco | |
| 3.3 | Pulso Atrás | Se cierra, el botón sigue igual y la lista no cambia (FR-011) | |
| 3.4 | Pulso la lupa, escribo "Harry Potter", elijo el desplegable → "Fecha: más antigua primero" | En la fila de Películas: la piedra filosofal (2001), la cámara secreta (2002), el prisionero de Azkaban (2004), el cáliz de fuego (2005), la Orden del Fénix (2007), el misterio del príncipe (2009), Reliquias 1 (2010) y Reliquias 2 (2011). **SC-001** | |
| 3.5 | Elijo "Fecha: más reciente primero" | El orden contrario. Las que no tienen año siguen al final | |
| 3.6 | En la misma búsqueda | Películas y series siguen en filas separadas, cada una con su orden (FR-009) | |
| 3.7 | Abro una categoría de Series y elijo "Valoración" | Recorro las 20 primeras tarjetas: cada "★" es igual o menor que el anterior, y las que no tienen "★" no aparecen antes. **SC-002**, también en una categoría de Películas | |
| 3.8 | Abro otra categoría de Películas, y después "Buscar en Series" y escribo algo | Ya salen por valoración: el botón dice "Orden: Valoración" (US1-7) | |
| 3.9 | Elijo "Alfabético A–Z" | Por nombre. Las que empiezan con tilde van con su letra (Á con A) | |
| 3.10 | Cierro MyTv y la vuelvo a abrir con el mismo perfil | Las categorías siguen en el último orden elegido. **SC-004** | |
| 3.11 | Cambio a otro perfil que nunca ha elegido orden | Ve "Orden de siempre". Al volver al primero, sigue con el suyo | |
| 3.12 | Miro Favoritos, Seguir viendo, las filas de Todo y de cada pestaña, la pestaña Canales y "Buscar en Canales" | No hay desplegable (FR-002) | |
| 3.13 | Miro tarjetas de películas y series en inicio, Favoritos, Seguir viendo y búsquedas | Las que tienen valoración muestran "★ 7,0" o similar a la derecha del nombre. Las que no la tienen, nada. Ninguna muestra el año | |
| 3.14 | Busco un título con nombre muy largo y valoración | La valoración se ve entera y el nombre se corta con "…" | |
| 3.15 | En la pestaña Películas, abro "Ver más" en la fila de una categoría | Junto a "Buscar en esta categoría", detrás de él, el botón "Orden: …" con el orden del perfil. ↓ baja a la rejilla y ↑ desde la primera fila vuelve al botón. Elijo "Alfabético A–Z": la rejilla se ve desde el primer título, ya ordenada, y el foco sigue en el botón | |
| 3.16 | En esa categoría pulso "Buscar en esta categoría" y escribo algo | Bajo el campo de texto, el botón "Orden: Alfabético A–Z", y los resultados salen en ese orden. Si borro el texto, el botón desaparece | |

### Rapidez en la TV (SC-003)

| Prueba | Pulsaciones desde el botón | Segundos hasta verse reordenada | ✔ |
|---|---|---|---|
| Categoría más grande de Películas (unos 8 600 títulos): de "Orden de siempre" a "Alfabético A–Z" | | | |
| La misma: a "Valoración" | | | |
| La misma: a "Fecha: más antigua primero" | | | |
| Lupa con la búsqueda "a": a "Fecha: más reciente primero" | | | |

Resultado esperado: cada cambio cuesta 6 pulsaciones como mucho, se ve en menos de 2 segundos y la app no se queda colgada. Pasar a una opción contigua cuesta 3.

## 4. Título en el reproductor (US2)

| # | Hago | Veo | ✔ |
|---|---|---|---|
| 4.1 | Reproduzco una película y pulso una tecla | Arriba a la izquierda, bajo "← Atrás", el nombre de la película | |
| 4.2 | Espero a que se oculten los controles | El título desaparece con ellos | |
| 4.3 | Reproduzco un episodio con título, por ejemplo uno de Veep | "Veep 1080p · T1 E2 · Yogur helado" | |
| 4.4 | Reproduzco un episodio sin título, por ejemplo uno de Trinity | "Trinity (2026) 1080p · T1 E1" | |
| 4.5 | Paso al siguiente episodio con "Ver siguiente capítulo" y después con la cuenta atrás | El título muestra el episodio nuevo | |
| 4.6 | Con el título a la vista, uso "← Atrás" y "Audio y subtítulos" | Funcionan como antes y están en su sitio | |
| 4.7 | Abro "Audio y subtítulos" | El título no se ve mientras la ventana está abierta | |
| 4.8 | Reproduzco una película de nombre muy largo | Se corta con "…" sin tapar los botones | |
| 4.9 | Pongo un canal en directo | La banda del directo, igual que hoy | |

**SC-005**: repetir 4.1 y 4.3 con 5 películas y 5 episodios distintos.

## 5. Favoritos de canales desde el panel (US3)

| # | Hago | Veo | ✔ |
|---|---|---|---|
| 5.1 | En Canales, selecciono un canal que no es favorito | En el panel, "Añadir a Favoritos" y "Programación" | |
| 5.2 | Pulso ↑ y OK | El botón pasa a "Quitar de Favoritos" y el canal no empieza a reproducirse. **SC-006**: 2 pulsaciones | |
| 5.3 | Abro "Favoritos" en el menú lateral de Canales | Está el canal, y con OK se reproduce | |
| 5.4 | Abro su "Programación" | Dice "Quitar de Favoritos" | |
| 5.5 | Desde la Programación de otro canal pulso "Añadir a Favoritos" y vuelvo | El panel de ese canal dice "Quitar de Favoritos" | |
| 5.6 | En "Favoritos" de Canales, con tres canales, selecciono el del medio y lo quito desde el panel | Desaparece al momento y el panel muestra el siguiente | |
| 5.7 | Quito el último de la lista | El panel muestra el anterior | |
| 5.8 | Quito el único que queda | "Aún no tienes favoritos" | |
| 5.9 | En una categoría de Canales, pulso OK sobre un canal | Se reproduce al momento, como hoy | |
| 5.10 | En Windows, con el ratón, pulso el botón del panel | Igual que con el mando | |

## 6. Idioma (SC-007)

Ajustes → idioma inglés. Repito 3.2, 3.13, 4.3 y 5.1:

- "Sort: Default order" y "Sort by", con las cinco opciones en inglés;
- "★ 7.0" en las tarjetas;
- "The Office · S2 E5 · …" en el reproductor;
- "Add to Favorites" en el panel.

No queda ningún texto nuevo en español.

## 7. Cierre

- [ ] Todo lo anterior en Windows y en la TV.
- [ ] Al cerrar sesión, al volver a entrar el orden es "Orden de siempre" (Principio V).
- [ ] Revisión contra la constitución en [plan.md](./plan.md).
