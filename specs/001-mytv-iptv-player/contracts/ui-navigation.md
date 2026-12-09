# Contrato: pantallas, navegación y teclas

**Tipo**: contrato de interfaz de usuario (lo que la persona ve y cómo se maneja).
**Referencias**: [spec.md](../spec.md) · [research.md R-12, R-13](../research.md)

## 1. Teclas → acciones

| Acción | TV LG (mando) | Windows |
|--------|---------------|---------|
| Mover foco | Flechas (37–40) | Flechas · ratón (pasar por encima) |
| OK / Elegir | OK (13) | Intro · clic |
| Atrás | Atrás (461) | Esc · botón "atrás" del ratón · botón ← en pantalla |
| Reproducir / Pausa | Reproducir (415) / Pausa (19) | Espacio · clic en el botón |
| Detener | Detener (413) → igual que Atrás | – |
| Avanzar / Retroceder 30 s | Avance (417) / Retroceso (412) | – (ver fila siguiente) |
| Avanzar / Retroceder 10 s (película/episodio) | Derecha / Izquierda con los controles ocultos | Derecha / Izquierda · clic en la barra de progreso |
| Canal siguiente / anterior (directo) | Arriba/Abajo o Canal+ (33) / Canal− (34) | Arriba / Abajo |
| Información del programa (directo) | OK o Información (457) | Intro · clic en el vídeo |

- En la pantalla de inicio, Atrás **sale de la app** en la TV y no hace nada en Windows (se cierra
  con la ventana).
- Mientras un campo de texto tiene el foco, las letras, Retroceso y las flechas izquierda/derecha
  editan el texto; Arriba/Abajo y Atrás/Esc salen del campo.
- El elemento con el foco tiene **siempre** un marco visible de alto contraste y se desplaza a la
  vista (FR-029).

## 2. Mapa de pantallas

```text
Acceso ──Entrar──▶ Carga (progreso) ──▶ Inicio
  └──"Registro de errores"──▶ Registro de errores ──Atrás──▶ Acceso (con lo escrito)

Inicio [Todo | Películas | Series | Canales en directo | Buscar | Ajustes]
  ├─ Todo: Seguir viendo · Mi lista · Películas recientes · Series recientes · Canales en directo
  │        (las tres últimas con "Ver todo" → su apartado)
  ├─ Películas / Series / Canales: filas por categoría (orden del proveedor) + "Buscar en …"
  │     └─ Categoría (rejilla) + "Buscar en esta categoría"
  ├─ Buscar (general: películas y series, agrupadas por tipo)
  └─ Ajustes: cuenta (usuario, servidor, caducidad) · Actualizar contenido · Idioma ·
              Registro de errores · Cerrar sesión

Ficha de película ──Reproducir / Continuar──▶ Reproductor
Ficha de serie ──Temporada──▶ Episodios ──▶ Reproductor
Canal ──OK──▶ Reproductor (directo) · "Programación" ──▶ Guía del canal
Cualquier tarjeta ──"Añadir a / Quitar de Mi lista" (en la ficha; en canales, desde su guía)
```

Atrás siempre vuelve a la pantalla anterior de esta jerarquía (FR-029, US2-6) y el foco vuelve al
elemento desde el que se entró.

## 3. Elementos comunes

- **Tarjeta de título**: imagen (o genérica), nombre, **tipo** (Película / Serie / Canal) y
  **categoría del proveedor** (FR-010). En Seguir viendo, barra de progreso.
- **Fila**: título de la fila + tarjetas en horizontal (virtualizada).
- **Mensaje de error**: diálogo con el texto, botón "Aceptar" y, cuando aplica, "Reintentar". Es el
  único camino para mostrar errores y el que los registra (data-model, ErrorLogEntry).
- **Aviso de campo** (solo en Acceso): texto bajo el campo con el problema; no es un mensaje de
  error ni se registra.
- **Botón ← Atrás** (solo Windows): arriba a la izquierda en todas las pantallas salvo Inicio,
  Acceso y Carga; equivale a Esc. En el reproductor forma parte de los controles.
- **Confirmación**: diálogo con "Cancelar" (foco inicial) y la acción (Cerrar sesión, Borrar
  registro).
- **Aviso de caducidad**: banner con la fecha y botón "Cerrar" (FR-006).

## 4. Reproductor

**Película / episodio** (los controles aparecen con cualquier tecla o movimiento del ratón y se
ocultan tras 5 s):

```text
[ ← Atrás ]                                             [ Audio y subtítulos ]
──────────────●───────────────────────────────  01:12:03 / 02:05:40
            [ ⏪ 10 s ]   [ ⏯ ]   [ 10 s ⏩ ]
```

**Menú Audio y subtítulos** (SC-006: ≤ 4 pulsaciones para cambiar):

```text
Audio                  Subtítulos
● Español              ○ Desactivados
○ Inglés               ● Español
                       ○ Inglés
```

Sin subtítulos → "No hay subtítulos disponibles"; con un único audio → solo ese, marcado (US4-5).

**Canal en directo**: al entrar o cambiar de canal, banner 4 s con nombre del canal, programa
actual (hora inicio–fin) y siguiente. OK/Información lo vuelve a mostrar con el botón
"Audio y subtítulos".

**Superposiciones**:

- "Reconectando…" mientras dura el reintento (≤ 60 s).
- "Siguiente episodio en 10 s" con cuenta atrás y "Atrás para cancelar".

## 5. Textos

Todos los textos visibles salen de `src/core/i18n/es.json` y `en.json` (mismas claves; una prueba
lo comprueba). Formato de fecha: `dd/mm/aaaa` en español, `mm/dd/yyyy` en inglés. Los nombres de
títulos, categorías y programas son del proveedor y no se traducen.
