<!--
Sync Impact Report
- Versión: (plantilla sin versión) → 1.0.0
- Principios definidos (primera versión):
  I. Simplicidad ante todo
  II. Español de España, con opción de inglés
  III. Cero alcance fantasma
  IV. Verificable por una persona no técnica
  V. Respeto por los datos del usuario
- Secciones añadidas: Restricciones, Flujo de trabajo, Gobierno
- Secciones eliminadas: ninguna
- Plantillas: no se modifican; leen esta constitución en tiempo de ejecución.
- TODOs pendientes: ninguno
-->

# Constitución de MyTv

MyTv es una herramienta para ver mi IPTV. Estas reglas mandan sobre cualquier otra decisión.

## Principios

### I. Simplicidad ante todo

- Ante dos soluciones válidas, se elige SIEMPRE la más simple.
- Esto es una versión 1: NO se añade complejidad "por si acaso" (capas, configuraciones,
  abstracciones o dependencias que hoy no hacen falta).
- Toda complejidad extra debe justificarse por escrito en el plan.

**Por qué**: lo simple se termina, se entiende y se arregla antes.

### II. Español de España, con opción de inglés

- Todo el producto (textos, mensajes, errores, documentación para el usuario) está en español
  de España por defecto.
- El usuario DEBE poder cambiar el idioma a inglés desde la app.
- Ningún texto visible puede quedar escrito solo en un idioma.

**Por qué**: el producto es para el mercado español, pero debe poder usarse en inglés.

### III. Cero alcance fantasma

- NO se implementa ninguna funcionalidad que no esté escrita en la spec.
- Si surge una idea nueva, se propone (se anota para una futura spec); no se construye.

**Por qué**: lo que no está en la spec no se ha pedido, no se ha revisado y no se puede verificar.

### IV. Verificable por una persona no técnica

- Cada criterio de éxito DEBE poder comprobarse usando la app, sin leer código ni usar
  herramientas técnicas.
- Los criterios se redactan como pasos y resultados visibles ("abro X, pulso Y, veo Z").

**Por qué**: si no se puede comprobar usando la app, no sabemos si funciona para quien la usa.

### V. Respeto por los datos del usuario

- Se pide solo lo imprescindible para que la app funcione.
- NO se escriben claves, contraseñas, tokens ni otros secretos en el código ni en el
  repositorio.

**Por qué**: menos datos es menos riesgo; un secreto en el código acaba filtrándose.

## Restricciones

- Las URLs de listas IPTV y credenciales del usuario las introduce el propio usuario; nunca
  vienen incluidas en el código.
- Cada nueva dependencia debe tener un motivo claro (Principio I).

## Flujo de trabajo

- Orden: spec → plan → tareas → implementación. No se programa sin spec.
- Antes de dar algo por terminado se revisa contra estos cinco principios.

## Gobierno

- Esta constitución está por encima de cualquier otra práctica del proyecto.
- Para cambiarla: se propone el cambio, se explica el motivo y se actualiza este documento.
- Versionado: MAYOR si se elimina o redefine un principio; MENOR si se añade un principio o
  sección; PARCHE para aclaraciones o redacción.
- Cada plan y cada revisión deben comprobar que se cumplen los principios.

**Versión**: 1.0.0 | **Ratificada**: 2026-12-09 | **Última modificación**: 2026-12-09
