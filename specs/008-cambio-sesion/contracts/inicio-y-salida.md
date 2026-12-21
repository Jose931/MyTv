# Contrato: recuadro del perfil, aviso al salir y Esc en la primera pantalla

**Feature**: [spec.md](../spec.md) · **Decisiones**: [research.md](../research.md) · **Datos**: [data-model.md](../data-model.md)

Amplía los contratos de Inicio anteriores ([spec 003](../../003-mytv-side-menu/contracts/) y [spec 004 pantallas.md](../../004-mytv-profiles/contracts/pantallas.md)). Lo que no se menciona sigue igual.

## 1. Recuadro del perfil (US1)

### Dónde y cómo se ve

- **Pantalla**: solo en Inicio ([Home.tsx](../../../src/app/screens/Home.tsx)), dentro de `.topbar`, en todas las pestañas: Todo, Películas, Series, Canales en directo y Ajustes (FR-001, FR-007).
- **Posición**: la primera por la izquierda.

  | Búsqueda | Fila de arriba |
  |---|---|
  | Cerrada | [recuadro] [🔍 Buscar] [Todo] [Películas] … |
  | Abierta | [recuadro] [campo de búsqueda] [Todo] [Películas] … |

- **Contenido**: el `Avatar` del perfil en uso, en tamaño pequeño, con su imagen o con la inicial de su nombre (FR-002). Sin texto visible y sin `title` (FR-024).
- **Tamaño**: cuadrado y de la misma altura que las pestañas. No puede hacer más alto el menú superior, porque el menú lateral empieza a una altura fija (`top: 120px`, o `190px` con el aviso de caducidad).
- **Sin perfil en la cuenta** (eliminado desde otro dispositivo): el recuadro no se pinta. `checkProfile` lleva a elegir perfil (research D-03).

### Cambios en `Buttons.tsx`

- `ButtonSpec.avatar?: { name: string; image: string | null }`. Si está, el botón pinta `<Avatar small …/>` en lugar de `label` y lleva la clase `btn-avatar`.
- `label` se sigue rellenando (con el nombre del perfil) porque lo usa `keepFocus`, pero no se ve.
- Los demás botones no cambian.

### Columnas de la zona `home-tabs`

| Columna | Búsqueda cerrada | Búsqueda abierta |
|---|---|---|
| 0 | Recuadro | Recuadro |
| 1 | 🔍 | Todo |
| 2 … | Todo, Películas, Series, Canales en directo, Ajustes | Películas … Ajustes |

Si el perfil no está en la cuenta, no hay recuadro y las columnas son las de hoy (`lead = 0`).

- `tabCol(pestaña, abierta)` suma `lead`: 1 con recuadro y 0 sin él.
- `SEARCH_BUTTON` deja de ser una constante: es `{ zoneId: 'home-tabs', row: 0, col: lead }`, calculada en cada pintado.
- Lo que usa `tabCol` sigue igual, con el número nuevo:
  - ↑ desde el contenido, que va a la pestaña activa (FR-010);
  - ↑ desde la primera entrada del menú lateral (`onTop`);
  - elegir una pestaña con la búsqueda abierta;
  - la rejilla vacía (`onEmpty`).

### Teclas

| Foco en | Tecla | Efecto |
|---|---|---|
| 🔍 | ← | Recuadro (FR-003) |
| Recuadro, con la búsqueda cerrada | → | 🔍 |
| Recuadro | ↓ | Igual que desde una pestaña: al contenido o, con la búsqueda abierta, al campo |
| Recuadro | OK, Intro o clic | Abre "¿Quién está viendo?" (§1.4) |
| Campo de búsqueda, sin escribir (solo en la TV) | ← | Recuadro (research D-04) |
| Recuadro, con la búsqueda abierta | → | Campo de búsqueda |
| Todo, con la búsqueda abierta | ← | Campo de búsqueda |
| Campo de búsqueda, sin escribir (solo en la TV) | → | Todo |
| Campo de búsqueda, en Windows | ← / → | Mueven el cursor dentro del texto, como hoy. Para llegar al recuadro con el teclado, primero Esc cierra la búsqueda |

- **El foco al abrir Inicio no cambia**: `home-tabs` sigue sin foco automático (FR-010, US1-12).
- **Ratón en Windows**: el recuadro es un botón de `Buttons` y sigue la regla general de [raton-windows.md](./raton-windows.md):
  - pasar el ratón lo resalta;
  - el clic deja el foco en él y lo pulsa (US1-4).

### Al pulsarlo

1. `router.push('Profiles')`, igual que "Cambiar de perfil" de Ajustes (FR-004, FR-009). `Profiles.tsx` no cambia.
2. "¿Quién está viendo?" se abre encima de Inicio:
   - con el foco en el perfil en uso;
   - con "Añadir perfil" y "Editar perfiles";
   - en Windows, con "← Atrás".
3. **Al elegir un perfil**, otro o el mismo:
   - se espera la sincronización, 5 s como mucho;
   - después, `goNext(…, false)` lleva a Inicio > Todo, desde el principio, con ese perfil, sin volver a descargar el contenido y sin cambiar de IPTV (FR-005, US1-6, US1-8);
   - el recuadro enseña el avatar del perfil nuevo.
4. **Atrás**, Esc o "← Atrás": Inicio vuelve como estaba, con la misma pestaña, la misma entrada lateral y la lupa como estaba (abierta con su texto, o abierta y vacía). El foco vuelve al recuadro y el perfil es el mismo (FR-006, US1-7).

### Siempre al día (FR-008)

- Inicio se vuelve a pintar tras cada sincronización (`onSynced`). Una imagen o un nombre cambiados en otro dispositivo se ven en cuanto llegan.
- Al volver de "Editar perfiles", Inicio se monta de nuevo con lo guardado.

## 2. Aviso al salir en la TV (US2)

- **Dónde**: el `exitHandler` del router ([main.tsx](../../../src/main.tsx)). Se llama cuando Atrás llega a la primera pantalla sin nada más que cerrar (research D-05).
- **En la TV**:

  ```ts
  confirm(t('exit.confirm'), t('exit.quit'), () => platform.exit());
  ```

| Parte | Contenido |
|---|---|
| Mensaje | `exit.confirm`: "¿Quieres salir de MyTv?" |
| Botones | "Cancelar" (`common.cancel`) a la izquierda y "Salir" (`exit.quit`) a la derecha |
| Foco al abrir | "Cancelar" (FR-012) |

| Tecla en el aviso | Efecto |
|---|---|
| → y OK sobre "Salir" | Cierra la app como hoy, con `webOS.platformBack()` (FR-013) |
| OK sobre "Cancelar" o Atrás | Cierra el aviso. La misma pantalla y el foco donde estaba (FR-013, SC-004) |
| Atrás dos veces seguidas | La primera abre el aviso y la segunda lo cierra. Nunca se sale sin "Salir" (SC-003) |

**Cuándo no sale**: en todos estos casos Atrás llega antes a otro sitio, así que el aviso no aparece (FR-014):

- otro aviso abierto;
- la búsqueda abierta;
- el menú lateral abierto;
- una entrada lateral elegida;
- una pantalla encima de otra.

**Cuándo sí sale**: en "¿Quién está viendo?" y en las pantallas de acceso cuando son la primera, también tras volver de 30 minutos fuera (US2-6).

**Botones del sistema del mando**: no llegan a la app y no cambian (FR-016).

## 3. Esc en la primera pantalla de Windows (US2-8, US3-3)

- El mismo `exitHandler`, en Windows, llama a `platform.leaveFullScreen()` ([ventana-windows.md §3](./ventana-windows.md)).
  - A pantalla completa, vuelve la ventana normal.
  - En ventana normal no hace nada, como hoy. No sale ningún aviso (FR-015).
- El botón "atrás" del ratón ya es Esc (`installMouseBack`), así que hace lo mismo.
- **Esc en un campo de texto** nunca llega al `exitHandler`. Hace lo de hoy y no quita la pantalla completa (FR-020).

```ts
router.setExitHandler(() => {
  if (platform.id === 'webos') confirm(t('exit.confirm'), t('exit.quit'), () => platform.exit());
  else if (platform.leaveFullScreen) platform.leaveFullScreen();
});
```

## 4. Textos

| Clave | es.json | en.json |
|---|---|---|
| `exit.confirm` | ¿Quieres salir de MyTv? | Do you want to exit MyTv? |
| `exit.quit` | Salir | Exit |

La prueba de paridad de idiomas ([i18n.test.ts](../../../tests/unit/i18n.test.ts)) los cubre (SC-007).

## 5. Comprobación con la app

- **Recuadro del perfil**: [quickstart.md §3](../quickstart.md).
- **Aviso de salida**: [quickstart.md §4](../quickstart.md).

No hay pruebas automáticas nuevas para el recuadro ni para el aviso: son pantallas, y su lógica ya está probada (`goNext`, `confirm`, router).
