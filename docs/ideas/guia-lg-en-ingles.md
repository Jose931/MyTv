# Idea para una spec futura: la guía de instalación en la TV LG, también en inglés

> Estado: **idea anotada, sin especificar** (Principio III: se anota, no se construye).
> Surge de: el análisis de `specs/008-cambio-sesion` (2026-12-21).
> Uso: pasar el texto de la sección "Descripción para /speckit-specify" a `/speckit-specify`.

## Descripción para /speckit-specify

La guía para instalar y usar MyTv en la TV LG (`docs/instalacion-lg-webos.md`) solo está en
español. La de Windows sí tiene su versión en inglés (`docs/en/windows-installation.md`). Quiero que
la de la TV también la tenga, para que nadie se quede con una parte de la documentación en un solo
idioma (Principio II).

Comportamiento que espero:

- Una guía en inglés en `docs/en/`, con los mismos pasos y avisos que la española.
- Las dos guías se enlazan entre sí, igual que las de Windows.
- A partir de entonces, cada spec que cambie lo que se ve en la TV actualiza las dos a la vez.
- Al traducirla, añadir lo que trajo la spec 008 en la TV: el recuadro del perfil en Inicio y el
  aviso "¿Quieres salir de MyTv?" al pulsar Atrás.

Fuera de alcance: cambiar la app, otros idiomas y rehacer la guía española.
