# Contrato: momentos de introducción y créditos (TheIntroDB)

**Feature**: [spec.md](../spec.md) · **Decisiones**: [research.md](../research.md) D-04 a D-06 · **Datos**: [data-model.md](../data-model.md) §4

Servicio externo que la app **consume**. Descripción oficial: <https://theintrodb.org/openapi.yaml> (versión 4.0.0, leída el 2026-12-16).

## 1. Petición

```text
GET https://api.theintrodb.org/v4/media?tmdb_id=<id>&season=<n>&episode=<n>&details=true
```

| Parámetro | Valor |
|---|---|
| `tmdb_id` | `tmdbId` de la serie en el catálogo |
| `season`, `episode` | Temporada y número del episodio, tal como los da el proveedor |
| `details` | `true`: añade la duración del vídeo de referencia |

- Sin clave ni cabeceras propias. Se hace con `platform.getText`.
- **Nunca** se envía nada más (FR-024): ni nombres, ni la duración, ni datos de MAIN, del perfil o de la IPTV.
- La dirección base es la constante `__INTRO_URL__`. Solo cambia para probar en local, con `MYTV_INTRO_URL` al compilar.

## 2. Respuesta con datos (200)

```json
{
  "tvdb_id": 81189,
  "type": "tv",
  "season": 1,
  "episode": 2,
  "group_duration_ms": 2901000,
  "intro":   [{ "start_ms": 314499, "end_ms": 331126, "confidence": 0.85, "submission_count": 31 }],
  "credits": [{ "start_ms": 2848809, "end_ms": null, "confidence": 0.70, "submission_count": 20 }]
}
```

| Campo | Cómo se lee |
|---|---|
| `intro`, `credits` | Listas. Si falta una, no hay datos de ese tipo |
| `intro[].start_ms` | `null` significa desde el principio (0) |
| `intro[].end_ms` | Si falta o es 0, ese tramo no vale |
| `credits[].start_ms` | Si falta o es 0, ese tramo no vale |
| `credits[].end_ms` | No se usa |
| `group_duration_ms` | Duración de referencia. Si falta o es 0, `null` |
| Los demás | Se ignoran, incluidos `recap` y `preview` (fuera de alcance) |

Los valores están en milisegundos y la app los pasa a segundos. Cualquier valor que no sea un número se trata como si faltara.

## 3. Cuando no hay datos

| Respuesta | Qué hace la app |
|---|---|
| 404 (`no_submissions`, `episode_not_found`, `media_not_found`) | Sin datos. Se recuerda hasta cerrar la app |
| 429 (límite superado), 5xx, sin conexión, tiempo agotado o texto que no es JSON | Sin datos. No se recuerda: se vuelve a pedir al reproducir otra vez |

En ningún caso hay aviso, reintento ni entrada en el registro de errores (FR-022, FR-023).

## 4. Cuándo se pide

1. Al empezar a cargar un episodio cuya serie tiene `tmdbId`, a la vez que el vídeo y sin esperarlo.
2. También si es el último de la serie: puede tener introducción.
3. Nunca en películas ni en canales.
4. Si la respuesta llega cuando ya se está viendo otro episodio, se ignora.

## 5. Interfaz interna (`src/core/moments.ts`)

```ts
/** Datos del episodio, o null si no hay. No falla nunca. */
getRawMoments(platform: Platform, tmdbId: string, season: number, episode: number): Promise<RawMoments | null>;

/** Aplica las reglas de data-model §4. */
resolveMoments(raw: RawMoments | null, durationSec: number | null, hasNext: boolean): Moments;

/** Botón que toca en esa posición. */
buttonAt(moments: Moments, positionSec: number, introSkipped: boolean): 'next' | 'intro' | null;
```

## 6. Casos de prueba

| # | Datos | Resultado esperado |
|---|---|---|
| M-01 | Respuesta de la sección 2, vídeo de 2 880 s, con siguiente | `intro` 314–331; `nextFromSec` 2 849 |
| M-02 | Igual, sin episodio siguiente | `intro` 314–331; `nextFromSec` `null` |
| M-03 | Referencia de 2 545 s, vídeo de 4 200 s | Sin `intro`; `nextFromSec` 4 140 |
| M-04 | Créditos en 0–50 s y en 2 769 s, vídeo de 2 900 s | `nextFromSec` 2 769 |
| M-05 | `intro` con `start_ms: null` y `end_ms: 14600` | `intro` 0–14,6 |
| M-06 | `intro` con `end_ms: 0`, o que termina después del final | Sin `intro` |
| M-07 | 404, vídeo de 2 700 s, con siguiente | Sin `intro`; `nextFromSec` 2 640 |
| M-08 | Sin datos y sin duración | Sin `intro`; `nextFromSec` `null` |
| M-09 | Créditos en 2 849 s y duración desconocida, con siguiente | `nextFromSec` 2 849 |
| M-10 | Posición en la introducción, recién saltada | Ningún botón hasta salir del tramo; después, si se vuelve a entrar, `intro` |
| M-11 | Dos peticiones del mismo episodio | Una sola consulta |
| M-12 | Error de red y nueva reproducción | Se consulta otra vez |
| M-13 | La dirección de la petición | Contiene solo los cuatro parámetros de la sección 1 |
