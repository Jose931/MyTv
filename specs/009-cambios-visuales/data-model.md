# Modelo de datos: logo en la TV, sello en Inicio y acabado más profesional

**Feature**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md) · **Fecha**: 2026-12-22

Esta feature **no guarda ningún dato nuevo**. No cambian el servicio de cuentas, el catálogo, lo guardado en `localStorage`, `window-state.json` ni el formato de `version.json` de la TV.

Lo que sí introduce son **ficheros de marca** (§1), un **cambio en la ficha de la app de la TV** (§2) y unos **valores de diseño** con nombre (§3). Se documentan aquí para que las tareas y las pruebas usen los mismos nombres y números.

**Regla de compatibilidad** (spec 006, data-model §7): lo guardado solo se amplía. Se cumple, porque no se guarda nada.

---

## 1. Ficheros de marca

Los genera una vez `tools/make-logos.cjs` ([contracts/marca.md §1](./contracts/marca.md)) y se suben al repositorio.

| Fichero | Sale de | Medidas | Formato | Quién lo usa | ¿Huella del cargador? |
|---|---|---|---|---|---|
| `webos/icon.png` | `assets/logo/mytv-icon.svg` | 80×80 | PNG RGBA, esquinas transparentes (variante A) | La TV: icono pequeño (`appinfo.json` → `icon`) | **Sí** |
| `webos/largeIcon.png` | `assets/logo/mytv-icon.svg` | 130×130 | PNG RGBA, ídem | La TV: icono grande (`largeIcon`) | **Sí** |
| `assets/logo/mytv-logo-dark-transparent.png` | `assets/logo/mytv-logo-dark.png` | Unos 700×225, recortado al contenido. Como mínimo 224 px de alto (D-04) | PNG RGBA, fondo transparente | La app (TV y Windows), dentro de `app.js`: logotipo y sello | No (va en `app.js`) |

Reglas:

- **Los originales del usuario no se tocan**: `mytv-icon.svg`, `mytv-logo-dark.png` y los demás de `assets/logo/` siguen igual.
- **Sin recuadro detrás**: el fondo exterior y las esquinas del logotipo son transparentes (FR-010). A-03 comprueba que la imagen tiene canal alfa; que no se ve recuadro se comprueba en la app (quickstart §5).
- **El dibujo interior se queda**: la pantalla y el pie del televisor del logotipo conservan su azul oscuro, porque no están conectados con el fondo exterior (D-04).
- **Variante B del icono de la TV** (solo si S-2 lo pide): mismo fichero y medidas, con el dibujo del televisor sobre fondo transparente, sin el cuadrado.

## 2. Ficha de la app en la TV (`webos/appinfo.json`)

Un campo nuevo. Los demás no cambian.

| Campo | Antes | Ahora | Significado |
|---|---|---|---|
| `iconColor` | (no estaba: la TV usa blanco) | `"#0A1F45"` | Fondo del recuadro de la app en la pantalla de inicio de la TV (D-02) |
| `icon`, `largeIcon` | `icon.png`, `largeIcon.png` | Igual (cambia el contenido de los ficheros) | — |
| `version` | `"1.0.0"` | Igual | Es la versión del paquete, no la de MyTv. El nombre del `.ipk` no cambia |

Al cambiar este fichero y los dos iconos, cambia la huella del cargador: la versión queda marcada sola como «para instalar a mano» (D-03, spec 006, FR-024).

## 3. Valores de diseño

Viven en [src/styles/app.css](../../src/styles/app.css): las sombras como variables en `:root`, y lo demás como valores en las reglas. El detalle por elemento está en [contracts/acabado.md](./contracts/acabado.md).

### 3.1 Colores (no cambian)

`--bg`, `--surface`, `--surface-2`, `--surface-3`, `--text`, `--muted`, `--accent`, `--focus` y `--danger` se quedan con su valor (FR-013). No se añade ningún color: las sombras son negro con transparencia y los degradados van entre estas variables. Los únicos colores nuevos son los de dentro del logotipo y del icono.

### 3.2 Sombras y anillo (nuevos)

| Variable | Valor |
|---|---|
| `--shadow-1` | `0 2px 6px rgba(0, 0, 0, .35)` |
| `--shadow-2` | `0 6px 16px rgba(0, 0, 0, .45)` |
| `--shadow-3` | `0 14px 32px rgba(0, 0, 0, .6)` |
| `--shadow-4` | `0 20px 60px rgba(0, 0, 0, .7)` |
| `--ring` | `0 0 0 6px var(--focus)` |
| `--ring-off` | `0 0 0 0 rgba(255, 213, 74, 0)` (el mismo amarillo, transparente: la transición del anillo va de grosor 0 a 6) |

### 3.3 Crecimiento con el foco

| Valor | Dónde | Número |
|---|---|---|
| Escala de la carátula | `.card` | `1.05`, desde `50% 0` |
| Escala del perfil | `.profile-picture` | `1.08`, desde el centro |
| `FOCUS_ROOM` | [Grid.tsx](../../src/app/components/Grid.tsx) | `28` px |
| Altura de línea del nombre de la carátula | `.card-title` | `32px` (letra de 24 px, sin cambiar) |
| Altura de línea de los datos de la carátula | `.card-meta` | `26px` (letra de 20 px, sin cambiar) |

Con estas alturas, una carátula mide 336 px, o 352 px con barra de progreso, en la TV y en Windows (D-09).

### 3.4 Duraciones

| Qué | Duración | Curva |
|---|---|---|
| Crecimiento y sombra de carátulas y perfiles | 150 ms | `ease-out` |
| Anillo y fondo del resto de elementos con foco | 120 ms | `ease-out` |
| Menú lateral (ancho, fondo y sombra) | 150 ms | `ease-out` |
| Aviso al abrirse | 150 ms | `ease-out` |
| Aviso al cerrarse (copia inerte) | 120 ms | `ease-in` |

Todas por debajo de 250 ms (FR-024).

### 3.5 Marca en pantalla

| Qué | Alto | Ancho |
|---|---|---|
| Logotipo en las pantallas de acceso y carga (`.logo-img`) | 112 px | Según la proporción de la imagen generada (unos 348 px) |
| Sello en Inicio (`.topbar-seal`) | 44 px | Ídem (unos 137 px) |

El ancho exacto se escribe en el CSS cuando se genere la imagen: alto × ancho de la imagen ÷ alto de la imagen, redondeado.

## 4. Estado en memoria (nuevo, solo en la interfaz)

| Qué | Dónde | Vida |
|---|---|---|
| Aviso que se está cerrando: copia de su `DialogSpec` | `Dialog.tsx`, junto a la pila `active` | 120 ms tras `closeDialog`. Luego se borra |
| Clase `on-player` en `.app-root` | `App.tsx`, calculada en cada pintado a partir de la pantalla actual | Mientras la pantalla actual es `Player` |
