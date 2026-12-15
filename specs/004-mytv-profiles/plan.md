# Plan de implementación: MyTv – Cuenta MAIN y perfiles sincronizados entre dispositivos

**Rama**: `feat/004-sesiones` (carpeta de la feature: `specs/004-mytv-profiles`) | **Fecha**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

**Entrada**: especificación de la feature en `/specs/004-mytv-profiles/spec.md`

## Resumen

MyTv pasa a tener una cuenta de la casa (MAIN) con hasta 5 perfiles. La IPTV se enlaza una vez y sirve en todos los dispositivos. Cada perfil tiene sus Favoritos y su Seguir viendo, iguales en la TV y en Windows.

Enfoque técnico ([research.md](./research.md)):

- **Servicio propio en internet**: un programa pequeño en Cloudflare Workers con base de datos D1, en el plan gratuito y sin tarjeta (D-01). Brevo envía el correo de recuperación (D-02).
- **Una sola operación de sincronización** envía y recibe IPTV, perfiles y listas (D-13). Entre dos cambios del mismo elemento gana el más reciente, y lo quitado se recuerda para que no reaparezca (D-11).
- **Todo funciona con la última copia** si el servicio no responde. Los cambios se envían después.
- **Las listas cuelgan de una biblioteca**, no de los datos de la IPTV. Responder "es el mismo proveedor" no mueve nada (D-14).
- **La app habla directamente con el servicio** en las dos plataformas, sin cambios en `webos/` ni en `windows/` (D-09).

## Contexto técnico

**Lenguaje y versión**: TypeScript 5.x, en la app y en el servicio.

**Dependencias principales**:

- Ya existentes: `preact`, `esbuild`, `vitest`, `electron`.
- Nueva, solo de desarrollo: `wrangler`. Publica el servicio y lo emula en las pruebas (D-20).
- Nada nuevo dentro de la app ni del servicio.

**Almacenamiento**:

- Servicio: D1 (SQLite), 5 tablas ([data-model.md](./data-model.md) §1).
- Dispositivo: `localStorage`, con 3 claves nuevas (§2). El catálogo sigue en IndexedDB.

**Pruebas**:

- Vitest para la lógica de la app y para el servicio completo con una base local (casos S-01 a S-17 de [contracts/servicio-cuentas.md](./contracts/servicio-cuentas.md)).
- Validación final usando la app con [quickstart.md](./quickstart.md), en Windows y en la TV a la vez.

**Plataformas**: TV LG webOS 4.0+ (Chromium 53) y Windows 10/11 (Electron). Servicio en Cloudflare Workers.

**Tipo de proyecto**: app de TV y de escritorio, más un servicio web pequeño, en el mismo repositorio.

**Objetivos de rapidez**:

- Elección de perfil en menos de 10 s desde que se abre la app (SC-003). La sincronización inicial espera 5 s como mucho.
- Un cambio de lista está disponible para los demás en menos de 30 s (FR-027): 3 s de espera tras el cambio, y cada 10 s durante la reproducción.

**Restricciones**:

- Plan gratuito: 100 000 peticiones y 100 000 filas escritas al día, y 10 ms de CPU por petición (D-01, D-04).
- Chromium 53: sin `AbortController`, CSS Grid, `gap` ni `sticky`.
- Ningún secreto ni correo en el repositorio, que es público.
- Todos los textos en español y en inglés, también los del correo.

**Alcance**:

- Uso doméstico: pocas cuentas, 5 perfiles por cuenta y cientos de elementos por perfil.
- 7 pantallas nuevas y 2 muy modificadas (acceso de la IPTV y Ajustes).
- Servicio con 11 operaciones y una página de recuperación.

## Comprobación de la constitución

*PUERTA: debe cumplirse antes de la Fase 0 y volver a comprobarse tras la Fase 1.*

| Principio | Cómo se cumple | Estado |
|-----------|----------------|--------|
| **I. Simplicidad ante todo** | Un programa y una base de datos. Sin dependencias nuevas en la app. Una sola vía de sincronización. Se reutilizan los formularios, los diálogos, la pila de pantallas y el registro de errores. No se toca la capa de plataforma. La complejidad que añade se justifica abajo. | ✅ (con justificaciones) |
| **II. Español de España, con opción de inglés** | Todos los textos están en [contracts/pantallas.md](./contracts/pantallas.md) en los dos idiomas: los de la app en §9 y los del correo y la página de recuperación en §10. Las pruebas de paridad comprueban ambos (FR-038). El idioma se puede cambiar antes de entrar. | ✅ |
| **III. Cero alcance fantasma** | Solo lo que pide la spec. Las interpretaciones están escritas en research D-18. El hueco detectado (cerrar sesión sin una IPTV válida) se consultó con el usuario y ya está en la spec (FR-009). | ✅ |
| **IV. Verificable por una persona no técnica** | [quickstart.md](./quickstart.md) §4–§8 recorre los 14 criterios de éxito con pasos "hago / veo". FR-033 a FR-035 no se ven en la app: se verifican con pruebas automáticas (§10). | ✅ |
| **V. Respeto por los datos del usuario** | Solo se pide correo y contraseña. La contraseña no se puede leer y los datos de la IPTV se guardan cifrados (D-04, D-08). Los secretos viven en Cloudflare, y los correos autorizados, fuera del repositorio. Las imágenes originales no salen del ordenador. | ✅ |
| Restricciones: dependencias con motivo | `wrangler`, solo de desarrollo: es la herramienta para publicar el servicio y probarlo. | ✅ |
| Restricciones: URLs y credenciales del usuario | Las sigue introduciendo el usuario. Guardarlas en la cuenta es un cambio aprobado en la spec (FR-034). | ✅ |

**Resultado antes de la Fase 0**: SE CUMPLE.

**Nueva comprobación tras la Fase 1**: SE CUMPLE. El modelo de datos no guarda nada fuera de FR-033, salvo lo técnico imprescindible: sesiones, contadores, fechas y el enlace de recuperación.

## Estructura del proyecto

### Documentación (esta feature)

```text
specs/004-mytv-profiles/
├── spec.md
├── plan.md                      # Este fichero
├── research.md                  # Fase 0: decisiones D-01 … D-20
├── data-model.md                # Fase 1: tablas, datos del dispositivo, fusión y estados
├── quickstart.md                # Fase 1: preparar y validar usando la app
├── contracts/
│   ├── servicio-cuentas.md      # API del servicio, errores y casos de prueba
│   └── pantallas.md             # Pantallas, navegación, avisos, segundo plano y textos
├── checklists/
│   └── requirements.md
└── tasks.md                     # Fase 2 (/speckit-tasks; este comando no lo crea)
```

### Código fuente (raíz del repositorio)

Solo se listan los ficheros nuevos (➕), modificados (✏️) o eliminados (❌).

```text
service/                         ➕ servicio de cuentas
├── wrangler.jsonc               configuración (keep_vars, base D1); sin secretos ni correos
├── schema.sql                   tablas e índices
└── src/
    ├── index.ts                 reparto de peticiones, CORS y errores
    ├── common.ts                entorno, errores del contrato y lectura de cuerpos
    ├── auth.ts                  alta, entrada, bloqueo, sesiones, cambio y recuperación
    ├── crypto.ts                PBKDF2, HMAC, AES-GCM y códigos aleatorios
    ├── iptv.ts                  enlace y bibliotecas
    ├── profiles.ts              alta, edición y baja
    ├── sync.ts                  fusión y cambios desde `since`
    ├── mail.ts                  envío con Brevo (en local, a la consola)
    └── reset-page.ts            página de recuperación y textos del correo, ES/EN

src/
├── core/
│   ├── account-types.ts         ➕ tipos y códigos de error compartidos con el servicio
│   ├── account-api.ts           ➕ peticiones al servicio (XMLHttpRequest con tiempo máximo)
│   ├── account-store.ts         ➕ cuenta guardada, perfil en uso, limpieza de versiones anteriores
│   ├── lists.ts                 ➕ registros por perfil, fusión y pendientes
│   ├── sync.ts                  ➕ cuándo y cómo se sincroniza
│   ├── session.ts               ✏️ solo la IPTV; siempre consulta al proveedor (D-15); fuera `accounts`
│   ├── mylist.ts, progress.ts   ✏️ por perfil, sobre lists.ts; fuera prune (D-16)
│   ├── catalog.ts               ✏️ ya no borra elementos de las listas
│   ├── catalog-store.ts         ✏️ clear()
│   ├── errorlog.ts              ✏️ tipo account_service
│   ├── storage.ts               ✏️ fuera accountKey; listar y borrar por prefijo
│   └── i18n/ (es.json, en.json) ✏️ textos de contracts/pantallas.md §9
├── app/
│   ├── App.tsx                  ✏️ pantallas nuevas
│   ├── components/
│   │   ├── Avatar.tsx           ➕ imagen o inicial
│   │   └── avatar-image.ts      ➕ comprobar, recortar y reducir la imagen
│   ├── nav/
│   │   ├── account.ts           ✏️ IPTV rechazada, sesión cerrada y perfil eliminado
│   │   ├── start.ts             ➕ siguiente pantalla según la cuenta (data-model §4)
│   │   ├── drafts.ts            ➕ lo escrito en las pantallas de acceso
│   │   ├── main-form.ts         ➕ validación y avisos de los formularios de MAIN
│   │   ├── background.ts        ➕ segundo plano y regla de 30 minutos
│   │   └── router.ts            ✏️ nombres de pantalla
│   └── screens/
│       ├── MainLogin.tsx, MainSignup.tsx, MainForgot.tsx        ➕
│       ├── Profiles.tsx, ProfileEdit.tsx                        ➕
│       ├── PasswordConfirm.tsx, PasswordChange.tsx              ➕
│       ├── IptvLogin.tsx        ✏️ antes Login.tsx
│       ├── Settings.tsx         ✏️ bloques de cuenta y de IPTV
│       ├── Loading.tsx          ✏️ salidas nuevas
│       ├── Player.tsx           ✏️ guarda en el perfil; indica si está reproduciendo
│       └── Home.tsx, MovieDetail.tsx, SeriesDetail.tsx, ChannelGuide.tsx   ✏️ listas del perfil
├── main.tsx                     ✏️ arranque nuevo
├── globals.d.ts                 ✏️ __ACCOUNT_URL__
└── styles/app.css               ✏️ perfiles, avatar y edición

tools/
├── build.mjs                    ✏️ __ACCOUNT_URL__ desde .env.local (D-10)
├── mock-xtream.mjs              ✏️ opción --renew, para probar una IPTV renovada (FR-015)
└── service-setup.mjs            ➕ preparación guiada del servicio

tests/unit/                      ✏️ session, mylist, progress, storage  ➕ account-api, account-store, avatar-image, lists, sync, start, background, service-setup
tests/service/                   ➕ casos S-01 a S-17
docs/servicio-de-cuentas.md      ➕ guía para el propietario (FR-039)
docs/instalacion-*.md            ✏️ el primer uso empieza por la cuenta MAIN
package.json                     ✏️ wrangler; service:dev, service:setup y service:deploy
tsconfig.json, vitest.config.ts  ✏️ incluyen service/ y tests/service/
.env.example, .gitignore         ✏️ MYTV_ACCOUNT_URL; .dev.vars y .wrangler/
```

**Decisión de estructura**: se mantiene el proyecto único y se añade `service/` en la raíz.

- El servicio comparte con la app solo `src/core/account-types.ts`, para que los códigos de error no se desajusten.
- La app conserva su reparto: lógica en `src/core/` e interfaz en `src/app/`.

## Orden de implementación (guía para /speckit-tasks)

1. **Comprobaciones previas** (research D-19): servicio mínimo publicado, petición desde la TV, coste de la contraseña, entrega del correo y segundo plano. **Puerta**: si alguna falla, se revisa la decisión antes de seguir.
2. **Base del servicio**: tablas, cifrado, sesiones, alta, entrada, bloqueo y sus pruebas.
3. **Base de la app**: peticiones, cuenta guardada, limpieza de versiones anteriores, arranque y `session.ts` solo para la IPTV.
4. **US1 – Cuenta e IPTV**: `MainLogin`, `MainSignup`, `IptvLogin` y `PUT /v1/iptv`.
5. **US2 – Perfiles**: operaciones de perfil, `Profiles`, `ProfileEdit`, cambio de perfil y regla de 30 minutos.
6. **US3 – Listas**: `lists.ts`, `sync.ts`, `/v1/sync`, listas por perfil en todas las pantallas, uso sin conexión y pregunta "¿Es el mismo proveedor?".
7. **US4 – Gestión**: cambiar de IPTV desde Ajustes, contraseña, recuperación, IPTV rechazada y cierre de sesión.
8. **US5 – Avatar**.
9. **Cierre**: guía del propietario probada desde cero, guías de instalación, validación completa con [quickstart.md](./quickstart.md) y revisión contra la constitución.

La sincronización de IPTV y perfiles de `/v1/sync` hace falta desde el paso 4; la de listas se añade en el 6.

## Riesgos conocidos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Bloqueos de direcciones de Cloudflare en España durante los partidos | Sin sincronización ni altas durante un rato | La app sigue con la última copia. El servicio se puede mover a otro alojamiento (D-01) |
| La TV no acepta la conexión con el servicio | Nada funciona en la TV | Comprobación P-1 antes de empezar; alternativa en D-09 |
| Calcular la contraseña supera los 10 ms de CPU | Fallos al entrar | Comprobación P-2; bajar a 50 000 vueltas (D-04) |
| El correo de recuperación llega a spam o no llega | No se puede recuperar la contraseña | Comprobación P-3; aviso en la app; dominio propio si hiciera falta (D-02) |
| Se pierden los secretos del servicio | Hay que volver a enlazar la IPTV o recuperar contraseñas | La guía pide guardar una copia (D-08) |
| La TV se suspende antes de enviar el último cambio | Ese cambio tarda más de 30 s en verse en el otro dispositivo | Queda guardado y se envía al volver (D-13) |
| Cambiar Favoritos y Seguir viendo rompe pantallas que ya funcionan | Regresiones de las specs 001 y 003 | Se mantienen las funciones de `mylist` y `progress`, con el perfil en lugar de la cuenta. Sus pruebas se adaptan antes del cambio |
| Alguien publica la app sin la dirección del servicio, o con la local | La app no conecta | La compilación se detiene si falta o no empieza por `https://` (D-10) |

## Complejidad justificada

> Complejidad añadida que exige justificación (Principio I).

| Complejidad | Por qué hace falta | Alternativa más simple descartada porque |
|-------------|--------------------|------------------------------------------|
| Un servicio en internet | La spec pide los mismos datos en todas partes, aunque el otro dispositivo esté apagado | Sincronizar por la red de casa exige los dos encendidos y en la misma red |
| Sistema de cuentas propio, en vez de uno ya hecho | Correos autorizados, avisos distintos, bloqueo de 15 minutos tras 5 fallos y cierre de las demás sesiones (FR-003 a FR-008) | Los ya hechos no cubren esas reglas sin añadir también código propio, y los gratuitos se pausan o piden tarjeta |
| Segundo proveedor (Brevo) | El plan gratuito de Cloudflare elegido no incluye enviar correo a cualquiera sin un dominio | Sin correo no hay recuperación de contraseña (FR-007) |
| Recordar lo quitado y fechar cada cambio | FR-028: no perder cambios ni hacer reaparecer lo quitado | Enviar la lista completa pierde los cambios del otro dispositivo |
| Bibliotecas separadas de la IPTV | FR-031 y el caso de cambios sin enviar al cambiar de dirección | Copiar las listas de una IPTV a otra pierde los cambios que lleguen tarde |
| `tools/service-setup.mjs` | La guía es para alguien sin conocimientos técnicos (FR-039) | Una docena de órdenes a mano, con secretos que copiar, es fácil de hacer mal |
