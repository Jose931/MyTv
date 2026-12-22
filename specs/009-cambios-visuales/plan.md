# Plan de implementación: MyTv – Logo en la TV, sello en Inicio y acabado más profesional

**Rama**: `feat/009-cambios-visuales` (carpeta de la feature: `specs/009-cambios-visuales`) | **Fecha**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Entrada**: especificación de la feature en `/specs/009-cambios-visuales/spec.md`

## Resumen

Tres cambios de marca y un acabado más cuidado, sin tocar la estructura ni los colores:

1. El icono de MyTv en la barra de inicio y en la lista de aplicaciones de la TV, en lugar del triángulo blanco.
2. El sello (logotipo pequeño) arriba a la derecha en Inicio.
3. El logotipo, en lugar de la palabra «MyTv», en las 7 pantallas de acceso y carga.
4. Sombras, foco redondeado que hace crecer carátulas y perfiles, transiciones cortas, títulos más marcados y fondos con degradado. En la TV y en Windows.

Enfoque técnico ([research.md](./research.md)):

- **Las imágenes salen de los ficheros del usuario** con una herramienta que se ejecuta una vez, `tools/make-logos.cjs`, con Electron, que ya está instalado (D-01, D-04):
  - los iconos de la TV, dibujados desde el SVG a 80×80 y 130×130;
  - el logotipo para fondo oscuro, sin su recuadro azul.

  `appinfo.json` gana `iconColor` (D-02).
- **«Para instalar a mano» sale solo**: los iconos y `appinfo.json` ya forman parte de la huella del cargador (D-03). Versión 1.5.0.
- **Un componente `Logo`** para las 7 pantallas y el sello (D-05). El sello es el último elemento del menú superior, fuera de la navegación, y el campo de búsqueda pasa a encoger lo justo con flex (D-06).
- **El acabado es casi todo CSS**:
  - el marco del foco pasa de `outline` a `box-shadow`, que en Chromium 53 sí sigue las esquinas (D-07);
  - cuatro niveles de sombra (D-08);
  - carátulas que crecen un 5 % desde su borde de arriba, con las cuentas hechas para que nada se corte ni tape el título de la fila (D-09);
  - transiciones de 120 a 150 ms que nunca retrasan una tecla (D-10);
  - el ratón de Windows, con las mismas reglas (D-11);
  - tipografía y degradados con los tonos de siempre (D-12, D-13).
- **Pocos cambios de código**:
  - la copia del aviso que se desvanece al cerrarse (`Dialog.tsx`);
  - la clase `on-player`, que deja el reproductor sin movimiento (`App.tsx`);
  - un margen en la rejilla para la carátula que crece (`Grid.tsx`).
- **La fluidez de la TV se mide pronto** (spike S-1), con una lista ordenada de qué quitar solo en la TV si hiciera falta (D-14).
- **Sin dependencias nuevas** y sin cambios en lo guardado, en el servicio de cuentas ni en la actualización.

## Contexto técnico

**Lenguaje y versión**: TypeScript 5.x en la app (Preact) y CSS para Chromium 53. La herramienta de imágenes es JavaScript (CommonJS) y se ejecuta con Electron 33.

**Dependencias principales**: las ya existentes (`preact`, `electron` 33, `electron-updater`, esbuild con el cargador `dataurl` para imágenes). Ninguna nueva.

**Almacenamiento**: ninguno nuevo ([data-model.md](./data-model.md)). Hay ficheros de marca nuevos o regenerados en el repositorio (§1) y un campo nuevo en `webos/appinfo.json` (§2).

**Pruebas**:

- Vitest:
  - `brand-assets.test.ts` (A-01 … A-05): medidas de los iconos, logotipo con transparencia, `iconColor` y que las 7 pantallas usan `Logo`;
  - las pruebas de la huella y de la publicación que ya existen.
- Validación usando la app con [quickstart.md](./quickstart.md), en la TV y en Windows, comparando con capturas de la 1.4.0.
- Dos spikes en la TV: S-1 (fluidez) y S-2 (cómo queda el icono).

**Plataformas**: TV LG webOS 4.0+ (Chromium 53) y Windows 10/11 (Electron 33, Chromium 130). La interfaz es de 1920×1080 y se escala a la ventana.

**Tipo de proyecto**: app de TV y de escritorio. El servicio de cuentas no se toca.

**Objetivos de rapidez**:

- En la TV, moverse por filas, rejillas, menú lateral y listas, igual de fluido que en la 1.4.0. SC-008 lo mide con → mantenido 5 s en una fila de 50.
- Ninguna transición pasa de 250 ms (FR-024), y ninguna retrasa la respuesta a una tecla (FR-025).

**Restricciones**:

- **No cambian** la estructura (las mismas pantallas, elementos, orden, carátulas por fila y tamaño sin foco) ni los colores (FR-012, FR-013).
- **Chromium 53 en la TV**: ni `gap`, ni `grid`, ni `display: contents`. El `outline` no se redondea.
- **Márgenes justos**: los márgenes alrededor de las carátulas están pensados para el marco de hoy. Lo que crezca tiene que caber en ellos (D-09).
- **Instalación a mano**: la versión se instala a mano en la TV. Hasta entonces, la TV no recibe nada de esta feature (FR-003).
- **Una conexión**: la cuenta de IPTV admite una sola, así que las pruebas se hacen de dispositivo en dispositivo.

**Alcance**:

- **Nuevos**: `Logo.tsx`, `tools/make-logos.cjs`, `brand-assets.test.ts` y un PNG generado.
- **Regenerados**: 2 PNG.
- **Con cambios**: 14 ficheros, el que más `app.css`.
- **Textos**: ninguno nuevo, ni en la app ni en las guías. La nota sobre el icono se apunta en la idea de la guía de la TV en inglés (FR-004).

## Comprobación de la constitución

*PUERTA: debe cumplirse antes de la Fase 0 y volver a comprobarse tras la Fase 1.*

| Principio | Cómo se cumple | Estado |
|---|---|---|
| **I. Simplicidad ante todo** | Sin dependencias.<br>**Se reutiliza**: la huella del cargador para «instalar a mano», el cargador `dataurl` de esbuild para la imagen, `is-desktop` e `is-mouse` para separar la TV y el ratón, y la pila de avisos.<br>**El acabado es CSS**: una tabla de reglas por tipo de elemento, no pantalla por pantalla.<br>**Lo que no se hace**: animaciones en JavaScript, `will-change` en todas las carátulas, mover filas para hacer sitio, comparar capturas automáticamente, una librería de imágenes.<br>La complejidad añadida se justifica abajo. | ✅ (con justificaciones) |
| **II. Español de España, con opción de inglés** | Ningún texto nuevo en la app: el logotipo y el sello son la marca, iguales en los dos idiomas, y el `alt="MyTv"` no se ve.<br>No se añade nada a la guía de la TV, que solo existe en español: la nota sobre el icono se apunta en la idea de su versión en inglés (FR-004). | ✅ |
| **III. Cero alcance fantasma** | Solo lo que pide la spec:<br>- el sello no es un botón;<br>- no hay animación al cambiar de pantalla ni en el reproductor (FR-026);<br>- no se cambian colores, tipos de letra, textos ni el icono de Windows;<br>- la pantalla del cargador no cambia;<br>- no hay fondos con la imagen de la ficha.<br>La variante B del icono no es una función: es la misma imagen sin el cuadrado, por si la TV lo pide (D-02). | ✅ |
| **IV. Verificable por una persona no técnica** | [quickstart.md](./quickstart.md) §3–§12 recorre los 14 criterios de éxito y las 6 historias con pasos «hago / veo». Compara con capturas de la 1.4.0 y mide la fluidez con un cronómetro (§2 y §7.9). | ✅ |
| **V. Respeto por los datos del usuario** | No se pide ni se guarda ningún dato. Las capturas de referencia se hacen con los datos de prueba y se guardan fuera del repositorio, porque Ajustes enseña el correo. | ✅ |
| Restricciones: dependencias con motivo | Ninguna nueva. La herramienta usa Electron, que ya es dependencia de desarrollo. | ✅ |

**Repaso contra lo construido (T047, 2026-12-22)**: SE CUMPLE, con estas desviaciones, todas sin dependencias ni textos nuevos:

- `Logo.tsx` se hizo en la base de la marca, no en US3, como ya decía `tasks.md`.
- **S-1 pidió un paso de D-14, ampliado** (Principio I, III): en la TV todas las transiciones de foco están a `none`, en un bloque «Solo en la TV» al final de `app.css`. Windows lo conserva todo. No hizo falta ningún otro paso.
- `make-logos.cjs` quita el suavizado de las esquinas del logotipo original (alfa 1–254) antes de recortar: sin eso el recorte salía de 1146×418.
- **A petición del usuario, fuera de la spec** (se anota para que no sea alcance fantasma): la foto del recuadro del perfil del menú superior llena el botón entero, sin margen (CSS en la TV y en Windows).
- **No se midió la 1.4.0 en la TV (T004) ni se hicieron las capturas de referencia (T003)**: S-1 se decidió a ojo del usuario y la comparación de T046 se omite si él lo da por bueno.

**Resultado antes de la Fase 0**: SE CUMPLE.

**Nueva comprobación tras la Fase 1**: SE CUMPLE.

- El diseño no añade datos ni textos.
- Lo que solo puede afectar a la TV (fluidez e icono) tiene un spike y la alternativa decidida.
- Las cuentas de D-09 muestran que el crecimiento cabe sin mover nada, salvo el margen de 28 px que la rejilla deja al bajar.

**Pendiente de un spike**:

- **S-1** (D-14): si con los cuatro pasos de la lista la TV sigue yendo peor que la 1.4.0, no se cumple FR-032 con el acabado pedido. Se avisará al usuario antes de seguir.
- **S-2** (D-02): si ninguna de las dos variantes se ve bien en la barra de inicio de la TV, se avisará al usuario con fotos.

## Estructura del proyecto

### Documentación (esta feature)

```text
specs/009-cambios-visuales/
├── spec.md
├── plan.md                      # Este fichero
├── research.md                  # Fase 0: decisiones D-01 … D-16 y spikes S-1, S-2
├── data-model.md                # Fase 1: ficheros de marca, appinfo.json, valores de diseño y estado en memoria
├── quickstart.md                # Fase 1: referencia de la 1.4.0 y validación usando la app
├── contracts/
│   ├── marca.md                 # make-logos.cjs, appinfo.json, Logo, sello, CSS de la marca, pruebas A- y guía
│   └── acabado.md               # Variables, tabla por elemento, crecimiento, movimiento, avisos, tipografía, degradados y TV
├── checklists/
│   └── requirements.md
└── tasks.md                     # Fase 2 (/speckit-tasks; este comando no lo crea)
```

### Código fuente (raíz del repositorio)

Solo se listan los ficheros nuevos (➕), regenerados (🔄) o modificados (✏️).

```text
tools/
└── make-logos.cjs               ➕ iconos de la TV desde el SVG y logotipo sin fondo (Electron, se ejecuta a mano)

assets/logo/
└── mytv-logo-dark-transparent.png   ➕ generado: logotipo para fondo oscuro, sin recuadro

webos/
├── icon.png                     🔄 80×80, icono de MyTv
├── largeIcon.png                🔄 130×130, icono de MyTv
└── appinfo.json                 ✏️ "iconColor": "#0A1F45"

src/
├── app/
│   ├── App.tsx                  ✏️ clase on-player en .app-root mientras se ve el reproductor
│   ├── components/
│   │   ├── Logo.tsx             ➕ <Logo /> (pantallas de acceso y carga) y <Logo seal /> (Inicio)
│   │   ├── Dialog.tsx           ✏️ copia inerte que se desvanece al cerrar (closing, DialogGhost)
│   │   └── Grid.tsx             ✏️ FOCUS_ROOM al seguir al foco hacia abajo y en el límite de la rueda
│   └── screens/
│       ├── Home.tsx             ✏️ <Logo seal /> al final de .topbar
│       ├── MainLogin.tsx        ✏️ <Logo /> en lugar de <h1 class="logo">MyTv</h1>
│       ├── MainSignup.tsx       ✏️ ídem
│       ├── MainForgot.tsx       ✏️ ídem
│       ├── PasswordChange.tsx   ✏️ ídem
│       ├── PasswordConfirm.tsx  ✏️ ídem
│       ├── IptvLogin.tsx        ✏️ ídem
│       └── Loading.tsx          ✏️ ídem
└── styles/app.css               ✏️ variables de sombra y anillo; foco con box-shadow; crecimiento; transiciones y avisos;
                                    ratón; tipografía; degradados; reproductor; sello y campo de búsqueda; bloque solo TV

tests/unit/
└── brand-assets.test.ts         ➕ A-01 … A-05

docs/
└── ideas/guia-lg-en-ingles.md   ✏️ notas del icono, para la guía en inglés (FR-004)
```

**Decisión de estructura**: se mantiene el reparto actual.

- La herramienta de imágenes va en `tools/`, junto a `make-ico.mjs`, y sus resultados se suben al repositorio como el `.ico` de Windows.
- `Logo.tsx` es un componente más de `src/app/components/`, con su imagen importada como los logos de plataformas.
- **No cambian**:
  - `Row.tsx`, `spatial.ts`, `useZone.ts`, `keys.ts` y `pointer.ts`;
  - `tools/build.mjs`, `tools/fingerprint.mjs` y `tools/publish.mjs`;
  - `src/loader/`, `service/` y `windows/`;
  - los componentes del reproductor, en su código: solo cambia su CSS.

## Orden de implementación (guía para /speckit-tasks)

1. **Referencia de la 1.4.0** (antes de cambiar nada): capturas en Windows y medida de la TV ([quickstart.md §2](./quickstart.md)).
2. **Base de la marca**: `tools/make-logos.cjs`, los tres PNG generados y `brand-assets.test.ts` (A-01 … A-03).
3. **US1 – Icono en la TV**:
   1. `iconColor` en `appinfo.json` (A-04);
   2. **puerta**: spike S-2 en la TV, con el resultado en research;
   3. las notas del icono en la idea de la guía en inglés (FR-004).

   Se puede probar sola con un paquete de prueba.
4. **US3 – Logotipo**: `Logo.tsx`, las 7 pantallas y el CSS de `.logo` (A-05).
5. **US2 – Sello**: `<Logo seal />` en `Home.tsx` y el CSS del menú superior (sello, pestañas que no encogen, campo flexible). Comprobar en la TV y en Windows, en los dos idiomas.
6. **Base del acabado**: las variables, el anillo con `box-shadow` en todos los elementos con foco y las reglas del ratón (contracts/acabado.md §2, §3). Sin crecimiento ni transiciones todavía: el foco ya sigue las esquinas.
7. **US4 – Sombras**: las de reposo y las de los paneles, avisos, menú lateral y reproductor.
8. **US5 – Foco y movimiento**:
   1. crecimiento de carátulas y perfiles, alturas de línea y `FOCUS_ROOM`;
   2. transiciones;
   3. la copia del aviso al cerrarse y `on-player`.

   **Puerta**: spike S-1 en la TV ([quickstart.md §7.9](./quickstart.md)). Si hace falta, se aplica la lista de D-14 y se apunta.
9. **US6 – Tipografía y degradados**: títulos, fondos, carátulas sin imagen y reproductor. Repetir S-1 con todo puesto.
10. **Cierre**:
    - la validación completa con [quickstart.md](./quickstart.md);
    - la revisión contra la constitución;
    - la versión 1.5.0 publicada, con el resumen que dice «HAY QUE INSTALARLA A MANO»;
    - la instalación a mano en la TV (§11).

**Dependencias entre historias**:

- **US1** no depende de nada más que de la herramienta.
- **US2 y US3** comparten `Logo.tsx`: se hace antes US3, que lo crea.
- **US4, US5 y US6** se apoyan en la base del acabado (paso 6) y tocan todas `app.css`: conviene hacerlas en orden y no a la vez.
- **US5** usa las sombras de US4 para «elevar».

## Riesgos conocidos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Las sombras difuminadas, el crecimiento o el degradado hacen que la TV vaya peor | Se incumplen FR-032 y SC-008 | Spike S-1 en cuanto hay sombras y crecimiento. Lista ordenada de qué quitar solo en la TV (D-14). Windows lo conserva todo |
| El recuadro de la TV alrededor del icono desentona, o la TV no enseña bien la transparencia | El icono no se ve «igual que en Windows» (FR-001) | `iconColor` del azul del icono. Spike S-2 con la variante B preparada en la herramienta (D-02) |
| La TV sigue enseñando el icono viejo después de instalar | Parece que no ha cambiado (SC-001) | Apagar y encender la TV. Si pasa, se apunta en la idea de la guía en inglés (D-15) |
| Las letras de la TV son más anchas y el menú superior no cabe con la búsqueda abierta | Las pestañas pasan a dos líneas o el sello se sale | El campo de búsqueda encoge lo que haga falta (`flex-shrink`, `min-width: 0`) y las pestañas no encogen (D-06). Se comprueba en la TV (quickstart §4.5) |
| La carátula que crece se corta o tapa el título de la fila | Se incumple FR-022 | Crece desde su borde de arriba, con alturas de línea fijas y `FOCUS_ROOM` en la rejilla. Las cuentas están en D-09. SC-007 recorre filas y rejillas enteras |
| Al quitar el fondo del logotipo queda un halo azul en los bordes | Se ve un recuadro o un borde de otro color (FR-010) | Se desmezclan los bordes con el color del fondo conocido (D-04). Se mira de cerca en la app (quickstart §5.3). Si el usuario aporta un logotipo sin fondo, se sustituye el fichero |
| Franjas visibles en el degradado oscuro de la TV | Fondo menos cuidado | Se comprueba en la TV (quickstart §8.3). Si se ven, paso 4 de D-14: fondo plano solo en la TV |
| Cambiar el foco de `outline` a `box-shadow` deja algún marco tapado por el elemento de al lado | El foco no se ve entero (FR-019) | El anillo mide 6 px, menos que el `outline` de hoy (8 px con la separación), y todas las separaciones son de 6 px o más. La carátula con el foco va por encima (`z-index: 2`) |
| La `y`, la `g` o la `p` del título de una fila quedan cerca del marco con letras distintas en la TV | Parece que lo toca | Entre el título y el marco quedan 2 px de caja y unos 8 px hasta las letras. Se mira en la TV (quickstart §7.2) |

## Complejidad justificada

> Complejidad añadida que exige justificación (Principio I).

| Complejidad | Por qué hace falta | Alternativa más simple descartada porque |
|---|---|---|
| Herramienta `tools/make-logos.cjs` con Electron y una ventana oculta | Dibujar el SVG al tamaño exacto de la TV (FR-002) y quitar el fondo del logotipo con bordes limpios (FR-010), sin dependencias nuevas | Hacerlo a mano en un editor no se puede repetir si cambia el logo. Una librería de imágenes es una dependencia nueva. Reducir el PNG de 1024 queda más borroso |
| Copia inerte del aviso que se desvanece al cerrarse | FR-024 pide una transición también al cerrar, y FR-025 que las teclas no esperen | Retrasar el cierre real haría esperar a las teclas. Cerrar de golpe incumple FR-024 |
| Clase `on-player` en `.app-root` | FR-026 prohíbe movimiento en el reproductor, también en un aviso encima, y el aviso no está dentro de la pantalla del reproductor | Repetir «sin transición» en cada clase que usa el reproductor (`.btn`, `.track`, avisos) es más largo y fácil de olvidar |
| `FOCUS_ROOM` en la rejilla | Sin él, la carátula de la última fila visible se corta al crecer (FR-022, SC-007) | Crecer menos (un 3 %) apenas se nota. Crecer desde el centro corta igual por abajo. Ampliar la zona visible dejaría ver letras cortadas |
| Alturas de línea fijas en el nombre y los datos de la carátula | Las cuentas de D-09 tienen que valer con las letras de la TV y con las de Windows | Con la altura «normal», cada tipo de letra da una altura distinta y el margen de 3 px podría no bastar |
