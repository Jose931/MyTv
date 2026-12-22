# Contrato: marca (icono de la TV, logotipo y sello)

**Feature**: [spec.md](../spec.md) · **Plan**: [plan.md](../plan.md) · **Investigación**: [research.md](../research.md) D-01 … D-06, D-15, D-16

Cubre la US1 (icono en la TV), la US2 (sello en Inicio) y la US3 (logotipo en las pantallas de acceso y carga).

---

## 1. Herramienta `tools/make-logos.cjs`

Herramienta de desarrollo. Se ejecuta a mano una vez, y otra vez solo si el usuario cambia su logo. No forma parte de `npm run build` ni del paquete.

```powershell
npx electron tools/make-logos.cjs            # variante A del icono de la TV (por defecto)
npx electron tools/make-logos.cjs --glyph    # variante B: solo el televisor, sin el cuadrado (si S-2 lo pide)
```

| | |
|---|---|
| **Entradas** | `assets/logo/mytv-icon.svg` y `assets/logo/mytv-logo-dark.png`. Los lee el proceso principal con `fs` y se los pasa a la página como `data:` URL, así que la página no necesita acceso a ficheros |
| **Salidas** | `webos/icon.png` (80×80), `webos/largeIcon.png` (130×130) y `assets/logo/mytv-logo-dark-transparent.png` |
| **Cómo** | Abre una `BrowserWindow` oculta (`show: false`) con una página vacía y, con `executeJavaScript`, dibuja en un `canvas` 2D. Recoge el resultado con `canvas.toDataURL('image/png')`, lo escribe con `fs` y cierra con `app.quit()` |
| **Dependencias** | Ninguna nueva: Electron ya es dependencia de desarrollo |
| **Mensajes** | En español: qué ha escrito, con sus medidas. Si falta una entrada, lo dice y termina con código 1 |

### 1.1 Iconos de la TV

- `drawImage(svg, 0, 0, N, N)` sobre un `canvas` de N×N, con N = 80 y N = 130. Chromium dibuja el SVG como vector al tamaño final.
- **Variante B** (`--glyph`): antes de dibujar, quita del SVG el primer `<rect>`, que es el cuadrado de fondo con el degradado. El resto (televisor, pie y triángulo) se dibuja igual.

### 1.2 Logotipo sin fondo

Trabaja sobre `getImageData`, en RGBA sin premultiplicar:

1. **Color de fondo**: el del píxel `(40, h/2)`, dentro del rectángulo redondeado y fuera del dibujo.
2. **Fondo exterior**: relleno por inundación (4 vecinos) desde ese píxel. Marca los píxeles con una distancia al color de fondo ≤ 24, la mayor de las de R, G y B. Los marcados pasan a alfa 0.
3. **Bordes**: cada píxel no marcado que toca uno marcado se «desmezcla» con el fondo conocido `b`:
   - `α = máx` en cada canal `c` de `(c − b)/(255 − b)` si `c > b`, y de `(b − c)/b` si `c < b`;
   - después, cada canal pasa a `(c − (1 − α)·b)/α`.
4. **Esquinas**: las del rectángulo original ya son transparentes y se quedan así.
5. **Recorte**: al rectángulo mínimo con alfa > 0, más 4 px por cada lado.

Escribe por consola las medidas finales. El ancho y el alto se usan en el CSS (§4).

## 2. Ficha de la app en la TV

[webos/appinfo.json](../../../webos/appinfo.json): se añade `"iconColor": "#0A1F45"` ([data-model.md §2](../data-model.md)). No cambia nada más. `tools/build.mjs` ya copia `appinfo.json`, `icon.png` y `largeIcon.png` a `dist-webos/`, y [tools/fingerprint.mjs](../../../tools/fingerprint.mjs) ya los incluye en la huella: no se toca ninguno de los dos.

**Efecto en la publicación** (D-03): `npm run publish:version` enseña:

```text
  TV:      HAY QUE INSTALARLA A MANO. Ha cambiado algo que la TV no puede actualizar sola.
```

Es lo esperado para esta versión (FR-003). Las versiones siguientes vuelven a «la recibirá sola» mientras no cambien estos ficheros.

## 3. Componente `src/app/components/Logo.tsx`

```ts
import logo from '../../../assets/logo/mytv-logo-dark-transparent.png';

/** Logotipo de MyTv (icono + «MyTv») sin recuadro. Con `seal`, el sello pequeño de Inicio. */
export function Logo({ seal }: { seal?: boolean }) { … }
```

| Forma | Marca | Dónde |
|---|---|---|
| `<Logo />` | `<h1 class="logo"><img class="logo-img" src={logo} alt="MyTv" /></h1>` | Sustituye a `<h1 class="logo">MyTv</h1>` en `MainLogin`, `MainSignup`, `MainForgot`, `PasswordChange`, `PasswordConfirm`, `IptvLogin` y `Loading` |
| `<Logo seal />` | `<img class="topbar-seal" src={logo} alt="" aria-hidden="true" />` | Último hijo de `.topbar` en `Home.tsx` |

Reglas:

- **Sin textos nuevos**: no usa `t()`. «MyTv» es la marca y se escribe igual en los dos idiomas. El `alt` no se ve (Principio II).
- **Sin comportamiento**: sin `onClick`, `onMouseEnter` ni zona de navegación. No entra en `useZone` ni en `spatial` (FR-006).
- **Una sola importación**: la imagen va una vez dentro de `app.js`, aunque se use en 8 sitios.

## 4. CSS de la marca

En [src/styles/app.css](../../../src/styles/app.css). `W` es el ancho que da la herramienta (§1.2) para 112 px y para 44 px de alto: alto × ancho de la imagen ÷ alto de la imagen, redondeado.

```css
/* 009 · Logotipo en las pantallas de acceso y carga: sustituye a la palabra «MyTv» (FR-009). */
.logo { line-height: 0; }                       /* el h1 ya no tiene texto: su alto es el de la imagen */
.logo-img { display: block; width: Wpx; height: 112px; }

/* 009 · Sello de Inicio: al final del menú superior, solo una marca (FR-005, FR-006). */
.topbar .tabs { flex: none; }                   /* las pestañas nunca encogen ni pasan a dos líneas */
.topbar-search { flex: 0 1 560px; width: auto; min-width: 0; }  /* sustituye a width: 560px; flex: none */
.topbar-seal {
  order: 3;
  flex: none;
  width: Wpx;
  height: 44px;
  margin-left: auto;                            /* a la derecha del todo */
  pointer-events: none;                         /* ni resaltado ni clic (US2-4) */
}
```

- **Separación con Ajustes**: con la búsqueda abierta el margen automático puede quedar en 0. La última pestaña ya deja 20 px a su derecha (`.buttons-row .btn`), así que el sello nunca la toca.

- **Lo que se quita**: de `.logo` se quitan `font-size`, `letter-spacing` y `color`. Los márgenes de abajo (40 px, y 24 px en `.screen-login`) se quedan.
- **Centrado**: el logotipo queda centrado como hoy, porque la pantalla es una columna flex con `align-items: center`.
- **Sombra**: el logotipo no lleva sombra. Está integrado con el fondo (FR-010).

## 5. Comportamiento esperado

| Caso | Resultado | Referencia |
|---|---|---|
| Inicio, cualquiera de las 5 pestañas | Sello arriba a la derecha, centrado con las pestañas, mismo sitio y tamaño | FR-005, US2-1, US2-2 |
| Foco en Ajustes (última pestaña) y → | El foco se queda en Ajustes | FR-006, US2-3 |
| Windows: ratón encima del sello o clic | Nada: ni resaltado ni acción | FR-006, US2-4 |
| Búsqueda abierta con «Una película con un título muy largo» | Campo más estrecho que hoy (≤ 560 px), pestañas en una línea, sello entero | FR-007, US2-5, SC-003 |
| Aviso de caducidad visible | El sello sigue en la barra, debajo del aviso | US2-6 |
| Ficha, categoría o «Ver todo», «Buscar en…», guía, «¿Quién está viendo?», reproductor | Sin sello | FR-008, US2-7 |
| Aviso abierto encima de Inicio | El fondo oscuro del aviso tapa el sello | Caso límite |
| Las 7 pantallas de acceso y carga | Logotipo donde estaba «MyTv». Todo cabe, también con avisos en los campos | FR-009, FR-011, US3-1, US3-2 |
| Logotipo y sello | Sin recuadro de otro color detrás | FR-010, US3-3 |
| Inglés | Mismo sello y mismo logotipo | US2-8, US3-4, SC-013 |
| Pantalla de actualización y pantalla del cargador | Sin logotipo | Assumptions |

## 6. Pruebas automáticas (`tests/unit/brand-assets.test.ts`)

Leen los ficheros del repositorio, sin compilar. Las medidas salen de la cabecera IHDR del PNG (bytes 16 a 23), como hace `tools/make-ico.mjs`.

| Id | Comprueba |
|---|---|
| A-01 | `webos/icon.png` es un PNG de 80×80 con canal alfa (tipo de color 6) |
| A-02 | `webos/largeIcon.png` es un PNG de 130×130 con canal alfa |
| A-03 | `assets/logo/mytv-logo-dark-transparent.png` existe, tiene canal alfa y mide al menos 224 px de alto. Que no lleva recuadro detrás se comprueba mirándolo en la app (quickstart §5): leer píxeles exigiría descodificar el PNG dentro de la prueba |
| A-04 | `webos/appinfo.json` tiene `iconColor` con un color `#RRGGBB`, e `icon` y `largeIcon` apuntan a `icon.png` y `largeIcon.png` |
| A-05 | Ningún fichero de `src/app/screens/` contiene ya `<h1 class="logo">MyTv</h1>`: las 7 pantallas usan `<Logo />` |

Las pruebas de la huella que ya existen (`fingerprint.test.ts`, `publish.test.ts`) no cambian: ya cubren que cambiar `icon.png` cambia la huella.

## 7. Guía de la TV

[docs/instalacion-lg-webos.md](../../../docs/instalacion-lg-webos.md) **no cambia** en esta spec (FR-004, D-15). Solo existe en español, y una frase nueva quedaría en un solo idioma (principio II).

Lo que tendrán que contar las dos guías se apunta en [docs/ideas/guia-lg-en-ingles.md](../../../docs/ideas/guia-lg-en-ingles.md), para escribirlo en español y en inglés a la vez:

- **«Cuando hay que instalarla desde el ordenador»**: el icono de MyTv en la TV solo cambia al instalar a mano, y las versiones que lo cambian son de las que la TV avisa.
- **Paso 5**: al terminar, en la barra de inicio de la TV sale el icono de MyTv: el televisor azul con el botón amarillo, el mismo que en el ordenador.
- **Solo si S-2 lo muestra**: si sigue saliendo el icono antiguo, hay que apagar la TV y volver a encenderla.
