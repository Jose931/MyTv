# Contrato: reproductor, fichas y textos

**Feature**: [spec.md](../spec.md) · **Decisiones**: [research.md](../research.md) · **Datos**: [data-model.md](../data-model.md)

Sustituye lo que se indica de los contratos de la spec 001 ([ui-navigation.md](../../001-mytv-iptv-player/contracts/ui-navigation.md) y [platform-adapter.md](../../001-mytv-iptv-player/contracts/platform-adapter.md)). Lo demás sigue igual.

## 1. Seguir viendo y fichas

**Elegir un título de Seguir viendo** (fila de inicio o menú lateral) abre su ficha, igual que cualquier otra tarjeta.

| Ficha | Botones, en orden |
|---|---|
| Película a medias | Continuar · Reproducir · Favoritos · Dejar de ver |
| Película que no está a medias | Reproducir · Favoritos |
| Serie en Seguir viendo | Favoritos · Dejar de ver. Debajo, temporadas y episodios |
| Otra serie | Favoritos. Debajo, temporadas y episodios |

**Serie en Seguir viendo**: se abre con su temporada y con el episodio guardado seleccionado. Si ese episodio ya no existe, por la primera temporada. Mientras la ficha carga, y si no llega a cargar, queda seleccionado el primer botón.

**Reproducir**:

| Acción | Resultado |
|---|---|
| Continuar | Retoma sin preguntar |
| Reproducir en una película a medias, u OK en el episodio a medias | Cuadro para retomar |
| Cualquier otro caso | Empieza desde el principio, sin preguntar |

**Cuadros de la ficha**:

| Cuadro | Botones (el primero en negrita es el seleccionado al abrir) | Atrás |
|---|---|---|
| Retomar | **Retomar** · Desde el principio | Cierra; no cambia nada |
| Dejar de ver | **Cancelar** · Dejar de ver | Cierra; no cambia nada |

Al confirmar "Dejar de ver" se sigue en la ficha, con Reproducir seleccionado (película) o Favoritos (serie).

## 2. Salir del vídeo

Salir es pulsar Atrás o Parar en el mando, Esc, el botón "atrás" del ratón o "← Atrás" en los controles. Todos hacen lo mismo:

| Estado | Resultado |
|---|---|
| Canal en directo | Sale |
| Aún no ha empezado (cargando o reconectando) | Sale. No se guarda nada |
| En marcha o en pausa | Pausa y abre el cuadro |
| Reconectando, con el vídeo ya empezado | Abre el cuadro con el último minuto visto. Los reintentos siguen |
| Cuenta atrás del siguiente episodio | La cancela y sale |
| Ventana de Audio y subtítulos abierta | Cierra solo la ventana |
| Cuadro de salir ya abierto | Atrás: como Cancelar. Parar: nada |

**Cuadro**: **Parar** (seleccionado) · Cancelar.

| Resultado | Efecto |
|---|---|
| Parar | Guarda el minuto mostrado, o da el título por visto (data-model §5), y vuelve a la pantalla anterior |
| Cancelar o Atrás | El vídeo sigue, salvo que ya estuviera en pausa antes de abrir el cuadro |
| La reconexión lo consigue con el cuadro abierto | El vídeo queda en pausa; el cuadro sigue |
| La reconexión falla, o el proveedor rechaza la cuenta | El cuadro se cierra y sale el aviso de siempre |

## 3. Ventana de Audio y subtítulos

```text
┌ Audio ─────────┐ ┌ Subtítulos ───────┐
│ ● Español      │ │ ● Desactivados    │  [ Aceptar ]
│ ○ Inglés       │ │ ○ Español         │
└────────────────┘ └───────────────────┘
```

| Tecla | Efecto |
|---|---|
| ↑ ↓ | Dentro de la columna |
| ← → | Entre Audio, Subtítulos y Aceptar. Se saltan las columnas vacías |
| OK en una opción | Cambia la marca. El vídeo no cambia |
| OK en Aceptar | Aplica las dos columnas a la vez, recuerda la elección y cierra |
| Atrás | Cierra sin aplicar nada |

- Al abrir se selecciona el audio marcado; si no hay audios, el subtítulo marcado; si no hay nada, Aceptar.
- Al entrar en una columna con ← o →, se llega a su opción marcada.
- Con el ratón: un clic marca y otro en Aceptar confirma.
- El vídeo sigue en marcha. Vale también para los canales, donde la elección no se recuerda.

## 4. Botones sobre el vídeo

| Botón | Cuándo | Al pulsarlo |
|---|---|---|
| Ver siguiente capítulo | data-model §4 | Da por visto el actual y reproduce el siguiente desde el principio, sin cuadro ni cuenta atrás |
| Saltar introducción | data-model §4 | Va al final de la introducción y el botón desaparece |

**Selección y teclas**:

| Situación | OK | Flechas | Pausa y demás teclas |
|---|---|---|---|
| Controles ocultos, con botón | Pulsa el botón | Como hoy (← → saltan 10 s), y muestran los controles | Como hoy |
| Controles ocultos, sin botón | Pausa o sigue, como hoy | Como hoy | Como hoy |
| Controles a la vista | Pulsa lo seleccionado | Se llega al botón con ↑ desde los de abajo y con ↓ desde los de arriba | Como hoy |

- Si el botón aparece con los controles a la vista, la selección no se mueve.
- Cuando los controles se ocultan, la selección pasa al botón.
- Cuando los controles aparecen, la selección va a ⏯, como hoy.
- Si el botón desaparece estando seleccionado y los controles siguen a la vista, la selección va a ⏯.

**Posición**: abajo a la derecha, a 260 px del borde inferior. No tapa la barra de progreso ni los subtítulos.

## 5. Interfaz `Player` (plataformas)

La forma de la interfaz no cambia. Cambian estas garantías:

| Garantía | TV | Windows |
|---|---|---|
| `time` se emite una vez por segundo como máximo, y tras cada salto | Ya se cumple | `windows/mpv.js` reenvía `time-pos` solo si cambia el segundo |
| `stalled` no se emite con el vídeo en pausa | No se arma la espera si `video.paused`; `pause` la cancela | `pause` la cancela |
| Tras un `stalled`, si vuelven los datos se emite `playing` (research D-17) | Ya se cumple | Al terminar `paused-for-cache` |
| Justo después de pedir una pista, la espera antes de `stalled` es de 15 s (research D-17) | No hace falta | `selectAudio` y `selectText` |
| Al cargar no se dan las pistas del vídeo anterior | Las listas se vacían al cambiar `src` | Hasta `file-loaded` |
| `load` empieza siempre en marcha | Ya se cumple | `pause=no` |
| `load` empieza con las pistas por defecto del vídeo | Ya se cumple | `aid=auto`, `sid=auto` |

Orden de carga en Windows:

```text
loadfile <url> replace -1 pause=no,aid=auto,sid=auto[,start=<seg>]
```

Las opciones de arranque de mpv que se añadan salen del diagnóstico (research D-03) y se anotarán aquí.

## 6. Diálogos

`showDialog(spec)` y `confirm(…)` devuelven el identificador del cuadro, que se puede pasar a `closeDialog(id)`. El reproductor y las fichas cierran así el suyo al desmontarse. Los usos actuales no cambian.

## 7. Textos nuevos

| Clave | Español | Inglés |
|---|---|---|
| `player.exitConfirm` | ¿Quieres parar el vídeo en el minuto {time}? | Stop the video at {time}? |
| `player.exit` | Parar | Stop |
| `player.nextEpisode` | Ver siguiente capítulo | Watch next episode |
| `player.skipIntro` | Saltar introducción | Skip intro |
| `detail.resumeAsk` | Lo dejaste en el minuto {time}. ¿Quieres retomarlo o verlo desde el principio? | You stopped at {time}. Resume or start from the beginning? |
| `detail.resume` | Retomar | Resume |
| `detail.fromStart` | Desde el principio | From the beginning |
| `detail.stopWatching` | Dejar de ver | Stop watching |
| `detail.stopConfirm` | ¿Dejar de ver {titulo}? Se quitará de Seguir viendo y se borrará el minuto guardado. | Stop watching {titulo}? It will be removed from Continue watching and your saved position will be deleted. |

- `{time}` usa el formato de los controles: `12:34` o `01:12:34`.
- Se reutilizan `common.accept` y `common.cancel`. No se elimina ningún texto.
