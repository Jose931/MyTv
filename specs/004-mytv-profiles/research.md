# Investigación: cuenta MAIN y perfiles sincronizados

**Feature**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md) · **Fecha**: 2026-12-15

Decisiones técnicas de la Fase 0. Cada una indica qué se elige, por qué y qué se descartó.

Parte del estado actual del proyecto:

- La app es una sola interfaz (Preact, Chromium 53) para webOS y Windows. No hay ningún servicio propio en internet.
- La sesión de la IPTV se guarda en `localStorage` ([session.ts](../../src/core/session.ts)). Favoritos y Seguir viendo también, separados por cuenta de IPTV ([mylist.ts](../../src/core/mylist.ts), [progress.ts](../../src/core/progress.ts)).
- El catálogo se guarda en IndexedDB ([catalog-store.ts](../../src/core/catalog-store.ts)).

No queda ningún punto marcado como "NEEDS CLARIFICATION". Lo que solo se puede confirmar con cuentas y aparatos reales está en [D-19](#d-19--comprobaciones-previas-en-real).

---

## D-01 · Dónde vive el servicio de cuentas: Cloudflare Workers + D1

- **Decisión**: un programa pequeño (Worker) en **Cloudflare Workers**, con los datos en **D1** (SQLite), todo en el plan gratuito. Se publica en la dirección gratuita `*.workers.dev`.
- **Motivo**: el usuario pidió el 2026-12-15 **gasto mínimo y facilidad de implementación**.
  - Cuesta 0 € y no puede generar cargos: al llegar al límite diario, deja de responder hasta el día siguiente.
  - Es un solo programa con una sola base de datos. Las reglas de la spec (correos autorizados, avisos distintos, bloqueo de 15 minutos, cierre de las demás sesiones) se escriben directamente, sin pelear con un sistema de usuarios ajeno.
- **Límites del plan gratuito** ([Workers](https://developers.cloudflare.com/workers/platform/limits/), [D1: límites](https://developers.cloudflare.com/d1/platform/limits/), [D1: precios](https://developers.cloudflare.com/d1/platform/pricing/)):

  | Límite | Valor | Uso previsto |
  |---|---|---|
  | Peticiones al día | 100 000 | Una hora de vídeo son unas 360 sincronizaciones |
  | Filas escritas al día | 100 000 | Unas 4 por sincronización: alrededor de 1 500 por hora de vídeo |
  | Filas leídas al día | 5 millones | Unas decenas por sincronización |
  | Tamaño de la base de datos | 500 MB | Unos pocos MB |
  | Tiempo de CPU por petición | 10 ms, con cierta tolerancia si se supera pocas veces | Ver D-04 |

- **Alternativas descartadas**:

  | Opción | Coste | Por qué no |
  |---|---|---|
  | Supabase | 0 €, sin tarjeta | [Puede pausar los proyectos gratuitos](https://supabase.com/docs/guides/platform/free-project-pausing) con poca actividad durante 7 días: unas vacaciones bastan. Su correo incluido está [limitado a 2 envíos por hora](https://supabase.com/docs/guides/auth/rate-limits). El bloqueo tras 5 fallos habría que programarlo igualmente |
  | Google Firebase | Normalmente 0 €, con tarjeta | Las reglas propias exigen Cloud Functions, que necesitan el plan de pago por uso. No hay un tope automático de gasto y la preparación es más larga. A favor: [incluye los correos de recuperación](https://firebase.google.com/docs/auth/limits) |
  | Deno Deploy | 0 €, con tarjeta para los límites completos | Las fuentes consultadas no coinciden en sus límites gratuitos, que han cambiado durante 2026 |
  | Servidor alquilado | Cuota mensual | Hay que mantener el sistema, la seguridad y las copias |
  | El ordenador de casa | 0 € | La spec pide que funcione aunque el otro dispositivo esté apagado |

### Riesgo aceptado: los bloqueos durante los partidos

En España, las operadoras bloquean direcciones de Cloudflare durante los partidos de LaLiga, y la sentencia que lo permite [cubre hasta la temporada 2026/27](https://www.xataka.com/legislacion-y-derechos/ha-vuelto-laliga-ella-que-triste-tradicion-espana-bloqueos-ips). Según [Euronews](https://www.euronews.com/2026/09/18/in-spain-football-matches-knock-thousands-of-websites-and-services-offline), se bloquean entre 500 y 1000 direcciones por partido. No se ha encontrado información sobre `workers.dev` en concreto.

- **Si le toca a la nuestra**: los dispositivos que ya estaban dentro siguen funcionando con su última copia y sincronizan después (FR-029). No se puede entrar en un dispositivo nuevo, crear cuentas ni editar perfiles hasta que acabe el bloqueo.
- **Salida si molesta de verdad**: el servicio solo usa SQL de SQLite y las funciones web estándar `Request`/`Response`. Se puede mover a otro alojamiento cambiando la capa de base de datos y la dirección, sin tocar la app.

## D-02 · Correo de recuperación: Brevo

- **Decisión**: el servicio envía el correo con la API HTTP de **Brevo** (plan gratuito, [300 correos al día](https://www.brevo.com/features/email-api/)), usando como remitente un correo del propietario verificado en Brevo.
- **Motivo**: es gratuito y no obliga a comprar un dominio. El envío es una sola petición.
- **Consecuencias que hay que explicar en la guía y en la app**:
  - Con un remitente de Gmail, Outlook o similar, Brevo [sustituye la dirección del remitente por una suya](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders). El nombre "MyTv" se mantiene, pero el correo puede acabar en **spam**. El mensaje de la app dice que se mire también esa carpeta.
  - Brevo puede [bloquear direcciones IP desconocidas](https://developers.brevo.com/docs/ip-security). Las de Cloudflare cambian, así que esa opción tiene que estar desactivada.
- **Alternativas descartadas**: Resend sin dominio (su remitente de pruebas solo escribe al dueño de la cuenta, y en casa puede haber más de una cuenta); enviar desde Gmail por SMTP u OAuth (más código y más pasos de preparación); comprar un dominio (gasto que hoy no hace falta: se puede añadir después si los correos llegan a spam).

## D-03 · Cómo se recupera la contraseña

- **Decisión**: el correo lleva un **enlace** a una página sencilla del propio servicio, donde se escribe la contraseña nueva dos veces. El enlace vale 1 hora y un solo uso. El texto del correo y de la página va en el idioma que tenía la app al pedirlo.
- **Motivo**: se abre en el móvil o en el ordenador, con un teclado de verdad. En la TV no hay que escribir ningún código.
- **Detalles**:
  - Abrir el enlace no lo gasta; solo lo gasta guardar la contraseña. Algunos programas de correo abren los enlaces por su cuenta.
  - Guardar la contraseña cierra **todas** las sesiones (FR-008) y pone a cero el contador de fallos.
  - Si se pide otro correo antes de un minuto, se responde que sí, pero no se envía otro. Evita agotar el cupo con pulsaciones repetidas.
- **Alternativas descartadas**: un código de 6 cifras escrito en la app. Obliga a hacer dos pantallas más y a escribir con el mando.

## D-04 · Contraseña de MAIN

- **Decisión**: se guarda el resultado de `PBKDF2-SHA256(HMAC(PEPPER, contraseña), sal aleatoria, 100 000 vueltas)`. `PEPPER` es un secreto del Worker que no está en la base de datos. El número de vueltas se guarda junto a cada contraseña.
- **Motivo**:
  - Cumple FR-034: nadie puede leer la contraseña.
  - Usa funciones incluidas en Cloudflare ([Web Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/)), sin dependencias.
  - 100 000 vueltas es el máximo que admite Workers publicado, según [varios proyectos que se toparon con el límite](https://github.com/earendil-works/inkling/issues/1); la documentación oficial no lo menciona. En local no se aplica, así que un valor mayor solo fallaría una vez publicado.
  - Es menos que las 600 000 que se suelen recomendar. `PEPPER` lo compensa: una copia robada de la base de datos no sirve para adivinar contraseñas sin ese secreto.
- **Coste**: medido en el ordenador de desarrollo, unos 18 ms con 100 000 vueltas y unos 9 ms con 50 000. Supera los 10 ms nominales, pero Cloudflare tolera excesos poco frecuentes y solo ocurre al entrar o cambiar la contraseña. Se comprueba publicado (D-19); si fallara, se baja a 50 000 sin invalidar las contraseñas existentes.
- **Alternativas descartadas**: bcrypt o Argon2 (dependencia y más CPU); hacer el cálculo en el dispositivo (obliga a repetirlo en la TV, en Windows y en la página de recuperación).

## D-05 · Sesiones de los dispositivos

- **Decisión**: al entrar, el servicio genera un código aleatorio de 32 bytes, sin caducidad. El dispositivo lo guarda y lo envía en la cabecera `Authorization`. El servicio solo guarda su huella SHA-256.
- **Cambio de contraseña desde Ajustes**: se borran todas las sesiones de la cuenta salvo la actual. **Recuperación**: se borran todas.
- **Efecto en los demás**: su siguiente petición recibe `SESSION_REVOKED`. La app lo explica, borra los datos locales y vuelve al acceso de MAIN, también si se estaba viendo algo.
- **Alternativas descartadas**: JWT. No se pueden anular al momento sin guardar también una lista, que es justo lo que se quería evitar.

## D-06 · Bloqueo tras 5 fallos

- **Decisión**: dos columnas en la cuenta, `fails` y `locked_until`. Un acierto pone `fails` a 0. El quinto fallo seguido pone `locked_until` a 15 minutos después. Durante el bloqueo se rechaza cualquier intento, también con la contraseña correcta. Después se empieza de cero.
- **Se aplica** a entrar, a "Cambiar de IPTV" (FR-014) y a la contraseña actual en "Cambiar contraseña". Las sesiones abiertas no se ven afectadas.
- **Aceptado**: quien conozca el correo puede bloquear la entrada 15 minutos. Es consecuencia de FR-006; los dispositivos que ya están dentro siguen igual.

## D-07 · Correos autorizados

- **Decisión**: una variable de texto del Worker, `ALLOWED_EMAILS`, con los correos separados por comas. Se edita en la web de Cloudflare. El proyecto se configura con `keep_vars: true` para que [publicar una versión nueva no la borre](https://developers.cloudflare.com/workers/wrangler/configuration/).
- **Motivo**: es lo más sencillo para alguien sin conocimientos técnicos (FR-039): abrir una página, editar un texto y guardar. Los correos no quedan en el repositorio, que es público.
- **Alternativas descartadas**: una tabla en D1 (hay que escribir SQL); una pantalla en la app (la spec dice que se gestiona fuera).

## D-08 · Datos de la IPTV en el servicio

- **Decisión**: servidor, usuario y contraseña se guardan cifrados con **AES-GCM** y una clave (`DATA_KEY`) que es un secreto del Worker. Siempre viajan por HTTPS.
- Para saber si una IPTV es la misma que otra sin guardar sus datos a la vista, se usa una huella: `HMAC(PEPPER, servidor + "|" + usuario)`.
- **Motivo**: cumple FR-034. Quien administra el servicio puede llegar a los datos, como acepta la spec, y por eso se conservan al recuperar la contraseña.
- **Consecuencia**: si se pierde `DATA_KEY`, hay que volver a enlazar la IPTV; si se pierde `PEPPER`, hay que recuperar todas las contraseñas y, además, la IPTV enlazada deja de reconocerse. Cloudflare no permite volver a leer los secretos, así que la guía pide guardar una copia.
- **Alternativas descartadas**: cifrar con la contraseña de MAIN. Al recuperarla se perderían los datos de la IPTV, contra FR-007.

## D-09 · La app habla con el servicio directamente

- **Decisión**: la interfaz usa `XMLHttpRequest` en las dos plataformas, con `timeout`. El servicio responde con `Access-Control-Allow-Origin: *`.
- **Motivo**:
  - El servicio JS de la TV existe porque los proveedores de IPTV no permiten peticiones desde una página. El servicio propio sí puede permitirlas, así que no hay que tocar `webos/`, `windows/` ni el adaptador de plataforma.
  - `*` es seguro aquí: no se usan cookies, y sin el código de sesión no se obtiene nada.
  - Chromium 53 no tiene `AbortController`; `XMLHttpRequest` trae el tiempo máximo incorporado.
- **Alternativa de reserva**: si la TV no aceptara el certificado (D-19), se amplía el servicio JS de la TV para enviar datos.

## D-10 · Dirección del servicio

- **Decisión**: `MYTV_ACCOUNT_URL` en `.env.local`. [tools/build.mjs](../../tools/build.mjs) la mete en la app como `__ACCOUNT_URL__`. Al compilar para webOS o Windows sin `--watch`, si falta o no empieza por `https://`, la compilación se detiene con un mensaje claro.
- **Motivo**: no es un secreto, pero es propia de cada instalación. Así no se puede publicar por descuido una versión que no conecta, tampoco con la dirección local que se usa para desarrollar.

## D-11 · Listas: un registro por elemento, gana el cambio más reciente

- **Decisión**: cada favorito y cada contenido a medias es un registro con `changedAt`. Quitar algo no borra el registro: lo deja **marcado como quitado** (`data: null`).
- **Regla**: entre dos versiones del mismo elemento gana la de `changedAt` mayor. Se aplica igual en el servicio y en el dispositivo.
- **Motivo**: cumple FR-028. Los cambios de elementos distintos no se pisan, y un favorito quitado no reaparece por culpa de un dispositivo atrasado.
- **Qué es "el mismo elemento" en Seguir viendo**: cada película y cada **serie**. Hoy ya se guarda una sola entrada por serie; usar la serie como clave mantiene esa regla al mezclar dos dispositivos.
- **Comprobado**: la fusión cabe en una sola instrucción SQL (`INSERT … SELECT … FROM json_each(?) … ON CONFLICT DO UPDATE … WHERE excluded.changed_at > entries.changed_at`). Se probó en SQLite con registros nuevos, quitados, atrasados y de un perfil ajeno. Así no importa el límite de 50 consultas por petición de D1.
- **Alternativas descartadas**: enviar la lista entera (pierde cambios de otro dispositivo); bibliotecas de sincronización (dependencia grande para un problema pequeño).

## D-12 · La hora de los cambios

- **Decisión**: cada respuesta del servicio trae su hora. El dispositivo guarda la diferencia con su reloj y la suma al fechar los cambios. El servicio recorta cualquier fecha futura a su propia hora, y el dispositivo que envió el cambio adopta la fecha recortada (data-model §3). Si conservara la suya, ignoraría cambios posteriores de otros dispositivos.
- **Motivo**: con "gana el más reciente", una TV con el reloj adelantado ganaría siempre.

## D-13 · Una única operación de sincronización

- **Decisión**: `POST /v1/sync` envía los cambios pendientes y recibe todo lo que cambió desde la última vez: IPTV, perfiles y listas de **todos** los perfiles. Cada cuenta tiene un contador (`rev`) que sube con cada cambio; el dispositivo recuerda el último que vio.
- **Motivo**: una sola vía para enviar, recibir y detectar que la sesión se cerró. Tener las listas de todos los perfiles permite elegir cualquiera sin conexión (FR-029).
- **Cuándo se sincroniza**:

  | Momento | Espera |
  |---|---|
  | Al abrir la app, en paralelo con la búsqueda de actualizaciones | Hasta 5 s; después, última copia |
  | Al elegir un perfil | Hasta 5 s; después, última copia |
  | Al volver a la app desde otra | En segundo plano |
  | 3 s después de cambiar una lista | En segundo plano |
  | Tras un fallo, mientras haya cambios pendientes | Reintento cada 30 s |
  | Al pasar la app a segundo plano con cambios pendientes | Se intenta enviar; si no, se envía al volver |

- **FR-027 (30 s)**: el reproductor ya guarda cada 10 s. Con los 3 s de espera, otro dispositivo ve el punto con unos 13 s de retraso más la red.
- **Límite conocido**: webOS [suspende la app al salir de ella](https://webostv.developer.lge.com/develop/getting-started/app-lifecycle) y puede no llegar a enviar un cambio hecho en los últimos 3 s. Se envía al volver a abrirla.
- **Alternativas descartadas**: conexión permanente (WebSocket); la spec dice expresamente que no hace falta ver los cambios al instante.

## D-14 · "¿Es el mismo proveedor?": listas guardadas en bibliotecas

- **Decisión**: las listas no cuelgan de los datos de la IPTV, sino de una **biblioteca** con identificador propio. Cada biblioteca corresponde a una IPTV (huella de servidor + usuario).

  | Respuesta | Qué se hace |
  |---|---|
  | **Sí** | La biblioteca actual pasa a ser la de la IPTV nueva. Si esa IPTV ya tenía otra biblioteca, sus elementos se mezclan con D-11 y la otra se elimina |
  | **No** | Se usa la biblioteca de esa IPTV si ya existía; si no, se crea una vacía |
  | No se pregunta: mismo servidor y usuario | Solo se actualiza la contraseña |

- **Motivo**: con "sí" no se mueve ninguna lista. Un dispositivo atrasado que envía cambios a la misma biblioteca los conserva, como pide la spec. Con "no", volver a la IPTV anterior recupera sus listas (FR-031).
- **Quién decide si hay que preguntar**: el servicio. Si cambia el servidor o el usuario y la petición no trae respuesta, contesta `ASK_PROVIDER` sin guardar nada. Así también funciona si otro dispositivo cambió la IPTV a la vez.
- **Atrás en la pregunta**: cancela; no se guarda nada.

## D-15 · La IPTV nueva se aplica al abrir la app

- **Decisión**: si la sincronización trae otra IPTV, el dispositivo la guarda pero sigue con la actual hasta la próxima apertura (FR-014). Excepción: si el proveedor rechaza la actual, se usa la nueva al momento (FR-015).
- **Cambio en [session.ts](../../src/core/session.ts)**: hoy `checkAccount` responde "caducada" sin preguntar si la fecha guardada ya pasó. FR-015 pide que una IPTV renovada vuelva a funcionar sola, así que **siempre se consulta al proveedor**.

## D-16 · Lo que ya no existe en el catálogo se oculta, no se borra

- **Decisión**: se eliminan `prune` y `pruneProgress`. Las pantallas no muestran los elementos que no están en el catálogo.
- **Motivo**: con listas sincronizadas, un catálogo incompleto en un dispositivo borraría favoritos en todos. Además, al cambiar de proveedor se perderían elementos que pueden volver. Lo que se ve es lo mismo que hoy.
- **Además**: la imagen de Seguir viendo deja de guardarse y se toma del catálogo. Así no apunta al servidor anterior ni se envían direcciones del proveedor al servicio.

## D-17 · Avatar

- **Decisión**: en Windows se usa el selector de archivos normal de la página (`<input type="file">`). La app comprueba tipo y tamaño (5 MB), recorta al centro a 256×256 con un `canvas` y lo guarda como JPEG dentro del propio perfil, con un máximo de 100 KB.
- **Motivo**: sin cambios en Electron, sin almacén de archivos y sin dependencias. El original nunca sale del ordenador. Con 5 perfiles son, como mucho, 500 KB.
- **Archivo dañado o con la extensión cambiada**: no se puede dibujar, así que se muestra el mismo aviso de formatos y tamaño.

## D-18 · Interpretaciones de la spec

Puntos en los que la spec dejaba margen y se ha elegido lo más sencillo:

1. **Segundo plano (FR-016)**. En la TV, la app no está visible. En Windows, la ventana está minimizada o se está usando otra. "Estar reproduciendo" se mira al volver: en Windows la reproducción sigue en segundo plano y entonces no se interrumpe; en la TV el sistema la detiene, así que cuenta como no reproducir.
2. **El catálogo se carga después de elegir perfil**, si no está ya en el dispositivo. Así la elección de perfil aparece antes (SC-002 y SC-003).
3. **Idioma antes de entrar (FR-038)**. Se puede cambiar en `MainLogin`, con los mismos botones que en Ajustes. Las demás pantallas de acceso usan el idioma elegido, sin selector propio. Decidido con el usuario el 2026-12-15.
4. **Contraseña de MAIN al cambiar de IPTV (FR-014)**. La pide la app. El servicio no puede exigirla siempre, porque con la IPTV caducada no se pide.
5. **Primera apertura tras actualizar (FR-032)**. Se borran la sesión y las cuentas antiguas, las listas antiguas (su clave contiene el servidor y el usuario) y el catálogo guardado (por lo mismo). El idioma y el registro de errores se conservan.
6. **Avisos de los formularios de MAIN**. Contraseña incorrecta, correo sin cuenta, nombre repetido, etc. se muestran junto al campo y no van al registro de errores, como ya ocurre con el acceso de la IPTV. Los fallos de conexión sí se registran, sin contraseñas.

### Huecos detectados y resueltos con el usuario (2026-12-15)

- **Cerrar sesión sin una IPTV válida**. Sin ella no se llega a Ajustes. `IptvLogin` ofrece "Cerrar sesión", salvo si se abre desde Ajustes (FR-009).
- **El servidor de la IPTV no responde y no hay catálogo en el dispositivo**. Tampoco se llega a Ajustes para cambiar de IPTV. Al aceptar el error se abre `IptvLogin` encima de `Profiles`, sin pedir la contraseña de MAIN (FR-015). Si lo que falta es internet en el dispositivo, se vuelve a `Profiles`: escribir otra IPTV no serviría de nada.

## D-19 · Comprobaciones previas, en real

Se hacen **antes** de construir las pantallas, porque pueden cambiar decisiones:

| # | Qué se comprueba | Si falla |
|---|---|---|
| P-1 | Una app instalada en la TV puede pedir datos a la dirección `workers.dev` (certificado, CORS y origen `file://`) | Usar el servicio JS de la TV (D-09) |
| P-2 | 10 entradas seguidas en el servicio publicado sin error 1102 | Bajar a 50 000 vueltas (D-04) |
| P-3 | Brevo entrega el correo a una cuenta real con un remitente sin dominio propio | Dominio propio u otro proveedor (D-02), consultándolo antes con el usuario |
| P-4 | La TV avisa al salir y al volver (`visibilitychange`) y conserva la app abierta más de 30 minutos | Si la cierra el sistema, al volver se abre de nuevo y muestra la elección de perfil, que es el resultado esperado |

### Resultados (2026-12-15)

| # | Resultado |
|---|---|
| P-1 | **Superada**. Una app instalada en una LG 50UQ75006LF (webOS 7.6, Chromium 87) recibe la respuesta de `workers.dev`. La app habla con el servicio directamente, sin la alternativa de D-09 |
| P-2 | **Superada**. 20 llamadas seguidas con 100 000 vueltas en el servicio publicado, todas correctas y sin error 1102. Se mantienen las 100 000 vueltas (D-04) |
| P-3 | **Superada**. Brevo entregó el correo a una cuenta real, con un remitente verificado sin dominio propio. Llegó a la bandeja de entrada |
| P-4 | **Superada**. La TV avisa al salir (`OCULTA`) y al volver (`VISIBLE`), y conserva la app abierta tras más de 30 minutos fuera |

## D-20 · Pruebas

- **Decisión**: Vitest, como hasta ahora.
  - La lógica de la app se prueba en `tests/unit/`.
  - El servicio se prueba en `tests/service/`, llamando a su función `fetch` con una base D1 local que proporciona [`getPlatformProxy`](https://developers.cloudflare.com/workers/wrangler/api/) de Wrangler, con `remoteBindings: false` para no tocar la base real.
- **Para probar a mano**: `npm run service:dev` levanta el servicio en el ordenador, en el puerto 8790 (el 8787, que Wrangler usa por defecto, ya es del proveedor simulado). El correo no se envía: el enlace aparece en la consola.
- **Dependencia nueva**: `wrangler`, solo de desarrollo. Publica el servicio y lo emula para las pruebas. No va dentro de la app.
