# Guía de validación: cuenta MAIN y perfiles sincronizados

**Feature**: [spec.md](./spec.md) · **Contratos**: [contracts/](./contracts/) · **Datos**: [data-model.md](./data-model.md)

- Las secciones 1 a 3 son para el responsable: preparan el servicio y los datos.
- Las secciones 4 a 9 se hacen **solo usando la app** (Principio IV), con el mando en la TV y con teclado y ratón en Windows.

---

## 1. Requisitos previos

- Node.js y `npm install`.
- Lo ya necesario para Windows (`mpv.exe`) y para la TV (modo desarrollador), como en la spec 001.
- Para el servicio real: una cuenta gratuita de Cloudflare y otra de Brevo, preparadas con `docs/servicio-de-cuentas.md` (FR-039).
- Tres correos de prueba a los que tengas acceso: **A** y **B** autorizados, y **C** sin autorizar.

## 2. Comprobaciones automáticas

```powershell
npm test          # app (tests/unit) y servicio (tests/service), con los casos S-01 a S-17
npm run typecheck
npm run build
```

Resultado esperado: todo en verde.

## 3. Poner en marcha

**En local**, para desarrollar:

```powershell
npm run mock          # proveedor IPTV simulado
npm run service:dev   # servicio de cuentas en este ordenador; el enlace de recuperación sale en la consola
npm run dev:windows   # la app
```

El proveedor simulado usa el puerto 8787 y el servicio de cuentas el 8790. Para trabajar en local, pon `MYTV_ACCOUNT_URL=http://localhost:8790` en `.env.local`. Antes de empaquetar, vuelve a poner la dirección real: con la local, la compilación se detiene.

**En real**, para validar con la TV:

```powershell
npm run service:deploy
npm run package:windows
npm run package:webos
npm run install:webos
```

### Comprobaciones previas (research D-19)

Se hacen al principio, antes de construir las pantallas: P-1 (la TV llega al servicio), P-2 (10 entradas seguidas sin error), P-3 (el correo llega) y P-4 (la TV avisa al salir y al volver).

## 4. Cuenta e IPTV (US1)

| # | Hago | Veo | Comprueba |
|---|------|-----|-----------|
| 4.1 | Instalo esta versión en un Windows que ya tenía MyTv con la IPTV conectada, y la abro | El acceso de MAIN, no mi contenido | FR-001, FR-032 |
| 4.2 | Creo una cuenta con el correo C | "Este correo no está autorizado para crear una cuenta" | SC-009 |
| 4.3 | Intento entrar con el correo A | "No existe ninguna cuenta con ese correo". El correo sigue escrito | SC-009 |
| 4.4 | Creo la cuenta con A y una contraseña de 5 caracteres; después, con dos contraseñas distintas | Un aviso junto al campo en cada caso | FR-002 |
| 4.5 | Creo la cuenta con A correctamente | La pantalla para conectar la IPTV | US1-2 |
| 4.6 | Cierro la app y la abro | Otra vez la pantalla de la IPTV, sin pedir la contraseña de MAIN | Edge Cases |
| 4.7 | Escribo mal la contraseña de la IPTV | El mismo error que antes | US1-9 |
| 4.8 | La escribo bien y creo el perfil "Ana" | Carga el contenido y entro en la pantalla de inicio. De 4.5 hasta aquí, menos de 4 minutos | SC-001, US2-1 |
| 4.9 | Intento crear otra cuenta con A, desde otro dispositivo | "Ya existe una cuenta con ese correo" | SC-009 |
| 4.10 | En la TV, entro con A usando el mando | No pide la IPTV. Veo la elección de perfil en menos de 2 minutos | SC-002 |
| 4.11 | Cierro y abro la app 10 veces en cada dispositivo, reiniciándolo una vez | Siempre la elección de perfil, en menos de 10 segundos y sin contraseñas | SC-003 |
| 4.12 | Con B, fallo la contraseña 5 veces; después escribo la buena | Aviso de espera, también con la buena. A los 15 minutos, entra | FR-006 |

## 5. Perfiles (US2)

| # | Hago | Veo | Comprueba |
|---|------|-----|-----------|
| 5.1 | En Windows añado "Luis". Abro la app en la TV | Aparecen Ana y Luis | US2-4 |
| 5.2 | En la TV cambio "Luis" por "Luisa" | En Windows aparece Luisa al abrir la app | SC-007 |
| 5.3 | Intento guardar un perfil sin nombre y otro llamado " ana " | Un aviso junto al campo en cada caso | US2-7 |
| 5.4 | Creo perfiles hasta tener 5, uno con un nombre de 20 letras | "Añadir perfil" desaparece. El nombre largo no descoloca la pantalla | FR-018 |
| 5.5 | Elimino un perfil en la TV | Pide confirmación. En Windows ya no está al abrir la app | US2-8 |
| 5.6 | Dejo uno solo y lo edito | No se ofrece eliminarlo | US2-9 |
| 5.7 | Ajustes → Cambiar de perfil → Atrás | Vuelvo a Ajustes con el mismo perfil | FR-021 |
| 5.8 | Uso un perfil en la TV, lo elimino desde Windows y vuelvo a la TV | Avisa de que ya no existe y muestra la elección de perfil | Edge Cases |
| 5.9 | Salgo sin cerrar y vuelvo a los 5 minutos; repito con 35 minutos. En los dos dispositivos | Sigo donde estaba; después, la elección de perfil | SC-014 |

## 6. Listas sincronizadas (US3)

| # | Hago | Veo | Comprueba |
|---|------|-----|-----------|
| 6.1 | Añado una película a Favoritos en Windows, espero 30 segundos y elijo el mismo perfil en la TV. Repito al revés | La película está en Favoritos | SC-004 |
| 6.2 | La quito en la TV, espero 30 segundos y elijo el perfil en Windows | Ya no está | SC-004 |
| 6.3 | Dejo una película a medias en un dispositivo y la abro en el otro | Continúa a menos de 30 segundos del punto | SC-005 |
| 6.4 | Veo el episodio 2 de una serie en Windows y después el 3 en la TV | Una sola entrada de la serie, en el episodio 3 | research D-11 |
| 6.5 | Con Ana, añado 5 favoritos y dejo 2 películas a medias. Entro con Luisa | No aparece ninguno de los 7 | SC-006 |
| 6.6 | Dejo el servicio sin conexión (§9), abro la app, añado un favorito y veo una película | Un único aviso. Todo lo demás funciona | SC-011 |
| 6.7 | Sin conexión con el servicio, intento crear un perfil | Explica que hace falta conexión. No se crea | FR-030 |
| 6.8 | Recupero el servicio, espero 1 minuto con la app abierta y elijo el perfil en el otro dispositivo | El favorito de 6.6 está ahí | SC-011 |

## 7. Gestionar la cuenta (US4)

| # | Hago | Veo | Comprueba |
|---|------|-----|-----------|
| 7.1 | Abro Ajustes | Correo, perfil, y usuario, servidor y caducidad de la IPTV. Ninguna contraseña | US4-1 |
| 7.2 | Cambiar de IPTV, con mal la contraseña de MAIN; después, bien, pero con datos de IPTV erróneos; después, Atrás | El motivo en cada caso. Sigue la IPTV anterior | US4-3 |
| 7.3 | Cambio a la otra dirección del mismo proveedor y respondo **Sí** | Los perfiles conservan sus listas. El otro dispositivo, al abrirse, usa la nueva sin pedir nada y con las mismas listas | SC-013 |
| 7.4 | Cambio a otra IPTV y respondo **No**. Después vuelvo a la anterior y respondo **No** | Listas vacías; al volver, las de antes | US4-9 |
| 7.5 | Cambio la contraseña de MAIN en Windows | Confirmación, y sigo dentro. La TV lo explica y pide entrar | US4-4 |
| 7.6 | En la TV, "He olvidado mi contraseña", abro el correo en el móvil y pongo otra | Entro con la nueva en menos de 5 minutos. Siguen la IPTV, los perfiles y las listas. Windows pide entrar | SC-010 |
| 7.7 | Vuelvo a abrir el mismo enlace del correo | Dice que ha caducado o ya se ha usado | research D-03 |
| 7.8 | Uso una cuenta de IPTV caducada (`caducada` en el servidor simulado) | Veo el motivo y el acceso de la IPTV, con servidor y usuario escritos | US4-7 |
| 7.9 | El proveedor la renueva y abro la app | Funciona sin escribir nada | FR-015 |
| 7.10 | Cierro sesión en la TV y vuelvo a entrar | Windows sigue dentro. En la TV todo está como antes | US4-6 |
| 7.11 | Con el proveedor apagado, entro en mi cuenta en un dispositivo sin contenido guardado, elijo perfil y acepto el error | El acceso de la IPTV con servidor y usuario escritos, sin pedir la contraseña de MAIN. Puedo conectar otra IPTV, o pulsar Atrás y volver a los perfiles | FR-015 |
| 7.12 | En esa misma pantalla, pulso "Cerrar sesión" y confirmo | El acceso de MAIN. Los demás dispositivos siguen dentro | FR-009, FR-010 |

Para 7.9 en local: detén el servidor simulado y vuelve a iniciarlo con `npm run mock -- --renew`, que da por renovada la cuenta `caducada`.

Para 7.3 y 7.4 en local: inicia dos servidores simulados en puertos distintos (`npm run mock -- --port 8787` y `--port 8789`).

Para 7.11 en local: con los dos servidores en marcha, detén el que está enlazado y conecta el otro.

## 8. Avatar, mando e idioma (US5 y SC-012)

| # | Hago | Veo | Comprueba |
|---|------|-----|-----------|
| 8.1 | En Windows pongo a Ana una foto apaisada | Se ve recortada al centro. En la TV aparece al abrir la app | SC-008 |
| 8.2 | Elijo un PDF, una imagen de más de 5 MB y un archivo de texto renombrado a .jpg | El aviso con formatos y tamaño. El avatar no cambia | US5-4 |
| 8.3 | En la TV edito a Ana | "El avatar se cambia desde el ordenador", sin opción de imagen | US5-2 |
| 8.4 | Quito el avatar en Windows | La "A" en los dos dispositivos | US5-5 |
| 8.5 | Recorro todas las pantallas nuevas en la TV con flechas, OK y Atrás | Siempre se ve qué está seleccionado | SC-012 |
| 8.6 | Cambio a inglés en Ajustes y recorro las pantallas. Cierro sesión, cambio a español y otra vez a inglés en el acceso de MAIN, y pido un correo de recuperación | El idioma cambia al momento, también antes de entrar. En inglés no queda nada en español, tampoco en el correo ni en su página | SC-012, FR-038 |
| 8.7 | Abro el Registro de errores tras las pruebas | Ninguna contraseña | FR-036 |

## 9. Cómo dejar el servicio sin conexión

- **En local**: detén `npm run service:dev`.
- **En real**: en la web de Cloudflare, desactiva la dirección `workers.dev` del servicio y vuelve a activarla después. La guía `docs/servicio-de-cuentas.md` indica dónde.

La IPTV sigue funcionando en los dos casos.

## 10. Comprobaciones del responsable (FR-033 a FR-035)

No se pueden ver usando la app. Las cubren los casos S-11 y S-16 de [servicio-cuentas.md](./contracts/servicio-cuentas.md). Además, en la web de Cloudflare se puede abrir la base de datos y comprobar que las columnas de contraseña e IPTV no se pueden leer.
