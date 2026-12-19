# Guía de validación: actualización automática en la TV LG

**Feature**: [spec.md](./spec.md) · **Contratos**: [contracts/](./contracts/) · **Datos**: [data-model.md](./data-model.md)

- Las secciones 1 a 3 las prepara el responsable del desarrollo.
- Las secciones 4 a 8 se comprueban **usando la app con el mando** (Principio IV). Antes de cada bloque, el responsable deja lista la versión de prueba que se indica.
- En PowerShell se escribe `npm.cmd` y `npx.cmd`.

---

## 1. Comprobación previa en la TV (US1) · PUERTA

**Nada de lo demás se construye hasta completar esta tabla.** Si algo falla, se para y decide el usuario (FR-003, SC-001).

### 1.1 Antes de tocar la TV

1. Guardar una copia del paquete actual, compilado desde la etiqueta `v1.1.0`, en `out\spike\`.
2. Con la app de hoy, medir 5 aperturas: desde que pulso OK en el icono hasta que veo "¿Quién está viendo?". Cada vez se cierra del todo, con Atrás en la pantalla principal.
3. Apuntar lo que hay en la TV: correo, perfiles, idioma, y los primeros títulos de Favoritos y de Seguir viendo. **En papel**: este repositorio es público.
4. LG dice que instalar una app encima de otra borra sus datos. En esta TV no ha ocurrido, pero, por si acaso, abrir MyTv en Windows y comprobar que están los mismos perfiles, Favoritos y Seguir viendo. Si la TV los perdiera, volverían al entrar con el correo y la contraseña; hay que tenerlos a mano.

| Apertura con la app de hoy | 1 | 2 | 3 | 4 | 5 | Media |
|---|---|---|---|---|---|---|
| Segundos | — | — | — | — | — | 3,5 |

### 1.2 Preparar el prototipo

1. En GitHub, activar Pages para la rama `gh-pages` (**Settings → Pages → Deploy from a branch**), con el `app.js` actual y un fichero pequeño en una carpeta de prueba. Es visible en internet, igual que el instalador de Windows, y se borra al terminar.
2. Instalar el prototipo de `tools/spike/webos/` encima de MyTv.

### 1.3 Pruebas

| # | Hago | Veo | Resultado |
|---|---|---|---|
| P-7 | Abro el prototipo 3 veces, cerrándolo entre medias | Descarga el fichero pequeño y el código desde GitHub Pages, sin redirección. Apunto los segundos de cada uno. **El pequeño, 3 como máximo**: es lo que se añadirá cada vez que abra MyTv (SC-003) | ✅ 5 aperturas. Pequeño: 2,09 · 0,44 · 0,55 · 0,32 · 0,25 s (la última, tras 6 minutos cerrada). Código: 0,04 a 0,21 s. Siempre HTTP 200 y sin redirección |
| P-8 | Miro la lista de piezas. Cierro, abro y vuelvo a mirar | SHA-256 correcto, 250 KB guardados y leídos, recarga con `sessionStorage` conservado | ✅ SHA-256 correcto. 233 167 bytes guardados, y leídos igual tras cerrar y abrir. Tras recargar, la marca de `sessionStorage` sigue; al cerrar la app, desaparece |
| P-9 | Leo el `User-Agent` | No incluye nada propio de esta TV, como el número de serie | ✅ `Mozilla/5.0 (Web0S; Linux/SmartTV) … Chrome/87.0.4280.88 Safari/537.36 WebAppManager`. Nada propio de la TV |
| P-1 | Pulso "Arrancar MyTv descargada" | "¿Quién está viendo?" y después mi contenido, como siempre. Apunto los segundos hasta la primera pantalla | ✅ Llega a "¿Quién está viendo?" en 3,9 · 3,9 · 3,9 · 1,5 s, muy lejos de los 30 |
| P-2 | Recorro menús, fichas y búsqueda; uso OK, Atrás, pausa y avance | Responde igual que la app instalada | ✅ Confirmado por el usuario |
| P-3 | Ajustes → Actualizar contenido | Termina sin errores | ✅ Confirmado por el usuario |
| P-4 | Pongo un canal, una película y un capítulo | Los tres se ven y se oyen | ✅ Confirmado por el usuario |
| P-5 | En un vídeo con varios audios y subtítulos, los cambio | Se aplican | ✅ Confirmado por el usuario |
| P-6a | Comparo con lo apuntado en 1.1, sin haber vuelto a entrar | Sesión, IPTV, perfiles, idioma, Favoritos y Seguir viendo, igual | ✅ Confirmado por el usuario: no pidió el correo. Instalar encima no ha borrado los datos |
| P-6b | Cierro y abro; después apago la TV, la desenchufo un minuto y la enciendo | Igual | ✅ Confirmado por el usuario |
| P-6c | Vuelvo a instalar la copia de 1.1 | Igual | ✅ Confirmado por el usuario: todo sigue igual. No quedan datos de la prueba |

**Decisión**: ☑ Todo correcto, se sigue · ☐ Algo ha fallado, se consulta al usuario

**Fecha y notas**: 2026-12-16. El usuario da la prueba por buena y pide empezar a construir.

---

## 2. Comprobaciones automáticas

```powershell
npm.cmd test          # incluye L-01 a L-39 de contracts/cargador.md
npm.cmd run typecheck
npm.cmd run build
```

Resultado esperado: todo en verde.

## 3. Preparar las pruebas en la TV

La TV y el ordenador, en la misma red. La primera vez, Windows pregunta si deja que Node.js reciba conexiones: aceptar solo en redes **privadas**.

```powershell
# Ventana 1: paquete de prueba, que busca las versiones en este ordenador
$env:MYTV_TV_FEED = "http://192.168.1.20:8790/"   # la IP de este ordenador
npm.cmd run package:webos
npm.cmd run install:webos

# Ventana 1: una versión de prueba
node tools/tv-feed.mjs out\feed --version 9.0.1

# Ventana 2: servirla
node tools/update-server.mjs out\feed --lan
```

- Opciones de las dos herramientas: [contracts/publicacion.md](./contracts/publicacion.md) §5.
- Las versiones de prueba se numeran en orden: 9.0.1, 9.0.2, 9.0.3… La TV nunca baja de versión.
- **Al terminar**: cerrar las dos ventanas, para que `MYTV_TV_FEED` deje de existir, e instalar el paquete bueno. Las versiones de prueba se borran solas de la TV.

---

## 4. Actualizarse sola (US2)

| # | Preparación | Hago | Veo | Comprueba |
|---|---|---|---|---|
| 4.1 | 9.0.1 publicada | Abro MyTv | "Actualizando a la versión 9.0.1…" con progreso, y MyTv arranca sola en menos de 1 minuto | US2-2, FR-007, FR-008, SC-002 |
| 4.2 | — | Entro en Ajustes | "Versión 9.0.1" | US2-3, FR-021 |
| 4.3 | — | Comparo mis datos con los de antes | Igual | US2-4, SC-007 |
| 4.4 | — | Cierro y abro MyTv | Se abre sin ninguna pantalla nueva | US2-5, FR-005 |
| 4.5 | 9.0.2, servidor con `--slow` | Abro MyTv y pulso Atrás a mitad | En menos de 10 segundos estoy en la 9.0.1, sin aviso | US2-6, FR-009, SC-010 |
| 4.6 | Igual | Vuelvo a abrir y espero | Se actualiza a la 9.0.2 | US2-6 |
| 4.7 | 9.0.3 y después 9.0.4 | Abro MyTv | Va directamente a la 9.0.4 | US2-7, FR-007 |
| 4.8 | 9.0.5, `--slow` | Pongo MyTv en inglés, cierro y abro | Pantalla de actualización en inglés | US2-8, FR-029, SC-010 |
| 4.9 | 9.0.6 | Con MyTv abierta, salgo con Inicio y vuelvo a los 5 minutos. Después, a los 35 | Primero sigo donde estaba. Después se actualiza y sale la elección de perfil | FR-004 |
| 4.10 | Sin versión nueva | Mido 5 aperturas, como en 1.1 | De media, 3 segundos más como máximo | SC-003 |

| Apertura con el cargador | 1 | 2 | 3 | 4 | 5 | Media |
|---|---|---|---|---|---|---|
| Segundos | — | — | — | — | — | 2,5 |

## 5. Cuando algo falla (US3)

| # | Preparación | Hago | Veo | Comprueba |
|---|---|---|---|---|
| 5.1 | TV sin wifi | Abro MyTv 5 veces | Las 5 se abre, con 10 segundos más como máximo y sin avisos de actualización | US3-1, SC-004 |
| 5.2 | Servidor apagado | Abro MyTv | Lo mismo | US3-2 |
| 5.3 | Versión nueva con `--slow` | Desconecto la red durante la descarga. Lo repito 3 veces | "No se ha podido actualizar. Se abrirá la versión actual." y mi versión de antes | US3-3, SC-005 |
| 5.4 | Igual, con `--stall` | Espero sin tocar nada | El mismo aviso a los 30 segundos | Edge Cases |
| 5.5 | Servidor normal | Vuelvo a abrir | Se actualiza | US3-3, SC-005 |
| 5.6 | Versión `--break throw` | Abro MyTv | Vuelve sola a la anterior, con el aviso y mis datos | US3-4, SC-006 |
| 5.7 | Versión `--break silent` | Abro MyTv | Lo mismo en menos de 1 minuto | US3-4, SC-006 |
| 5.8 | La misma de 5.7 | Cierro y abro | Se abre directamente la anterior, sin descargar | US3-5 |
| 5.9 | Una versión buena posterior | Abro MyTv | Se actualiza | US3-6, SC-006 |
| 5.10 | Versión `--break hang` | Abro MyTv. Cuando se bloquea, la cierro desde el ordenador (`ares-launch --close`) o desenchufo la TV, y la abro | Se abre la anterior | Edge Cases |
| 5.11 | La misma | Cierro y abro dos veces más, cerrándola igual si se bloquea | Queda descartada, con el aviso | FR-015 |
| 5.12 | Una versión buena, `--slow` | Al llegar al 100 %, desenchufo la TV. La enciendo y abro MyTv; después cierro y abro otra vez | Siempre se abre una versión que funciona. Como tarde a la segunda, la nueva | Edge Cases |
| 5.13 | Versión `--break later` | Abro MyTv y se actualiza. Después la cierro y la abro 3 veces, cerrándola como en 5.10 cuando se bloquea | Se bloquea 2 veces. A la tercera se abre la versión del paquete, con el aviso y mis datos | FR-014, Edge Cases |
| 5.14 | Una versión buena posterior, `--slow` | A mitad de la descarga pulso Inicio, espero 1 minuto y vuelvo a MyTv. Después, si hace falta, cierro y abro | Al volver, se actualiza, o sale el aviso y se abre la que tenía. Como tarde al abrir otra vez, se actualiza | Edge Cases |
| 5.15 | Paquete de prueba recién instalado con otra dirección en `MYTV_TV_FEED`, y TV sin wifi | Abro MyTv | Se abre la versión que venía en el paquete, sin avisos de actualización | FR-016, Edge Cases |
| 5.16 | — | Tras las pruebas, comparo mis datos | Igual | FR-010, SC-007 |

## 6. Versión para instalar a mano (US5)

| # | Preparación | Hago | Veo | Comprueba |
|---|---|---|---|---|
| 6.1 | Versión nueva con `--manual` | Abro MyTv | Se abre la de siempre, con el aviso y el número de la nueva | US5-1, FR-018, FR-019 |
| 6.2 | — | Acepto, uso MyTv, cierro y abro | El aviso no vuelve a salir | US5-2, FR-019 |
| 6.3 | — | Entro en Ajustes, en español y en inglés | La versión que uso y la pendiente | US5-3, FR-019, FR-029, SC-009 |
| 6.4 | Otra posterior, también `--manual` | Abro MyTv | El aviso, con el número nuevo | US5-4 |
| 6.5 | Paquete de prueba con ese número (`MYTV_TEST_VERSION`) y otra dirección en `MYTV_TV_FEED`, por ejemplo `http://<ip>:8790/b/`, para que el cargador sea distinto, como en un caso real | Lo instalo siguiendo la guía y abro MyTv | La versión nueva, sin nada pendiente y con mis datos | US5-5, FR-020, SC-009 |
| 6.6 | Una versión normal posterior, preparada con la dirección de 6.5 y en `out\feed\b` | Abro MyTv | Se actualiza sola | US5-5 |

## 7. Publicar para los dos aparatos (US4)

Con GitHub de verdad, siguiendo solo la guía [publicar-version.md](../../docs/publicar-version.md). **Lo que se publica llega a todas las instalaciones de Windows.**

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 7.1 | Publico la primera versión con cargador | El resumen avisa de que en la TV hay que instalarla a mano | FR-024 |
| 7.2 | La instalo en la TV con la guía | MyTv con todos mis datos | US2-1, FR-031 |
| 7.3 | Publico la siguiente | El resumen dice que la TV la recibirá sola | FR-024 |
| 7.4 | Espero 10 minutos y abro MyTv en Windows y en la TV | Los dos se actualizan y muestran el mismo número en Ajustes | US4-1, SC-008, SC-002 |
| 7.5 | En otra publicación, corto internet mientras sube el instalador, y abro los dos aparatos | Ninguno recibe nada a medias | US4-2 |
| 7.6 | Repito el mismo comando | Queda completa para los dos, con el mismo número | US4-3 |
| 7.7 | Busco `GH_TOKEN` y otras claves en lo publicado y en el repositorio | No hay ninguna | FR-025 |

La 7.5 se puede hacer con la misma publicación de la 7.3, para no gastar un número.

## 8. Solo con el mando y con las guías

| # | Hago | Veo | Comprueba |
|---|---|---|---|
| 8.1 | Repaso las secciones 4 a 6 | Todo se ha hecho solo con el mando | FR-030, SC-010 |
| 8.2 | Leo las tres guías seguidas: instalar en la TV, publicar y puesta en marcha | Dicen lo mismo | FR-031, FR-032 |

## 9. Resultados

| Sección | Fecha | Resultado | Notas |
|---|---|---|---|
| 1 | 2026-12-16 | ✅ Superada | Detalle en 1.3 |
| 4 | 2026-12-16 y 2026-12-19 | ✅ Superada | 4.1 a 4.9a el 16. El 19, con el cargador nuevo: 4.9b (recarga sola a los 36 min, sin recargar a los 5) y 4.10 (media de 2,5 s; la 1.1, 3,5 s). Entre apertura y apertura, MyTv se cerraba desde el ordenador |
| 5 | 2026-12-19 | ✅ Superada | 5.1 a 5.16. En 5.3 la conexión la cortó el servidor (`--slow --cut`), porque la TV va por wifi y para desconectarla hay que salir de MyTv. 5.12: tras el apagón, la 9.0.12 y, a la segunda, la 9.0.14. 5.15 se hizo con el paquete de 6.5 |
| 6 | 2026-12-19 | ✅ Superada | 6.1 a 6.6. Al instalar el paquete de 6.5, la TV olvidó las versiones de prueba y empezó de cero con el cargador nuevo, sin nada pendiente (D-10) |
| 7 | 2026-12-19 | ✅ Superada | 7.1 y 7.2 con la 1.2.0; 7.3 a 7.6 con la 1.2.1, cortando internet durante la subida de Windows; 7.7 sin claves en lo publicado ni en el repositorio. Las 5 aperturas de 4.10 contra GitHub: media de 2,8 s |
| 8 | 2026-12-19 | ✅ Superada | Todo con el mando; las tres guías revisadas en el cierre (T043, T050 y T052) |
