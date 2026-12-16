---

description: "Lista de tareas de la feature 004: cuenta MAIN y perfiles sincronizados entre dispositivos"
---

# Tareas: MyTv – Cuenta MAIN y perfiles sincronizados entre dispositivos

**Entrada**: documentos de diseño de `/specs/004-mytv-profiles/`

**Requisitos previos**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Pruebas**: se incluyen las que pide el plan. Vitest para la lógica de la app (`tests/unit/`) y para el servicio completo con una base local (`tests/service/`, casos S-01 a S-17 de [contracts/servicio-cuentas.md](./contracts/servicio-cuentas.md) §6). Las pantallas se validan usando la app con [quickstart.md](./quickstart.md) (Principio IV).

**Organización**: por historia de usuario, en el orden de prioridad de la spec.

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: se puede hacer en paralelo (ficheros distintos, sin depender de tareas pendientes de su mismo bloque).
- **[US1…US5]**: historia de usuario a la que pertenece la tarea.
- **👤**: necesita al propietario (cuentas de Cloudflare o Brevo, la TV o un correo real). No se puede dar por hecha sin esa persona.

## Convención de rutas

Servicio en `service/`. App: lógica en `src/core/`, interfaz en `src/app/`, estilos en `src/styles/app.css`. Pruebas en `tests/unit/` y `tests/service/`. Herramientas en `tools/`. No se toca nada de `webos/` ni de `windows/` (D-09).

## Reglas que valen para todas las tareas

- **Chromium 53**: sin `AbortController`, CSS Grid, `gap` ni `sticky`.
- **Textos**: siempre con `t(...)`. Ninguno escrito en el código de las pantallas.
- **Secretos**: ninguna contraseña, código de sesión ni dato de la IPTV en mensajes, registros (`console`) ni repositorio (FR-036, Principio V).
- **Hora en el servicio**: usar solo `Date.now()`, para poder simularla en las pruebas.

---

## Fase 1: Preparación y comprobaciones previas

**Objetivo**: herramientas listas y riesgos técnicos comprobados en real antes de construir nada (research D-19).

- [X] T001 Ejecutar `npm test` y `npm run typecheck` con `package.json` sin cambios y anotar si algo falla ya (línea base). Comprobar con `node -v` que la versión de Node sirve para la versión actual de `wrangler`.
- [X] T002 Añadir `wrangler` a `devDependencies` en `package.json` (única dependencia nueva, D-20) y los scripts `service:dev` (aplica `service/schema.sql` a la base local y arranca `wrangler dev` en el puerto **8790**), `service:setup` (`node tools/service-setup.mjs`) y `service:deploy` (aplica `service/schema.sql` en remoto y publica), todos con `--config service/wrangler.jsonc`.
- [X] T003 [P] Añadir `.dev.vars` y `.wrangler/` a `.gitignore`, y `MYTV_ACCOUNT_URL=` con un comentario en español a `.env.example`. No abrir ni modificar `.env.local`.
- [X] T004 [P] Incluir `service` en `include` de `tsconfig.json` y `tests/service/**/*.test.ts` en `vitest.config.ts`, donde también se define `__ACCOUNT_URL__` con `http://localhost:8790`.
- [X] T005 [P] En `tools/build.mjs`, leer `MYTV_ACCOUNT_URL` de `.env.local` (lectura línea a línea, sin dependencias), quitar la barra final e inyectarla como `__ACCOUNT_URL__`. Si falta o no empieza por `https://` al compilar con `--platform webos|windows` sin `--watch`, detener la compilación con un mensaje claro en español (D-10). Declarar la constante en `src/globals.d.ts`, junto a `declare module '*.sql?raw'` (lo usan las pruebas del servicio).
- [X] T006 Crear una prueba temporal en `tools/spike/cuentas/`, al estilo de `tools/spike/webos/`: un Worker con tres rutas protegidas por una clave aleatoria que se pone como secreto (`/ping` con CORS; `/hash`, que calcula PBKDF2-SHA256 con 100 000 vueltas como en D-04; `/mail`, que envía un correo con la API de Brevo) y una página para la TV que llama a `/ping` con `XMLHttpRequest` enviando `Authorization` (fuerza la consulta `OPTIONS`) y muestra en pantalla la hora de cada `visibilitychange`, `blur` y `focus`.
- [X] T007 👤 Publicar `tools/spike/cuentas/` y comprobar **P-1** (la TV recibe la respuesta de `workers.dev`) y **P-4** (la TV avisa al salir y al volver, y qué pasa tras más de 30 minutos fuera).
- [X] T008 👤 Con `tools/spike/cuentas/` publicado, comprobar **P-2**: 10 llamadas seguidas a `/hash` sin error 1102. Si falla, repetir con 50 000 vueltas.
- [X] T009 👤 Con `tools/spike/cuentas/` publicado, comprobar **P-3**: `/mail` entrega a una cuenta real con un remitente verificado sin dominio propio. Anotar si llega a spam.
- [X] T010 👤 Anotar los resultados de P-1 a P-4 en [research.md](./research.md) D-19, borrar el Worker temporal de Cloudflare y eliminar `tools/spike/cuentas/`.

**🚦 PUERTA**: si alguna comprobación falla, se aplica la alternativa de research D-19 y se actualizan [research.md](./research.md) y [plan.md](./plan.md) antes de seguir. Si falla P-3, se consulta al usuario.

**Estado (2026-12-15)**: P-1 a P-4 superadas. La prueba temporal está borrada de Cloudflare, de la TV y del proyecto.

---

## Fase 2: Base (bloquea todas las historias)

**Objetivo**: esqueleto del servicio con sesiones y cifrado, y piezas comunes de la app.

**⚠️ CRÍTICO**: ninguna historia puede empezar hasta terminar esta fase.

### Servicio

- [X] T011 [P] Crear `src/core/account-types.ts`, compartido por la app y el servicio y sin importar nada: los 13 códigos de error de [contracts/servicio-cuentas.md](./contracts/servicio-cuentas.md) §1 como tipo `AccountErrorCode`; `Profile { id; name; avatar: string | null }`; `AccountIptv { server; username; password; library }`; y los tipos de la petición y la respuesta de `/v1/sync` (§5), con `SyncChange` y `SyncEntry` = `{ profile; list: 'fav' | 'progress'; key; data: object | null; changedAt }`.
- [X] T012 [P] Crear `service/schema.sql` con las 5 tablas de [data-model.md](./data-model.md) §1 usando `CREATE TABLE IF NOT EXISTS` (se aplica en cada publicación): `accounts` (`email` único), `sessions` (clave `token_hash`), `libraries` (único `account_id` + `iptv_key`), `profiles` (único `account_id` + `name_key`) y `entries` (clave `profile_id` + `library_id` + `list` + `item_key`; índice por `library_id` + `rev`).
- [X] T013 [P] Crear `service/wrangler.jsonc` (entrada `src/index.ts`, fecha de compatibilidad, `workers_dev: true`, `keep_vars: true`, base D1 con enlace `DB`), **sin** correos ni secretos, y `service/.dev.vars.example` con valores inventados solo para local de `PEPPER`, `DATA_KEY` y `ALLOWED_EMAILS`, indicando en español que se copie como `service/.dev.vars`.
- [X] T014 [P] Crear `service/src/crypto.ts` con Web Crypto: `hashPassword` y `verifyPassword` (`PBKDF2-SHA256(HMAC(PEPPER, contraseña), sal aleatoria, vueltas)`, 100 000 vueltas o las decididas en T008, guardando el número junto a cada contraseña; comparación en tiempo constante); `randomToken()` de 32 bytes; `sha256()`; `encryptJson` y `decryptJson` con AES-GCM, `DATA_KEY` y vector aleatorio en cada cifrado; `iptvKey(server, username)` = `HMAC(PEPPER, server + "|" + username)`.
- [X] T015 Crear `service/src/auth.ts` solo con las sesiones (D-05): `createSession(env, accountId)`, que guarda la huella SHA-256 y devuelve el código, y `requireSession(request, env)`, que lee `Authorization: Bearer` y devuelve la cuenta o lanza `401 SESSION_REVOKED`. La cuenta sale **siempre** de aquí (FR-035).
- [X] T016 Crear `service/src/index.ts`: tipo `Env` con una interfaz mínima propia de D1 (sin añadir dependencias de tipos), reparto por método y ruta, `OPTIONS` (permite `Authorization` y `Content-Type`, 24 horas), `Access-Control-Allow-Origin: *` en **todas** las respuestas, también las de error, límite de **1 MB** por petición, y errores como `{ "error": "<CÓDIGO>" }` más sus campos. Un fallo inesperado responde 500 sin detalles y no escribe en el registro ni cuerpos ni cabeceras.
- [X] T017 Crear `tests/service/helpers.ts`: `getPlatformProxy` de Wrangler con `remoteBindings: false` y sin persistencia, aplica `service/schema.sql` (importado con `?raw`), añade secretos de prueba y ofrece `call(method, path, body?, token?)` sobre la función `fetch` del servicio. Para avanzar el tiempo, simular solo `Date.now` (los temporizadores falsos bloquean el proxy). Crear `tests/service/base.test.ts`: CORS en respuestas correctas y de error, `OPTIONS`, `401` sin sesión, ruta inexistente, cuerpo de más de 1 MB, y `crypto.ts` (contraseña correcta e incorrecta, cifrar y descifrar, dos cifrados del mismo dato distintos).

### App

- [X] T018 [P] Añadir a `src/core/i18n/es.json` y `src/core/i18n/en.json` todos los textos de [contracts/pantallas.md](./contracts/pantallas.md) §9 (los de `settings.logoutConfirm` sustituyen a los actuales). No añadir los del correo ni los de la página de recuperación, que van en el servicio. `tests/unit/i18n.test.ts` debe seguir en verde.
- [X] T019 [P] Añadir `account_service` a `ErrorType` en `src/core/errorlog.ts` y comprobar que `src/app/screens/ErrorLog.tsx` muestra su texto `errtype.account_service`.
- [X] T020 [P] Ampliar `tests/unit/storage.test.ts` y después `src/core/storage.ts` con `keysWithPrefix(prefix)` y `removeByPrefix(prefix)`, que solo tocan claves `mytv.v1.*`. `accountKey` se mantiene hasta T063.
- [X] T021 [P] Añadir `clear(): Promise<void>` a `CatalogStore` en `src/core/catalog-store.ts` y `clearCatalog()` en `src/core/catalog.ts` (vacía IndexedDB y la copia en memoria; si IndexedDB falla, no rompe la app). Adaptar el almacén falso de `tests/unit/catalog.test.ts`.
- [X] T022 [P] Crear `src/core/account-api.ts` sobre `XMLHttpRequest` con `timeout` (D-09) y `__ACCOUNT_URL__`: función común que añade `Authorization` y convierte los errores en `AccountError { code, field?, retryAfterSec? }`. Todo lo que no sea un código conocido (sin respuesta, tiempo agotado, 5xx, respuesta no JSON) es `OFFLINE`. Sin mensajes que incluyan contraseñas.
- [X] T023 Adaptar primero `tests/unit/session.test.ts` y después `src/core/session.ts`, que pasa a ser solo la IPTV (D-15): clave `iptv` en lugar de `session`; fuera `accounts`, `AccountRecord`, `saveAccount` y `listAccounts`; `logout` e `invalidateSession` se sustituyen por `clearSession()`; `checkAccount` consulta **siempre** al proveedor, aunque la fecha guardada ya haya pasado; y nueva función `updatePassword(password)` para el mismo servidor y usuario. Separar en `login` la comprobación con el proveedor (`verifyIptv`) del guardado (`saveSession`), porque FR-013 exige guardar en la cuenta entre las dos. Ajustar los usos en `src/main.tsx`, `src/app/nav/account.ts` y `src/app/screens/Settings.tsx` para que compile.
- [X] T024 Crear `tests/unit/account-store.test.ts` y `src/core/account-store.ts` (depende de T020, T021 y T023): `MainAccount` con los campos exactos de [data-model.md](./data-model.md) §2 en la clave `main`; `getMain`, `saveMain`, `serverNow()` (= `Date.now() + clockOffset`, D-12); perfil en uso **solo en memoria** (`getCurrentProfile`, `setCurrentProfile`); `signOutLocal()`, que borra `main`, `iptv`, `lists.*`, el catálogo y el perfil en uso, y conserva `prefs` y `errorlog` (FR-010); y `cleanOldVersions()`, que en cada arranque borra `session` y `accounts` si existen y, en ese caso, vacía también el catálogo (FR-032). `acc.*` se añade en T063, cuando dejen de usarse.
- [X] T025 [P] Crear `tools/service-setup.mjs`, preparación guiada en español y sin dependencias: comprueba la sesión de Wrangler (`wrangler login`), crea la base D1 y escribe su identificador en `service/wrangler.jsonc` (no es un secreto), aplica `service/schema.sql`, genera `PEPPER` y `DATA_KEY` **solo si no existen ya en el servicio**, pide la clave y el remitente de Brevo y los correos autorizados, publica, escribe `MYTV_ACCOUNT_URL` en `.env.local` sin tocar las demás líneas, y recuerda guardar una copia de los dos secretos (D-08). Se puede repetir sin estropear nada.

**Punto de control**: `npm test`, `npm run typecheck` y `npm run build` en verde. La app sigue funcionando como antes, con el acceso a la IPTV de siempre.

---

## Fase 3: Historia 1 – Crear mi cuenta MAIN y enlazar la IPTV una sola vez (P1)

**Objetivo**: entrar con correo y contraseña en cualquier dispositivo y tener la IPTV ya conectada.

**Prueba independiente**: crear una cuenta en el ordenador, enlazar la IPTV, entrar con esa cuenta en la TV y comprobar que el contenido aparece sin escribir allí los datos de la IPTV.

**Estado intermedio**: hasta la historia 2 no hay perfiles, y tras entrar se va directo al contenido. Los Favoritos y Seguir viendo siguen siendo los del dispositivo hasta la historia 3.

### Pruebas (escribirlas primero y comprobar que FALLAN)

- [X] T026 [P] [US1] Crear `tests/service/auth.test.ts` con **S-01** a **S-05**, más: contraseña de 7 caracteres → `INVALID` con `field`; entrar con un correo sin cuenta → `NO_ACCOUNT`; correo repetido que además se ha retirado de los autorizados → `EMAIL_TAKEN` (primero se mira si existe); un bloqueo no afecta a las sesiones abiertas (FR-006); tras `logout`, ese código recibe `SESSION_REVOKED` y el de otro dispositivo sigue valiendo.
- [X] T027 [P] [US1] Crear `tests/service/iptv.test.ts` con **S-16**, más: primer enlace crea la biblioteca; mismo servidor y usuario con otra contraseña conserva la biblioteca; otro servidor o usuario sin `sameProvider` → `409 ASK_PROVIDER` y no cambia nada.
- [X] T028 [P] [US1] Crear `tests/service/sync.test.ts` con la parte de cuenta: `since: 0` trae `email`, `iptv` y `profiles`; con el último `rev` no los trae; `iptv: null` sin enlace; `library` pedida inexistente o `null` → la actual y como si `since` fuera 0; la respuesta incluye `now` y `rev`.
- [X] T029 [P] [US1] Crear `tests/unit/start.test.ts`: `nextStep` para cada rama de [data-model.md](./data-model.md) §4 (sin `main`; sin IPTV; IPTV enlazada sin sesión local; con sesión pero sin catálogo; todo listo) y `iptvChange` para los casos de T038.

### Servicio

- [X] T030 [US1] Añadir a `service/src/auth.ts` y enlazar en `service/src/index.ts` `POST /v1/signup`, `/v1/login` y `/v1/logout` ([contrato](./contracts/servicio-cuentas.md) §2): correo sin espacios alrededor y en minúsculas; contraseña de 8 caracteres o más; primero `EMAIL_TAKEN`, después `EMAIL_NOT_ALLOWED` contra `ALLOWED_EMAILS`. Función común `checkPassword(env, account, password)` con el bloqueo de D-06: el **quinto** fallo seguido responde ya `LOCKED` con `retryAfterSec`, 15 minutos, también con la contraseña correcta; un acierto pone `fails` a 0; al terminar el bloqueo se empieza de 0.
- [X] T031 [P] [US1] Crear `service/src/iptv.ts` con `PUT /v1/iptv` para tres casos de [contrato](./contracts/servicio-cuentas.md) §3: sin IPTV, mismo servidor y usuario, y otro sin `sameProvider` (`ASK_PROVIDER`). Datos cifrados en `iptv_enc`; `iptv_key` como huella. Todo en un solo `batch`, con `rev` e `iptv_rev`. La resolución con `sameProvider` se añade en T075.
- [X] T032 [P] [US1] Crear `service/src/sync.ts` con `POST /v1/sync` según [contrato](./contracts/servicio-cuentas.md) §5, de momento sin `changes` y con `entries: []`. Leer `rev` y los datos en el **mismo** `batch`, para no saltarse cambios simultáneos.
- [X] T033 [US1] Enlazar las rutas de T031 y T032 en `service/src/index.ts` y dejar en verde T026, T027 y T028.

### App

- [X] T034 [US1] Añadir a `src/core/account-api.ts` las llamadas `signup`, `login`, `logout`, `putIptv` y `sync`.
- [X] T035 [US1] Crear `src/core/sync.ts` (recibir): `syncNow()`, con una sola petición a la vez (si se pide otra mientras tanto, se repite al terminar), y `syncWithin(ms)`, que devuelve `ok`, `offline` o `revoked`. Guarda `clockOffset`, `rev`, `email`, `library`, `iptv` y `profiles` en `main`. Descarta la respuesta si mientras tanto se cerró sesión (el código de sesión ya no es el mismo). `SESSION_REVOKED` en **cualquier** llamada avisa por un único `onRevoked`. Sin reintentos todavía.
- [X] T036 [US1] Renombrar en `src/app/nav/router.ts` la pantalla `Login` a `IptvLogin` y añadir `MainLogin`, `MainSignup`, `MainForgot`, `Profiles`, `ProfileEdit`, `PasswordConfirm` y `PasswordChange`. En `src/app/App.tsx`, mostrar el botón ← de Windows solo en las pantallas de acceso que tengan una anterior (`router.depth() > 1`).
- [X] T037 [US1] Actualizar `src/app/nav/account.ts`: `handleRevoked()` (aviso `main.revoked`, `signOutLocal()`, `MainLogin`, también durante una reproducción y una sola vez aunque fallen varias llamadas); la IPTV caducada o rechazada va a `IptvLogin` con el servidor y el usuario escritos, sin cerrar MAIN; y `signOut()`, la única función para cerrar sesión a mano (la usan T040 y T043): pide confirmación, llama a `logout` del servicio sin esperar si no hay conexión, ejecuta `signOutLocal()`, borra lo escrito en los formularios y va a `MainLogin`. La búsqueda de datos más nuevos se añade en T078.
- [X] T038 [US1] Crear `src/app/nav/start.ts` con `nextStep(...)` como función pura (data-model §4) y `goNext()`, que la aplica. `iptvChange(main, session)` decide qué hacer con una IPTV nueva recibida (D-15): mismo servidor y usuario → `updatePassword` sin volver a cargar el catálogo; otros datos, o sin sesión local → se borra la sesión local, se vacía el catálogo y `Loading` entra con los datos de la cuenta. Solo se aplica al abrir la app o al entrar, nunca a media sesión. Si la biblioteca también cambia y no hay conexión con el servicio, se sigue con la anterior hasta la siguiente apertura con conexión, porque sus listas no están en el dispositivo. Dejar en verde T029.
- [X] T039 [P] [US1] Crear `src/app/screens/MainLogin.tsx` y `src/app/screens/MainSignup.tsx` según [contracts/pantallas.md](./contracts/pantallas.md) §1 y §2, con `TextInput` y `Buttons` como en `src/app/screens/Login.tsx`. Correo compartido en memoria entre las pantallas de acceso y conservado con los errores; las contraseñas no se comparten. Avisos junto a su campo y con el foco en él, sin registrar; `LOCKED` con los minutos redondeados hacia arriba. `OFFLINE` → `showError({ type: 'account_service', onRetry })`. Al entrar: guardar `main`, `syncNow()` y `goNext()`. `MainLogin` lleva al final los botones Español e English, como en Ajustes y con los mismos textos; cambiar de idioma no borra lo escrito (FR-038). "He olvidado mi contraseña" se activa en T083.
- [X] T040 [US1] Convertir `src/app/screens/Login.tsx` en `src/app/screens/IptvLogin.tsx` ([pantallas](./contracts/pantallas.md) §3): título `iptv.title`; parámetros opcionales de servidor y usuario; al pulsar Entrar, `verifyIptv` → `putIptv` → `saveSession` → vaciar el catálogo anterior → `syncNow()` → `goNext()`. Si `putIptv` falla por conexión, no se guarda nada y hay Reintentar. Botón "Cerrar sesión" (`signOut()` de T037), salvo si se abre desde Ajustes (FR-009). La respuesta `ASK_PROVIDER` se trata en T099.
- [X] T041 [US1] Adaptar `src/app/screens/Loading.tsx`: si hay IPTV en la cuenta pero no sesión local, entra primero con los datos de la cuenta (`verifyIptv` + `saveSession`) y después descarga. Los errores de la cuenta de IPTV van a `src/app/nav/account.ts`; "Aceptar" en un error de conexión vuelve a Ajustes si venía de allí y, si no, a `IptvLogin` con los datos escritos.
- [X] T042 [US1] Registrar `MainLogin`, `MainSignup` e `IptvLogin` en `src/app/App.tsx` y rehacer el arranque en `src/main.tsx`: `cleanOldVersions()`; sin `main` → `MainLogin`; con `main` → `syncWithin(5000)` **en paralelo** con `checkForUpdate` y la carga del catálogo, y después `goNext()`. Servicio sin conexión → aviso `sync.offline` una vez por apertura. Mantener el flujo de `Updating`, la comprobación de la IPTV y la actualización silenciosa del catálogo.
- [X] T043 [US1] En `src/app/screens/Settings.tsx`, "Cerrar sesión" cierra MAIN con `signOut()` (T037). Los bloques nuevos de Ajustes llegan en T054 y T082.
- [X] T044 [US1] Ajustar en `src/styles/app.css` las pantallas de acceso nuevas (la de MAIN tiene más botones que la actual, incluidos los de idioma) para que quepan a 1920×1080 con los avisos visibles.
- [X] T045 👤 [US1] Publicar con `npm run service:setup` y validar [quickstart.md](./quickstart.md) §4 en Windows y en la TV. En 4.8 y 4.10 aún no aparecen perfiles: se entra directo al contenido.

**Punto de control**: la historia 1 funciona y se puede probar sola.

**Validación (2026-12-15)**: 4.1 a 4.12 superadas en Windows y en una LG con webOS 7.6. En la primera entrada en la TV salió dos veces `server_unreachable` (IPTV). No se ha podido reproducir (7 cargas completas correctas, 3 de ellas tras reinstalar) y la causa no se conoce. Si vuelve a salir, hay que mirar la respuesta del servicio JS de la TV en ese momento.

---

## Fase 4: Historia 2 – Crear, elegir, editar y eliminar perfiles (P1)

**Objetivo**: "¿Quién está viendo?" al abrir, y perfiles iguales en todos los dispositivos.

**Prueba independiente**: crear dos perfiles en el ordenador y verlos en la TV; desde la TV cambiar el nombre de uno y eliminar el otro, y comprobarlo en el ordenador.

### Pruebas (escribirlas primero y comprobar que FALLAN)

- [X] T046 [P] [US2] Crear `tests/service/profiles.test.ts` con **S-08**, **S-09**, **S-10** y la parte de perfiles de **S-11**, más: nombre vacío o de 21 caracteres → `INVALID`; cambiar "Ana" por "ANA" en el mismo perfil se permite; eliminar un perfil borra sus `entries` de todas las bibliotecas; cada cambio sube `rev` y `profiles_rev`.
- [X] T047 [P] [US2] Crear `tests/unit/background.test.ts` con las filas de [contracts/pantallas.md](./contracts/pantallas.md) §8: 29 min 59 s, 30 min justos, 30 min reproduciendo, sin perfil elegido, y `blur` seguido de `visibilitychange` (cuenta la primera hora).
- [X] T048 [P] [US2] Ampliar `tests/unit/start.test.ts`: sin perfiles → crear el primero; con perfiles → elección; tras elegir → `Home` si hay catálogo o `Loading` si no.

### Servicio

- [X] T049 [US2] Crear `service/src/profiles.ts` y enlazarlo en `service/src/index.ts`: `POST`, `PATCH` y `DELETE` de `/v1/profiles` ([contrato](./contracts/servicio-cuentas.md) §4). `name`: "De 1 a 20 caracteres, ya sin espacios alrededor". `name_key`: "`name` en minúsculas. Único dentro de la cuenta". El máximo de 5 y el mínimo de 1 van **dentro de la propia instrucción SQL**. Un perfil de otra cuenta responde `PROFILE_GONE`. `avatar` se añade en T090. Dejar en verde T046.

### App

- [X] T050 [US2] Añadir `createProfile`, `updateProfile` y `deleteProfile` a `src/core/account-api.ts`. Tras un cambio correcto se llama a `syncNow()`.
- [X] T051 [P] [US2] Crear `src/app/components/Avatar.tsx`: la imagen si la hay o, si no, la inicial del nombre en mayúscula (FR-024), en dos tamaños (elección y Ajustes).
- [X] T052 [US2] Crear `src/app/screens/Profiles.tsx` ([pantallas](./contracts/pantallas.md) §4): fila de perfiles con `useZone`, foco inicial en el primero o en el perfil en uso si viene de Ajustes; "Añadir perfil" solo con menos de 5; modo edición con lápiz y botón "Listo", del que se sale con Atrás; nombre recortado con puntos suspensivos. Al elegir: `setCurrentProfile`, `syncWithin(5000)` con indicación de carga, y `Home` o `Loading`. Desde Ajustes, Atrás vuelve con el mismo perfil; como primera pantalla, se comporta como `MainLogin`.
- [X] T053 [US2] Crear `src/app/screens/ProfileEdit.tsx` ([pantallas](./contracts/pantallas.md) §5) para crear y editar: `Avatar`, nombre, Guardar y Eliminar perfil (no aparece al crear ni si es el único; confirmación `profiles.deleteConfirm` con foco en Cancelar). Avisos junto al campo con `profiles.badName` y `profiles.nameTaken`; `profiles.max`, `profiles.last` y `profiles.gone` en un diálogo, seguidos de una sincronización. Sin conexión: `account_service` y no se aplica nada (FR-030). El primer perfil entra directamente con él; eliminar el perfil en uso lleva a `Profiles` como primera pantalla. En la TV se muestra `profiles.avatarOnPc`.
- [X] T054 [US2] Añadir a `src/app/screens/Settings.tsx` el perfil en uso y "Cambiar de perfil", que abre `Profiles` encima, sin cerrar sesión ni volver a descargar el catálogo (FR-021).
- [X] T055 [US2] Completar `src/app/nav/start.ts` con los pasos de perfil (incluida la app cerrada a medio alta) y cambiar el destino de "Aceptar" de `src/app/screens/Loading.tsx` cuando no viene de Ajustes ([pantallas](./contracts/pantallas.md) §3): si el dispositivo no tiene internet (`no_connection`), `Profiles`; si el servidor de la IPTV no responde (`server_timeout` o `server_unreachable`), `IptvLogin` encima de `Profiles` con el servidor y el usuario escritos, sin pedir la contraseña de MAIN (FR-015). Registrar `Profiles` y `ProfileEdit` en `src/app/App.tsx`. Dejar en verde T048.
- [X] T056 [US2] Crear `src/app/nav/background.ts` (D-18.1): anota la hora con `visibilitychange` (oculta) o `blur`, la primera de las dos; al volver aplica la regla de 30 minutos con una función pura y llama a `syncNow()` en segundo plano. Ofrece `setPlaying(boolean)`, que `src/app/screens/Player.tsx` actualiza al reproducir, pausar y salir; en la TV, al volver cuenta siempre como no reproducir. Instalarlo en `src/main.tsx`. Dejar en verde T047.
- [X] T057 [US2] En `src/app/nav/account.ts`, detectar tras cada sincronización que el perfil en uso ya no existe: aviso `profiles.gone` y `Profiles` como primera pantalla. Si la pantalla actual es `Player`, esperar a salir de ella.
- [X] T058 [US2] Añadir a `src/styles/app.css` los estilos de elección, avatar, lápiz y edición, sin `gap` ni Grid, con el foco siempre visible, y 5 perfiles con nombres de 20 letras sin descolocar la pantalla.
- [X] T059 👤 [US2] Validar [quickstart.md](./quickstart.md) §5 en Windows y en la TV a la vez, y repetir 4.6, 4.8, 4.10 y 4.11 con perfiles.

**Punto de control**: las historias 1 y 2 funcionan. Las listas aún son las del dispositivo.

**Validación (2026-12-15)**: quickstart 5.1 a 5.9 superado en Windows y en la TV, y 4.6, 4.8, 4.10 y 4.11 repetidas con perfiles.

---

## Fase 5: Historia 3 – Mis listas, iguales en la TV y en el ordenador (P1)

**Objetivo**: Favoritos y Seguir viendo propios de cada perfil y sincronizados, también tras un rato sin conexión o al cambiar la dirección del proveedor.

**Prueba independiente**: con el mismo perfil, añadir un favorito y dejar una película a medias en el ordenador; verlas en la TV; abrir otro perfil y comprobar que no aparecen.

### Pruebas (escribirlas primero y comprobar que FALLAN)

- [x] T060 [P] [US3] Ampliar `tests/service/sync.test.ts` con **S-12**, **S-13**, **S-17** y la parte de bibliotecas de **S-11**, más: cambios de un perfil eliminado se ignoran sin error; `entries` incluye los quitados (`data: null`); solo llegan los posteriores a `since`.
- [x] T061 [P] [US3] Crear `tests/unit/lists.test.ts` (fusión de data-model §3: más reciente, más antiguo e igual fecha; quitar deja `data: null`; `pending` se quita solo si `changedAt` es el enviado; un cambio enviado con fecha futura adopta la que devuelve el servicio y no tapa otro posterior de otro dispositivo; listas separadas por perfil) y `tests/unit/sync.test.ts` (envío en lotes de 500; cambio hecho durante un envío; `library` distinta sustituye las listas; reintento cada 30 s solo con cambios pendientes; respuesta recibida tras cerrar sesión descartada).
- [x] T062 [P] [US3] Adaptar `tests/unit/mylist.test.ts` y `tests/unit/progress.test.ts` a `profileId` **antes** de cambiar el código: mismas reglas actuales (orden, 10 s, 95 %, una entrada por serie, episodio siguiente), sin `image` y sin las pruebas de `prune` y `pruneProgress`. Añadir: el episodio 3 visto en otro dispositivo sustituye al 2 de la misma serie. Ajustar los datos de `tests/unit/side-menu.test.ts`.
- [x] T073 [P] [US3] Ampliar `tests/service/iptv.test.ts` con **S-14** y **S-15**, más: "sí" cuando la IPTV nueva ya tenía otra biblioteca mezcla las dos con D-11 y elimina la sobrante.

### Implementación

- [x] T063 [US3] Crear `src/core/lists.ts`: `ListEntry` (data-model §2) en `lists.<profileId>`; `setEntry` fecha con `serverNow()` y siempre después de la versión anterior del elemento, y marca `pending`; `merge`; `pendingChanges`; `confirmSent`, que quita `pending` y adopta la versión que devuelve el servicio, aunque sea anterior, si el elemento no ha cambiado desde el envío (data-model §3); `replaceAll`; y avisos `onLocalChange` y `onRemoteChange`. Eliminar `accountKey` de `src/core/storage.ts` y su prueba, y añadir `acc.*` a `cleanOldVersions()` de `src/core/account-store.ts` con su prueba (FR-032).
- [x] T064 [US3] Reescribir `src/core/mylist.ts` y `src/core/progress.ts` sobre `lists.ts`, conservando los nombres de sus funciones y recibiendo `profileId`: claves `movie:<id>`, `series:<id>` o `live:<id>` en favoritos, con `data: {}` y `changedAt` como fecha en que se añadió; en Seguir viendo, `movie:<id>` o `series:<id de la serie>`, con `WatchProgress` sin `updatedAt` ni `image`. Eliminar `prune` y `pruneProgress`, y sus llamadas en `src/core/catalog.ts` (D-16). Dejar en verde T061 (listas) y T062.
- [x] T065 [US3] Completar `service/src/sync.ts`: valida los cambios (`list` = `fav` o `progress`, forma de `key`, `data` objeto o nulo); recorta `changedAt` futuro a la hora del servicio; fusiona con la instrucción única de D-11 (`json_each` + `ON CONFLICT … WHERE excluded.changed_at > entries.changed_at`), aceptando solo perfiles y bibliotecas de la cuenta; sube `rev` y lee los `entries` posteriores a `since` en el mismo `batch`. Si la biblioteca pedida no vale, ignora los cambios. Dejar en verde T060.
- [x] T075 [US3] Completar `service/src/iptv.ts` con `sameProvider: true` y `false` según D-14, en una sola transacción. Al mezclar dos bibliotecas, los registros movidos reciben el `rev` nuevo para que lleguen a todos los dispositivos. Depende de T065. Dejar en verde T073.
- [x] T066 [US3] Completar `src/core/sync.ts`: envía los pendientes de **todos** los perfiles en lotes de 500; confirma los enviados con la respuesta (`confirmSent`) y fusiona el resto de lo recibido; sustituye las listas si `library` cambia; elimina las de perfiles que ya no existen; sincroniza 3 s después de un cambio local y, tras un fallo, cada 30 s mientras haya pendientes (D-13). Durante la reproducción, un cambio cada 10 s no debe retrasar el envío una y otra vez. Al adoptar otra IPTV con otra biblioteca (T038), envía antes los pendientes de la anterior y pide la nueva con `since: 0`. Dejar en verde T061 entero.
- [x] T067 [US3] Usar el perfil en uso, en lugar de `session.accountId`, en `src/app/screens/MovieDetail.tsx`, `src/app/screens/SeriesDetail.tsx` y `src/app/screens/ChannelGuide.tsx`. "Añadir a Favoritos" se recalcula al repintar, para reflejar lo que llega de otro dispositivo.
- [x] T068 [US3] Usar el perfil en uso en `src/app/screens/Home.tsx` (filas de "Todo" y menú lateral). La imagen de Seguir viendo se toma del catálogo, y lo que no está en él se oculta sin borrarlo (la película por su id y el episodio por su serie).
- [x] T069 [US3] Guardar el avance con el perfil en uso, y sin `image`, en `src/app/screens/Player.tsx`. Si el perfil se eliminó desde otro dispositivo durante la reproducción, no se guarda nada.
- [x] T070 [US3] Repintar al recibir cambios (`onRemoteChange`) en `src/app/App.tsx`, sin mover el foco ni volver a montar la pantalla. En `src/app/nav/background.ts`, intentar enviar los pendientes al pasar a segundo plano.
- [x] T099 [US3] En `src/app/screens/IptvLogin.tsx`, enviar los cambios de listas pendientes antes de `putIptv` y, con `ASK_PROVIDER`, mostrar el diálogo `iptv.sameProvider` con **Sí** y **No** y repetir la petición con la respuesta. Atrás cancela sin guardar. Depende de T066 y T075.
- [x] T071 👤 [US3] Validar [quickstart.md](./quickstart.md) §6 en Windows y en la TV a la vez, en los dos sentidos, incluida la parte sin conexión (§9).

**Punto de control**: las tres historias P1 funcionan. Es la primera versión que cumple el objetivo de la feature.

---

## Fase 6: Historia 4 – Gestionar la cuenta MAIN (P2)

**Objetivo**: cambiar de IPTV, cambiar o recuperar la contraseña y cerrar sesión con garantías.

**Prueba independiente**: conectar otra IPTV en un dispositivo y ver que el otro la usa; cerrar sesión y volver a entrar; recuperar la contraseña con el correo.

### Pruebas (escribirlas primero y comprobar que FALLAN)

- [x] T072 [P] [US4] Ampliar `tests/service/auth.test.ts` con **S-06** y **S-07**, más: `verify` y la contraseña actual de `change` cuentan para el bloqueo; recuperar la contraseña pone los fallos a 0 y levanta el bloqueo; `forgot` sin cuenta → `NO_ACCOUNT`; dos peticiones en menos de 1 minuto envían un solo correo; un enlace nuevo anula el anterior; `GET /reset` no gasta el enlace; los textos del correo y de la página tienen las mismas claves en español y en inglés, y ninguno está vacío.
- [x] T074 [P] [US4] Añadir la opción `--renew` a `tools/mock-xtream.mjs`, que da por renovada la cuenta `caducada` (activa y con fecha futura), y describirla en su cabecera.

### Servicio

- [x] T076 [P] [US4] Crear `service/src/mail.ts` (envío con la API HTTP de Brevo, remitente `MAIL_FROM` y nombre "MyTv"; sin `BREVO_API_KEY`, en local, escribe el enlace en la consola; cualquier fallo → `MAIL_FAILED`) y `service/src/reset-page.ts` (textos del correo y página ES/EN según `lang`, los de [pantallas](./contracts/pantallas.md) §10, adaptada al móvil, sin recursos de otros sitios, escapando todo lo que venga de la dirección, con `Referrer-Policy: no-referrer`).
- [x] T077 [US4] Añadir a `service/src/auth.ts` y enlazar en `service/src/index.ts`: `POST /v1/password/verify`, `/change` (cierra todas las sesiones menos la actual) y `/forgot`; `GET` y `POST /reset`. El enlace guarda solo su huella, vale 1 hora y un solo uso; guardar la contraseña cierra **todas** las sesiones y pone los fallos a 0. Dejar en verde T072.

### App

- [x] T078 [US4] Completar en `src/app/nav/account.ts` la IPTV caducada o rechazada (FR-015, [pantallas](./contracts/pantallas.md) §3): primero sincroniza; si la cuenta tiene otros datos, los prueba y, si el proveedor los acepta, los usa y recarga el contenido sin preguntar nada; si no, muestra el motivo y va a `IptvLogin` con el servidor y el usuario escritos. Se aplica al abrir, al reproducir y al actualizar el contenido.
- [x] T079 [US4] Añadir `verifyPassword`, `changePassword` y `forgotPassword` a `src/core/account-api.ts`.
- [x] T080 [P] [US4] Crear `src/app/screens/PasswordConfirm.tsx` (contraseña de MAIN con `settings.confirmMain`, mismos avisos y bloqueo que al entrar; al acertar, `IptvLogin` vacío) y `src/app/screens/PasswordChange.tsx` (actual, nueva y repetida; al guardar, `settings.passwordChanged` y vuelta a Ajustes).
- [x] T081 [US4] Completar `src/app/screens/IptvLogin.tsx`: después de guardar, con perfil en uso, `Loading` → `Home`. Desde Ajustes, Atrás vuelve sin cambiar nada y sin dejar datos escritos.
- [x] T082 [US4] Ordenar `src/app/screens/Settings.tsx` como [pantallas](./contracts/pantallas.md) §6: bloque "Cuenta de MyTv" (correo, perfil, Cambiar de perfil, Cambiar contraseña, Cerrar sesión), bloque "IPTV" (usuario, servidor, caducidad, Cambiar de IPTV, Actualizar contenido) y el resto como hoy. Ampliar `signOut()` en `src/app/nav/account.ts`, para que valga también en `IptvLogin`: con cambios pendientes intenta enviarlos 5 s; si no puede, confirma con `settings.logoutPending`. Quitar el texto `settings.account` de los dos idiomas si ya no se usa.
- [x] T083 [P] [US4] Crear `src/app/screens/MainForgot.tsx`: comparte el correo con `MainLogin`, envía el idioma actual y muestra `main.mailSent`, `main.noAccount` o `main.mailFailed`. Activar su botón en `src/app/screens/MainLogin.tsx`.
- [x] T084 [US4] Registrar `MainForgot`, `PasswordConfirm` y `PasswordChange` en `src/app/App.tsx` y ajustar sus estilos y los de Ajustes en `src/styles/app.css`.
- [x] T085 👤 [US4] Publicar el servicio y validar [quickstart.md](./quickstart.md) §7 con los dos dispositivos. En local, 7.3, 7.4 y 7.9 se prueban con dos servidores simulados y con `--renew`.

**Punto de control**: la cuenta se puede gestionar entera desde la app.

---

## Fase 7: Historia 5 – Poner un avatar a un perfil desde el ordenador (P3)

**Objetivo**: imagen de perfil elegida en Windows y visible en todas partes.

**Prueba independiente**: poner una imagen en el ordenador, verla en la elección de perfil de la TV y comprobar que allí no se puede cambiar.

- [x] T086 [P] [US5] Ampliar `tests/service/profiles.test.ts` con avatares: válido; de más de 100 KB, de otro tipo o con contenido que no es base64 → `INVALID`; `avatar: null` lo quita; sin `avatar` no cambia.
- [x] T087 [P] [US5] Crear `tests/unit/avatar-image.test.ts` para las partes sin `canvas`: tipo y tamaño admitidos (JPG, PNG o WebP, hasta 5 MB) y cálculo del recorte al centro para imágenes apaisadas, verticales y cuadradas.
- [x] T088 [US5] Crear `src/app/components/avatar-image.ts` (D-17): comprueba tipo y tamaño, recorta al centro a 256×256 con `canvas` sobre fondo opaco y devuelve `data:image/jpeg;base64,…` de **100 KB como máximo**, bajando la calidad si hace falta. Una imagen que no se puede dibujar da el mismo error que un formato no admitido. El original no sale del ordenador. Dejar en verde T087.
- [x] T089 [US5] Añadir a `src/app/screens/ProfileEdit.tsx`, solo en Windows, "Elegir imagen" (`<input type="file">` oculto) y "Quitar avatar" si lo tiene. La imagen se ve al momento, pero solo se envía al guardar. Error → `profiles.badAvatar`, y el avatar anterior no cambia. En la TV sigue el texto `profiles.avatarOnPc`, sin ninguna opción de imagen.
- [x] T090 [US5] Admitir `avatar` en `POST` y `PATCH` de `service/src/profiles.ts`: nulo, o `data:image/jpeg;base64,…` de 100 KB como máximo, validado en el servicio. Dejar en verde T086.
- [x] T091 👤 [US5] Publicar el servicio y validar [quickstart.md](./quickstart.md) 8.1 a 8.4 en Windows y en la TV.

---

## Fase 8: Cierre

- [ ] T092 [P] Escribir `docs/servicio-de-cuentas.md` (FR-039), en español y para alguien sin conocimientos técnicos: crear las cuentas de Cloudflare y Brevo, verificar el remitente, desactivar el bloqueo de direcciones IP de Brevo (D-02), ejecutar `npm run service:setup`, guardar la copia de los secretos, **autorizar y retirar un correo** editando `ALLOWED_EMAILS`, desactivar y activar la dirección del servicio (quickstart §9), eliminar una cuenta, y qué esperar durante los partidos (D-01).
- [ ] T093 [P] Actualizar `docs/instalacion-windows.md`, `docs/en/windows-installation.md` y `docs/instalacion-lg-webos.md`: el primer uso empieza por la cuenta MAIN, y al actualizar hay que volver a escribir la IPTV una vez. Añadir a `docs/publicar-version.md` que hace falta `MYTV_ACCOUNT_URL` y que el servicio se publica antes que la app.
- [ ] T094 [P] Revisar FR-036 y FR-033: buscar en `src/` y `service/` cualquier `console`, mensaje o entrada del registro de errores que pueda llevar contraseñas, códigos de sesión o datos de la IPTV, y comprobar que `git status` no incluye `.dev.vars`, correos ni secretos.
- [ ] T095 Buscar restos en `src/` y `tests/` de lo eliminado (`accountKey`, `prune`, `listAccounts`, `'Login'`, `clearLoginDraft`, textos sin usar) y quitarlos. Ejecutar `npm test`, `npm run typecheck`, `npm run build`, `npm run package:windows` y `npm run package:webos`.
- [ ] T096 👤 Seguir `docs/servicio-de-cuentas.md` desde cero, con cuentas nuevas y sin ayuda, y corregir lo que no se entienda.
- [ ] T097 👤 Recorrido completo de [quickstart.md](./quickstart.md) §4 a §8 y §10 con la versión empaquetada en los dos dispositivos, marcando los 14 criterios de éxito. Incluye todo con el mando (8.5), en inglés (8.6) y el registro de errores (8.7). Comprobar también que siguen funcionando las specs 001 y 003: menú lateral, búsqueda, canales y reproducción.
- [ ] T098 Revisar el resultado contra los cinco principios de `.specify/memory/constitution.md` y anotar en [plan.md](./plan.md) cualquier desviación.

---

## Dependencias y orden

### Entre fases

```text
Fase 1 (preparación) ─► 🚦 puerta P-1…P-4 ─► Fase 2 (base) ─► US1 ─► US2 ─┬─► US3 ─► US4 ─► Cierre
                                                                          └─► US5 ──────────┘
```

| Historia | Depende de | Por qué |
|---|---|---|
| US1 | Base | Sin cuenta no hay nada más |
| US2 | US1 | Los perfiles pertenecen a una cuenta con la IPTV enlazada |
| US3 | US2 | Las listas pertenecen a un perfil |
| US4 | US3 | Cambiar de IPTV usa la pregunta del proveedor (T099), y avisar de cambios pendientes necesita las listas |
| US5 | US2 | Solo necesita la edición de perfiles. Se puede hacer antes que US3 o US4 |

Las historias no son independientes del todo: cada una se apoya en la anterior. Sí se puede parar y probar al final de cada una.

### Dentro de cada historia

1. Pruebas primero, comprobando que fallan.
2. Servicio y, después, app.
3. Validación con los aparatos (👤).

### Ficheros que tocan varias tareas (no hacerlas a la vez)

- `service/src/index.ts`: T016, T030, T033, T049, T077.
- `src/core/account-api.ts`: T022, T034, T050, T079.
- `src/app/App.tsx`: T036, T042, T055, T070, T084.
- `src/app/nav/account.ts`: T023, T037, T057, T078, T082.
- `src/app/screens/IptvLogin.tsx`: T040, T099, T081.
- `src/app/screens/Settings.tsx`: T023, T043, T054, T082.
- `src/styles/app.css`: T044, T058, T084.

## Ejemplos de trabajo en paralelo

```text
Base:  T011 + T012 + T013 + T014        (servicio)
       T018 + T019 + T020 + T021 + T022 (app)
US1:   T026 + T027 + T028 + T029        (pruebas)  ·  T031 + T032 (servicio)
US2:   T046 + T047 + T048               (pruebas)  ·  T051 a la vez que T049
US3:   T060 + T061 + T062 + T073        (pruebas)  ·  T065 y T075 (servicio) a la vez que T063 (app)
US4:   T072 + T074                      (pruebas)  ·  T076 (servicio)  ·  T080 + T083 (app)
US5:   T086 + T087                      (pruebas)
Cierre: T092 + T093 + T094
```

## Estrategia de implementación

### Primera versión útil (MVP)

- **Mínimo que se puede probar**: fases 1 a 3 (US1). Ya evita escribir la IPTV en cada dispositivo.
- **Mínimo que conviene instalar para el uso diario**: hasta la fase 5 (US1 + US2 + US3), las tres historias P1. Antes de US3 las listas aún son las de cada dispositivo, y US3 las vacía. Hasta US4 no se puede recuperar ni cambiar la contraseña de MAIN.

### Entrega por pasos

1. Fases 1 y 2, con la puerta superada.
2. US1 → validar con Windows y la TV.
3. US2 → validar.
4. US3 → validar. **Primera versión para usar en casa**, aún sin recuperar la contraseña.
5. US4 → validar.
6. US5 → validar.
7. Cierre.

## Notas

- Guardar un commit al terminar cada tarea o grupo lógico.
- Si durante el trabajo surge algo que no está en la spec, se anota y no se construye (Principio III). Los huecos de research D-18 ya están decididos con el usuario y recogidos en la spec.
- T073, T075 y T099 están en la fase 5 aunque su número no siga el orden: se movieron o añadieron tras el análisis, sin renumerar las demás.
