# Modelo de datos: mejoras en la reproducción y en Seguir viendo

**Feature**: [spec.md](./spec.md) · **Decisiones**: [research.md](./research.md)

Solo se describe lo que cambia. El resto sigue como en el [modelo de la spec 004](../004-mytv-profiles/data-model.md).

| Dato | Dónde vive | Cambio |
|---|---|---|
| Progreso (Seguir viendo) | Dispositivo y servicio de cuentas | Campo nuevo `tracks` |
| Serie del catálogo | IndexedDB del dispositivo | Campo nuevo `tmdbId` |
| Momentos de un episodio | Solo en memoria | Nuevo |

El servicio de cuentas no cambia: ni tablas, ni operaciones, ni publicación (research D-08).

---

## 1. Progreso: campo `tracks`

```ts
interface ProgressSeed {
  // … campos actuales sin cambios (key, kind, itemId, seriesId, season, episode, title, ext, positionSec, durationSec)
  tracks?: TracksChoice;   // sin el campo: nunca se ha elegido nada
}
```

**Un registro por película y por serie**, como hoy. Por eso la elección vale para todos los episodios.

| Situación | Qué pasa con el registro |
|---|---|
| Se guarda el minuto | Minuto nuevo, con la elección actual |
| Se pulsa Aceptar y el registro ya existe | Cambia solo `tracks`; el minuto no se toca |
| Se pulsa Aceptar y aún no existe | Se guarda al crearlo (a partir del segundo 10) |
| Se da por visto y hay siguiente | Pasa a ser el siguiente, con minuto 0 y **los mismos `tracks`** |
| Se da por visto y no hay siguiente | Se elimina, con su elección |
| "Dejar de ver" | Se elimina, con su elección, en todos los dispositivos |

**A medias** (la app pregunta si retomar): hay registro de ese mismo título o episodio y `positionSec` es 10 o más.

**En Seguir viendo** (se ofrece "Dejar de ver"): hay registro, aunque el minuto sea 0.

Los registros guardados con versiones anteriores siguen valiendo.

## 2. Elección de audio y subtítulos

```ts
interface TrackChoice {
  lang: string | null;   // código unificado de 2 letras si se conoce ("es"); null si la pista no lo indica
  pos: number;           // desde 0: entre las de su idioma o, sin idioma, en la lista completa
}

interface TracksChoice {
  audio: TrackChoice | null;          // null: sin elección
  text: TrackChoice | 'off' | null;   // 'off': "Desactivados"
}
```

**Al pulsar Aceptar**, cada columna se decide por separado:

| La marca de esa columna | Se guarda |
|---|---|
| El usuario la ha cambiado | Lo marcado |
| No la ha cambiado y ya había algo recordado | Lo recordado, sin cambios |
| No la ha cambiado y no había nada recordado | Lo marcado |
| La columna está vacía | Lo recordado o, si no hay, `null` |

En los canales en directo se aplica igual, pero no se guarda en ningún sitio y se olvida al cambiar de canal.

## 3. Buscar la pista recordada en otro vídeo

| Recordado | Pista que se usa |
|---|---|
| `null` | La que trae el vídeo por defecto |
| `'off'` | Ninguna: subtítulos desactivados |
| Con idioma | La que esté en la posición `pos` entre las de ese idioma; si no hay tantas, la primera de ese idioma; si no hay ninguna, la de por defecto |
| Sin idioma | La que esté en la posición `pos` de la lista, si tampoco indica idioma; si no, la de por defecto |

**Idioma unificado**: minúsculas, sin región, y de 3 letras a 2 con la tabla actual de [i18n/index.ts](../../src/core/i18n/index.ts). `und` y el texto vacío cuentan como sin idioma.

Usar la pista por defecto nunca cambia lo recordado.

## 4. Momentos de un episodio

### Datos recibidos

```ts
interface RawMoments {
  intro: Array<{ startSec: number; endSec: number }>;
  credits: Array<{ startSec: number }>;
  baseSec: number | null;   // duración del vídeo con el que se tomaron
}
```

`null` en lugar de `RawMoments` significa "sin datos": no hay identificador, no hay información o la consulta ha fallado. Para la app es lo mismo.

### Momentos que se usan

```ts
interface Moments {
  intro: { startSec: number; endSec: number } | null;
  nextFromSec: number | null;   // desde cuándo sale "Ver siguiente capítulo"
}
```

Entradas: `RawMoments | null`, la duración del vídeo (o `null`) y si hay episodio siguiente.

1. Si se conocen las dos duraciones y difieren en más de 60 s, se sigue como si no hubiera datos.
2. `intro`: el primer tramo con `0 ≤ inicio < fin`, que empiece en la primera mitad y termine antes del final.
3. Créditos: el primer inicio que caiga en la segunda mitad y antes del final.
4. `nextFromSec`:
   - Sin episodio siguiente: `null`.
   - Con créditos válidos: su inicio.
   - Si no: duración − 60 (nunca menos de 0).
   - Sin duración ni créditos: `null`.

Sin duración conocida, las comparaciones con la mitad y con el final no se hacen. La duración es la del reproductor; si no la da, la del proveedor.

### Botón que toca

| Orden | Condición | Botón |
|---|---|---|
| 1 | `nextFromSec` no es `null` y la posición es igual o mayor | `next` |
| 2 | La posición está dentro de `intro` y no se acaba de saltar | `intro` |
| 3 | En otro caso | ninguno |

"Se acaba de saltar" se olvida cuando la posición sale del tramo. Así el botón vuelve a salir si se retrocede.

Solo se muestra con el vídeo en marcha o en pausa. No sale mientras carga, reconecta, hay una cuenta atrás o está abierta la ventana de Audio y subtítulos.

## 5. Cuándo se da por visto

| Contenido | Se da por visto al guardar si… |
|---|---|
| Episodio con siguiente | posición ≥ `nextFromSec`, **o** más del 95 % |
| Último episodio y películas | más del 95 % (como hoy) |

Se guarda cada 10 s, al salir y al terminar, como hoy, y también en cuanto la posición pasa `nextFromSec`, hacia delante o hacia atrás. Hasta que el vídeo empieza de verdad no se guarda nada.

## 6. Serie del catálogo

```ts
interface CatalogItem {
  // … campos actuales
  tmdbId?: string;   // solo series; de `tmdb_id` en get_series. Ausente si falta, es 0 o no es un número
}
```

El catálogo guardado antes de actualizar no lo tiene. Aparece con la siguiente actualización del contenido (research D-05).

## 7. Estados del reproductor

Los estados no cambian (`loading`, `playing`, `paused`, `reconnecting`, `countdown`, `refused`, `failed`). Se añade el cuadro de salir, que se superpone a tres de ellos, siempre que el vídeo ya haya empezado:

```text
playing ─┐
paused ──┼─ salir ─→ cuadro abierto (vídeo en pausa) ─┬─ Parar ────→ guarda el minuto mostrado y vuelve
reconnecting ─┘                                       ├─ Cancelar ─→ como estaba (en marcha, en pausa o reconectando)
                                                      └─ la reconexión falla ─→ se cierra y sale el error de siempre
```

El cuadro recuerda dos cosas: el minuto mostrado y si el vídeo ya estaba en pausa.
