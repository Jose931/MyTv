# Plan de implementación: MyTv – Actualización automática en la TV LG

**Rama**: `feat/006-actualiza-tv` (carpeta de la feature: `specs/006-actualiza-tv`) | **Fecha**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Entrada**: especificación de la feature en `/specs/006-actualiza-tv/spec.md`

## Resumen

La app instalada en la TV pasa a ser un cargador. Al abrirse mira si hay una versión nueva, la descarga, comprueba que ha llegado bien y arranca con ella. Si algo falla, abre la anterior y, en último caso, la que venía instalada.

Enfoque técnico ([research.md](./research.md)):

- **Primero, la prueba en la TV** (D-02). Si no sale bien, se para y decide el usuario.
- **El código descargado se ejecuta en la misma página de la app instalada** (D-01). Conserva los datos, el mando, el reproductor y el acceso a la IPTV.
- **El cargador es un programa aparte** (D-05). Una versión rota no puede impedir que llegue la siguiente.
- **La TV descarga de GitHub Pages**, dentro del mismo repositorio (D-03). Windows sigue en *Releases*.
- **Una huella del cargador decide qué hay que instalar a mano** (D-09). Nadie tiene que acordarse.
- **Un solo comando publica para los dos aparatos** (D-12).

## Contexto técnico

**Lenguaje y versión**: TypeScript 5.x en la app y en el cargador; JavaScript (Node.js) en las herramientas.

**Dependencias principales**: las ya existentes (`preact`, `esbuild`, `electron-builder`, `@webos-tools/cli`). Ninguna nueva.

**Servicio externo nuevo**: GitHub Pages, gratuito, en el repositorio del proyecto ([contracts/publicacion.md](./contracts/publicacion.md) §1).

**Almacenamiento** ([data-model.md](./data-model.md)):

- Estado del cargador: `localStorage`, clave `mytv.loader`.
- Código descargado: IndexedDB, base `mytv-loader`. Dos versiones como mucho, de unos 250 KB.
- Los datos del usuario no cambian.

**Pruebas**:

- Vitest para las reglas del cargador y la huella (L-01 a L-39).
- Servidor de pruebas en la red de casa para provocar los fallos en la TV.
- Validación final usando la app, con [quickstart.md](./quickstart.md).

**Plataformas**: TV LG webOS 4.0+ (Chromium 53). Solo se garantiza en la LG 50UQ75006LF (webOS 7.6, Chromium 87). En Windows cambia la publicación, no la app.

**Tipo de proyecto**: app de TV y de escritorio. El servicio de cuentas y el servicio JS de la TV no se tocan.

**Objetivos de rapidez**:

- Sin versión nueva, 3 segundos más como máximo al abrir (SC-003).
- Sin internet, 10 segundos más como máximo (SC-004).
- Actualizar, en menos de 1 minuto (SC-002).
- Volver de una versión rota, en menos de 1 minuto (SC-006).

**Restricciones**:

- El cargador no puede actualizarse solo: un fallo suyo obliga a instalar a mano. Por eso es pequeño, no comparte código con la app y está muy probado.
- GitHub puede tardar hasta 10 minutos en enseñar una versión recién publicada.
- LG caduca el modo desarrollador, como hoy. Si se hace tarde, MyTv deja de abrirse con o sin cargador.

**Alcance**: 1 programa nuevo (el cargador, con 1 pantalla), 2 ficheros de la app con cambios visibles (arranque y Ajustes), 2 textos nuevos en la app y 2 en el cargador, 1 comando de publicación y 3 guías.

## Comprobación de la constitución

*PUERTA: debe cumplirse antes de la Fase 0 y volver a comprobarse tras la Fase 1.*

| Principio | Cómo se cumple | Estado |
|-----------|----------------|--------|
| **I. Simplicidad ante todo** | Sin dependencias nuevas. Una versión es un solo fichero. No se tocan el servicio de cuentas, el servicio JS ni el actualizador de Windows. Sin firma aparte, como dice la spec. Lo que añade complejidad se justifica abajo. | ✅ (con justificaciones) |
| **II. Español de España, con opción de inglés** | Todos los textos nuevos están en los dos idiomas en [contracts/cargador.md](./contracts/cargador.md) §5 y §7. El cargador usa el idioma elegido en la app. | ✅ |
| **III. Cero alcance fantasma** | Solo lo que pide la spec. Las versiones rotas, el servidor lento y el prototipo son herramientas de prueba y no se publican. | ✅ |
| **IV. Verificable por una persona no técnica** | [quickstart.md](./quickstart.md) recorre los 10 criterios con pasos "hago / veo". El responsable prepara antes cada versión de prueba. | ✅ |
| **V. Respeto por los datos del usuario** | Solo se piden dos ficheros públicos, sin cookies ni datos de la cuenta, del perfil o de la IPTV. P-9 comprueba qué envía la TV. Las claves siguen solo en el ordenador del responsable. | ✅ |
| Restricciones: dependencias con motivo | Ninguna nueva. | ✅ |

**Resultado antes de la Fase 0**: SE CUMPLE.

**Nueva comprobación tras la Fase 1**: SE CUMPLE. Los contratos no añaden nada que no pida la spec, y el único dato nuevo en la TV es el estado del cargador.

### Requisitos que no se ven usando la app

La lista de calidad de la spec pide explicar cómo se cumplen y cómo se comprueban:

| Requisito | Cómo se cumple | Cómo se comprueba |
|---|---|---|
| FR-025, clave solo en el ordenador | `GH_TOKEN` como variable de entorno y el acceso de Git de siempre | Quickstart 7.7 |
| FR-026, HTTPS y sin desvíos | Dirección fija y se rechaza cualquier redirección | Prueba L-07 y P-7 |
| FR-027, integridad | Tamaño y SHA-256 antes de guardar | Pruebas L-09 y L-10 |
| FR-028, privacidad | Peticiones sin datos ni cookies | P-9 y revisión del código |

## Estructura del proyecto

### Documentación (esta feature)

```text
specs/006-actualiza-tv/
├── spec.md
├── plan.md                      # Este fichero
├── research.md                  # Fase 0: comprobaciones y decisiones D-01 … D-15
├── data-model.md                # Fase 1: versión publicada, estado del cargador y reglas
├── quickstart.md                # Fase 1: puerta de la historia 1 y validación usando la app
├── contracts/
│   ├── cargador.md              # Paquete, relación con la app, arranque, pantalla, textos y pruebas
│   └── publicacion.md           # Sitios, comando de publicar, resumen y herramientas de prueba
├── checklists/
│   └── requirements.md
└── tasks.md                     # Fase 2 (/speckit-tasks; este comando no lo crea)
```

### Código fuente (raíz del repositorio)

Solo se listan los ficheros nuevos (➕), modificados (✏️), eliminados (➖) o temporales (⏳).

```text
src/
├── loader/                      ➕ el cargador; no importa nada de fuera de su carpeta
│   ├── main.ts                  ➕ secuencia al abrir, vigilancia del arranque, salir y volver
│   ├── state.ts                 ➕ reglas sin pantalla ni red: qué se descarga, qué se abre, qué se avisa
│   ├── net.ts                   ➕ comprobar y descargar
│   ├── store.ts                 ➕ estado (localStorage) y código (IndexedDB)
│   └── screen.ts                ➕ pantalla "Actualizando…" y sus textos en español e inglés
├── main.tsx                     ✏️ avisos del cargador al terminar el arranque
├── app/
│   ├── App.tsx                  ✏️ señal de que la primera pantalla está pintada
│   └── screens/Settings.tsx     ✏️ versión también en la TV, y la pendiente de instalar
├── core/i18n/ (es.json, en.json) ✏️ update.manual y settings.manualPending
├── core/storage.ts              ✏️ comentario con la regla de los datos guardados
├── platform/
│   ├── types.ts                 ✏️ Platform.loader (opcional, solo webOS)
│   ├── index.ts                 ✏️ lo rellena en webOS
│   └── webos/loader.ts          ➕ acceso a window.mytvLoader
└── globals.d.ts                 ✏️ __TV_FEED__

webos/index.html                 ➕ página del cargador, con sus estilos
tools/
├── build.mjs                    ✏️ webOS: estilos dentro de app.js, loader.js, installed.js, versión de prueba
├── fingerprint.mjs              ➕ huella del cargador
├── publish.mjs                  ➕ publicar para los dos aparatos
├── tv-feed.mjs                  ➕ versiones de prueba, también rotas
├── update-server.mjs            ✏️ --lan y --stall; versiones de la TV
└── spike/webos/                 ⏳ prototipo de la historia 1 (sustituye al de la spec 005)
package.json                     ✏️ publish:version ➕, publish:windows ➖, --no-minify en package:webos
vitest.config.ts                 ✏️ __TV_FEED__
tests/unit/                      ➕ loader-state, loader-boot, fingerprint, publish
docs/                            ✏️ instalacion-lg-webos.md, publicar-version.md y puesta-en-marcha.md
```

Fuera de `master`: rama `gh-pages`, solo con los ficheros que descarga la TV.

**Decisión de estructura**: el cargador va en su propia carpeta, al mismo nivel que `app` y `core`, porque es otro programa. `windows/`, `service/` y `webos/service/` no cambian.

## Orden de implementación (guía para /speckit-tasks)

1. **US1 – Prueba en la TV. PUERTA.** Copia del paquete actual, medida de las 5 aperturas de hoy, prototipo y tabla de [quickstart.md](./quickstart.md) §1. **Ninguna tarea posterior empieza hasta que el usuario conozca el resultado y dé el visto bueno.**
2. **Base**: `app.js` con los estilos dentro, huella, `installed.js` y reglas de `state.ts` con sus pruebas.
3. **US2 – Actualizarse sola**: cargador completo, señal de la app, versión en Ajustes y herramientas de prueba.
4. **US3 – Cuando algo falla**: vuelta atrás, intentos, avisos y versiones rotas de prueba.
5. **US5 – Instalar a mano**: aviso, pendiente en Ajustes y guía de instalación en la TV, que se usa en la prueba 6.5.
6. **US4 – Publicar una vez**: `publish.mjs` y la guía de publicación. Va después de US5 porque su resumen depende de la huella, y porque lo primero que se publique ya debe saber avisar.
7. **Cierre**: la guía de puesta en marcha, publicación real de dos versiones seguidas (quickstart §7) y revisión contra la constitución.

US2, US3 y US5 se entregan **juntas** en la primera versión con cargador. Cambiar el cargador después obliga a instalar a mano otra vez.

## Riesgos conocidos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| La TV limita el código descargado | No se puede seguir | Historia 1 antes que nada |
| Instalar encima borra los datos, como dice LG | Habría que volver a entrar una vez | No ha ocurrido en esta TV. Se comprueba en P-6; si ocurre, decide el usuario |
| Un fallo en el cargador | Hay que instalar a mano | Programa pequeño y probado. Ante cualquier fallo propio, abre la versión incluida |
| Una versión buena tarda más de 30 s en la TV y se descarta | Se pierde esa versión | P-1 mide el tiempo real. Si se acerca a 30 s, se consulta. Si ya había funcionado, tiene un segundo intento |
| Una versión futura cambia el formato de los datos y no arranca | La anterior no podría leerlos | Regla en [data-model.md](./data-model.md) §7, en la guía de publicación y en `src/core/storage.ts` |
| GitHub responde despacio desde la TV | Abrir MyTv tardaría más de 3 s de más (SC-003) | P-7 lo mide antes de construir nada. Si no cabe, decide el usuario |
| GitHub Pages cambia de dirección, o se renombra el repositorio o el usuario | La TV deja de recibir versiones sin avisar | Aviso en la guía. Se arregla con una instalación a mano |
| Los certificados de GitHub dejan de valer para la TV con los años | Igual que el anterior | MyTv sigue funcionando. Se arregla igual |
| Los bloqueos del fútbol alcanzan a GitHub | En esos ratos no llegan versiones | Previsto en FR-006 |
| Actualizar `esbuild` cambia el cargador compilado | Obliga a instalar a mano sin motivo aparente | El resumen al publicar lo enseña antes de subir nada |

## Complejidad justificada

> Complejidad añadida que exige justificación (Principio I).

| Complejidad | Por qué hace falta | Alternativa más simple descartada porque |
|-------------|--------------------|------------------------------------------|
| El cargador como programa aparte, con textos repetidos | FR-017: ningún fallo de una versión debe impedir recibir las siguientes | Reutilizar la pantalla de Windows haría depender la actualización de la versión que puede estar rota |
| Un segundo sitio de descargas (GitHub Pages) | FR-026 prohíbe los desvíos, y *Releases* siempre redirige a otro dominio | Usar solo *Releases* obligaría a aceptar ese desvío y a cambiar el servicio JS |
| Huella del cargador | FR-024: no depender de que el responsable se acuerde | Un número subido a mano depende de su memoria |
| Dos intentos para una versión que no termina de arrancar, y para cualquier fallo de una que ya funcionaba | La spec trata distinto un bloqueo y un corte de luz, y desde fuera son iguales. Detrás de la que ya funcionaba solo está la incluida | Con un solo intento, un corte de luz descartaría una versión buena. Sin anotar los arranques, un bloqueo se repetiría siempre |
| Comando de publicación propio | FR-022 y FR-023: una sola vez, sin versiones a medias y repetible | Dos comandos sueltos permiten olvidar un aparato, y `electron-builder` no completa una publicación de hace más de 2 horas |
| Servidor y versiones de prueba | Los fallos de la historia 3 no se pueden provocar con GitHub: la descarga dura muy poco | Probar solo con GitHub dejaría sin comprobar lo más importante |

## Desviaciones respecto al plan (cierre, 2026-12-19)

| Qué | Lo previsto | Lo hecho |
|-----|-------------|----------|
| Comprobaciones de `publish:version` ([contracts/publicacion.md](./contracts/publicacion.md) §3, paso 1) | Cambios sin guardar, etiqueta, `GH_TOKEN` y variables de prueba | También que `GH_TOKEN` puede escribir en el repositorio. Sin acceso, GitHub contesta 404, y el comando lo habría tomado por "no hay nada publicado" |
| Resumen al repetir una publicación (§4) | El contrato solo describe la primera vez | Dice "ya estaba publicada" en el aparato que ya está completo |
| Respuesta a la pregunta de publicar | Se lee de la ventana | En el ensayo con N de la 1.2.0 se vio que la compilación de dentro se comía la respuesta si llegaba por una tubería: no publicaba, pero tampoco lo decía. Corregido en la 1.2.1; escribiendo en la ventana no pasaba |
| Ensayo con N (T051) | Antes de publicar, con el comando entero | Primero con las funciones del comando contra GitHub, para una 1.2.0 imaginaria; con la pregunta de verdad, al publicar la 1.2.0 y la 1.2.1, ya con su etiqueta |
| Versión siguiente (T057) | Subir solo el número | La 1.2.1 lleva además esa corrección, que no cambia el cargador |
| Permiso de lectura del servidor de pruebas (§5) | Solo con `--lan` | Siempre. Solo es una herramienta de desarrollo |
| Corte de red durante una descarga (quickstart 5.3) | Desconectar la red de la TV | La TV va por wifi y, para desconectarla, hay que salir de MyTv: cortó la conexión el servidor de pruebas (`--slow --cut`) |
| Cinco aperturas (4.10 y T057) | Cronometradas por el usuario | Igual, con MyTv cerrada desde el ordenador entre una y otra para que cada apertura fuera completa |

**Revisión final contra la constitución**: SE CUMPLE.

- **I. Simplicidad**: sin dependencias nuevas. La complejidad añadida es la de la tabla anterior, con su justificación. Lo único nuevo en el cierre, la comprobación del acceso de `GH_TOKEN`, evita confundir un error con "no hay nada publicado".
- **II. Idiomas**: los textos nuevos (pantalla del cargador, aviso de instalar a mano y línea de Ajustes) están en español y en inglés, comprobados en la TV. Las guías siguen solo en español, como antes.
- **III. Cero alcance fantasma**: solo lo que pide la spec. Las versiones rotas, el servidor y los ayudantes de prueba no se publican ni van en el paquete.
- **IV. Verificable**: las secciones 1 y 4 a 8 de [quickstart.md](./quickstart.md) las ha comprobado el usuario con el mando, en la TV y en Windows.
- **V. Datos del usuario**: la TV solo pide dos ficheros públicos, sin cookies ni datos. No hay ninguna clave en el repositorio ni en lo publicado (T053 y 7.7). El código publicado solo lleva la dirección del servicio de cuentas, que ya iba en el instalador de Windows.
