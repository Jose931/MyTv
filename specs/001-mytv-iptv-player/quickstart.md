# Quickstart: compilar, ejecutar y validar MyTv

**Fecha**: 2026-12-09 | **Plan**: [plan.md](./plan.md) | **Spec**: [spec.md](./spec.md)

Guía para comprobar de principio a fin que la feature funciona. Los pasos de **validación** (§4) se
hacen usando solo la app, sin herramientas técnicas (Principio IV). Los detalles de datos y
contratos están en [data-model.md](./data-model.md) y [contracts/](./contracts/).

## 1. Requisitos

- Windows 10/11 con **Node.js LTS** (24.x).
- `mpv.exe` (build de Windows de 64 bits) copiado en `windows/resources/mpv/` (no se sube al
  repositorio; ver `windows/resources/mpv/README.md`).
- Para la TV: TV LG con webOS 4.0+ en modo desarrollador y `@webos-tools/cli` instalado y
  conectado (pasos 1–4 de [docs/instalacion-lg-webos.md](../../docs/instalacion-lg-webos.md)).
- Credenciales: copiar `.env.example` como `.env.local` y rellenarlo (nunca se sube; Principio V).
  Sin cuenta real se puede usar el servidor simulado.

## 2. Comandos

```powershell
npm install                 # dependencias
npm test                    # pruebas unitarias (Vitest) de src/core
npm run typecheck           # tsc --noEmit
npm run mock                # servidor Xtream simulado en http://localhost:8787
npm run mock -- --titles 50000   # ídem con un catálogo de 50.000 títulos
npm run dev:windows         # compila en modo vigilancia y abre la app en Electron
npm run build               # genera dist/ (app.js para chrome53 + app.css + index.html)
npm run package:webos       # → out/com.mytv.app_<versión>_all.ipk
npm run install:webos       # instala el .ipk en el dispositivo "tv"
npm run package:windows     # → out/MyTv-Setup-<versión>.exe
```

**Resultado esperado**: `npm test` y `npm run typecheck` terminan sin errores; los dos paquetes se
generan en `out/`.

Credenciales del servidor simulado: servidor `http://localhost:8787` (o la IP del PC desde la TV),
usuario `demo`, contraseña `demo`. Usuarios especiales para provocar errores:

| Usuario / contraseña | Comportamiento |
|----------------------|----------------|
| `demo` / `incorrecta` | credenciales rechazadas |
| `caducada` / `demo` | cuenta caducada el 01/12/2026 |
| `porcaducar` / `demo` | caduca dentro de 5 días |
| `limite` / `demo` | `active_cons = max_connections` al reproducir |
| `lento` / `demo` | el servidor no responde (cuelga la petición) |
| `roto` / `demo` | todos los contenidos devuelven 404 |

## 3. Spike (antes de construir pantallas)

Ver [research.md R-14](./research.md). Se da por superado cuando, en los dispositivos reales:

1. La TV descarga el listado completo de películas de la cuenta real a través del servicio y muestra
   el número de títulos.
2. La TV reproduce un canal y una película MKV, y lista sus pistas de audio y subtítulos.
3. En Windows se ve el vídeo de mpv bajo la interfaz transparente; la ventana se mueve,
   redimensiona y pasa a pantalla completa sin descuadrarse, y teclado y ratón responden.

Si (3) falla, se aplica el plan B (R-05) y se actualizan research.md y el contrato antes de seguir.

## 4. Validación (usando solo la app)

Hacer cada escenario en la **TV con el mando** y en **Windows con teclado y con ratón**. Marcar
cada fila al comprobarla.

### Acceso y catálogo (US1)

| # | Pasos | Resultado esperado | Ref. |
|---|-------|--------------------|------|
| 1 | Instalar y abrir la app por primera vez | Pantalla de acceso con Servidor, Usuario y Contraseña | US1-1 |
| 2 | Escribir ` proveedor.tv:8080/ ` (con espacios y barra) y credenciales válidas; Entrar | Barra de progreso y luego Inicio con Canales, Películas y Series; menos de 2 min desde abrir la app | US1-2, SC-001 |
| 3 | Cerrar sesión, entrar con contraseña incorrecta | "Usuario o contraseña incorrectos"; Servidor y Usuario siguen escritos | US1-3 |
| 4 | Pulsar "Registro de errores" y luego Atrás | Aparece ese error; al volver, lo escrito sigue ahí | US1-6 |
| 5 | Cerrar y abrir la app | Entra directa a Inicio en menos de 10 s | US1-4, SC-002 |
| 6 | Ajustes → Actualizar contenido (simulado: añadir un título y repetir) | Aparece el título nuevo | US1-5 |
| 7 | Apagar el wifi y abrir la app sin sesión | "No hay conexión a internet" con Reintentar; la app no se cierra | Edge, SC-011 |
| 8 | Entrar con el usuario `lento` | "El servidor del proveedor no responde" en ≤ 30 s | SC-012 |

### Explorar y reproducir (US2)

| # | Pasos | Resultado esperado | Ref. |
|---|-------|--------------------|------|
| 9 | Inicio → Todo | Filas en orden: Seguir viendo, Mi lista (si tienen algo), Películas recientes, Series recientes, Canales en directo; cada una de las 3 últimas con "Ver todo" | US2-2 |
| 10 | Elegir Películas | Solo películas, por categorías del proveedor y en su orden; sin categorías vacías | US2-1 |
| 11 | Mirar cualquier tarjeta | Tipo y categoría visibles | US2-3, FR-010 |
| 12 | Abrir una película | Carátula, título, sinopsis, año, valoración, Reproducir; sin huecos si falta algo | US2-4 |
| 13 | Abrir una serie, elegir temporada | Lista de episodios reproducibles | US2-5 |
| 14 | Recorrer todas las pantallas solo con flechas, OK y Atrás | Siempre se ve el foco; Atrás vuelve atrás | US2-6, SC-005 |
| 15 | Reproducir una película: pausar, reanudar, avanzar, retroceder, Atrás | Funciona y vuelve a la ficha | US2-7, US2-8 |
| 16 | Llevar un episodio (no último) al final | "Siguiente episodio en 10 s"; a 0 empieza el siguiente. Repetir pulsando Atrás: no se reproduce | US2-9 |
| 17 | Llevar una película al final | Vuelve a la ficha | US2-10 |
| 18 | Entrar con `roto` y reproducir algo | "No se puede reproducir este contenido" y vuelta atrás | Edge, SC-011 |
| 19 | Entrar con `limite` y reproducir algo | "Has alcanzado el número máximo de dispositivos conectados" | Edge |
| 20 | Cortar la red 20 s durante una película | "Reconectando…" y sigue en el mismo punto. Cortar 70 s: mensaje y vuelta atrás | Edge, SC-012 |
| 21 | Con 50.000 títulos (`npm run mock -- --titles 50000`), moverse por filas y categorías | Respuesta inmediata (< 0,5 s por pulsación) | SC-010 |

### Búsqueda (US3)

| # | Pasos | Resultado esperado | Ref. |
|---|-------|--------------------|------|
| 22 | Buscador general: `accion`, `camion`, `pelicula` | Todos los títulos con "Acción", "Camión", "Película", agrupados por tipo, en < 2 s | US3-1, SC-004 |
| 23 | Buscador general: nombre de un canal | No aparece | US3-2 |
| 24 | Buscar dentro de Series, y dentro de una categoría | Solo resultados de ese apartado / categoría | US3-3, US3-4 |
| 25 | Buscar `zzzz` | "No se han encontrado resultados" | US3-5 |
| 26 | En la TV, abrir el buscador | Aparece el teclado en pantalla y se escribe con el mando | US3-6 |
| 27 | Desde Inicio, buscar una película y empezar a verla con el mando | Menos de 1 minuto | SC-003 |

### Audio y subtítulos (US4)

| # | Pasos | Resultado esperado | Ref. |
|---|-------|--------------------|------|
| 28 | Reproducir un contenido con varios audios y subtítulos; abrir el menú | Idiomas de audio y subtítulos + "Desactivados" | US4-1 |
| 29 | Elegir subtítulos, luego "Desactivados", luego otro audio | Cambia en ≤ 4 pulsaciones; el vídeo sigue en el mismo punto | US4-2..4, SC-006 |
| 30 | Contenido sin subtítulos | "No hay subtítulos disponibles" | US4-5 |

### Cuenta (US5)

| # | Pasos | Resultado esperado | Ref. |
|---|-------|--------------------|------|
| 31 | Abrir Ajustes | Usuario, servidor y fecha de caducidad | US5-1 |
| 32 | Entrar con `porcaducar` | Aviso con la fecha, que se puede cerrar | US5-2 |
| 33 | Entrar con `caducada` | "Tu servicio caducó el 01/12/2026" y vuelta al acceso | US5-3 |
| 34 | Con datos en Mi lista, cambiar a `caducada` y volver a `demo` | Mi lista y Seguir viendo de `demo` intactos | US5-4, US5-6 |
| 35 | Cerrar sesión (confirmar) y volver a abrir la app | Pide credenciales; la contraseña no aparece rellena | US5-5 |
| 36 | Entrar con otra cuenta | Mi lista y Seguir viendo vacíos | US5-6 |
| 37 | Ajustes → Registro de errores tras los pasos anteriores | Errores con fecha, tipo, usuario, contenido y mensaje, del más reciente al más antiguo; ninguno muestra la contraseña; nunca más de 50 | US5-7, SC-013 |
| 38 | "Borrar registro" (confirmar) | "No hay errores registrados" | US5-7 |
| 39 | Cambiar a Inglés, recorrer todas las pantallas y mensajes; cerrar y abrir | Ningún texto en español; se mantiene el inglés. Repetir a la inversa | US5-8, SC-008 |

### Seguir viendo y Mi lista (US6)

| # | Pasos | Resultado esperado | Ref. |
|---|-------|--------------------|------|
| 40 | Ver 10 min de una película y salir | Primera en "Seguir viendo" con barra de progreso | US6-1 |
| 41 | Reproducirla desde "Seguir viendo" | Empieza a < 10 s del punto donde se dejó | US6-2, SC-007 |
| 42 | Llevar un episodio a > 95 % y salir | Sale de la fila; aparece el siguiente episodio | US6-3 |
| 43 | Añadir una película, una serie y un canal a Mi lista; quitar uno | Aparecen / desaparece en "Mi lista" | US6-4 |
| 44 | Cerrar y abrir la app | Seguir viendo y Mi lista se mantienen | US6-5 |
| 45 | (Simulado) retirar un título de Mi lista y Actualizar contenido | Desaparece sin errores | US6-6 |

### Guía de TV (US7)

| # | Pasos | Resultado esperado | Ref. |
|---|-------|--------------------|------|
| 46 | Seleccionar un canal con guía | Programa actual y siguiente con horas | US7-1 |
| 47 | Abrir "Programación" | Programas de las próximas horas | US7-2 |
| 48 | Canal sin guía | "Sin información de programación"; se puede reproducir | US7-3 |
| 49 | En reproducción, OK / Información | Programa actual y siguiente encima de la imagen | US7-4 |
| 50 | Arriba/Abajo (Canal± en la TV) en el último canal de la categoría | Pasa al primero, y al revés; se ve el nombre y el programa | US7-5 |

### Instalación (FR-032, SC-009)

| # | Pasos | Resultado esperado |
|---|-------|--------------------|
| 51 | Una persona sin conocimientos técnicos sigue `docs/instalacion-lg-webos.md` | App instalada en la TV en < 45 min |
| 52 | Ídem con `docs/instalacion-windows.md` | App instalada en Windows en < 5 min |

## 5. Revisión final contra la constitución

Antes de dar la feature por terminada, comprobar la tabla "Constitution Check" de
[plan.md](./plan.md) y que no hay ninguna funcionalidad fuera de la spec.
