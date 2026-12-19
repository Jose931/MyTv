# Poner en marcha MyTv: servicio de cuentas, TV LG y Windows

Guía para **el responsable del proyecto**. Recoge, en orden y con todos los comandos, cómo conectar la TV, publicar el servicio de cuentas, instalar MyTv en la TV y en Windows y comprobar que funciona.

Si solo quieres **actualizar** MyTv después de un cambio, ve directamente a [Actualizar MyTv](#actualizar-mytv).

| Parte | Cuándo se hace |
|---|---|
| [1. Conectar la TV](#1-conectar-la-tv) | Una vez, y si cambia la IP o caduca el modo desarrollador |
| [2. Publicar el servicio de cuentas](#2-publicar-el-servicio-de-cuentas) | Una vez, y para cambiar los correos autorizados |
| [3. Crear los instaladores](#3-crear-los-instaladores) | La primera vez, y para probar sin publicar |
| [4. Instalar en la TV](#4-instalar-en-la-tv) | Una vez. Después, solo cuando la TV lo pide |
| [5. Instalar en Windows](#5-instalar-en-windows) | Una vez. Después se actualiza sola |
| [6. Comprobar que todo funciona](#6-comprobar-que-todo-funciona) | Después de cambios en la cuenta o en el acceso |

---

## Antes de empezar

Necesitas:

- El proyecto en tu ordenador, con Node.js y las dependencias instaladas (`npm.cmd install`).
- La TV LG y el ordenador conectados **al mismo router**. No uses la red wifi de invitados.
- Una cuenta de **Cloudflare**.
- Una cuenta de **Brevo**, con un correo remitente verificado y una clave API (empieza por `xkeysib-`). Cómo preparar las dos: [servicio-de-cuentas.md](./servicio-de-cuentas.md), apartados 1 y 2.
- Los datos de tu IPTV: dirección del servidor, usuario y contraseña.
- Un gestor de contraseñas, por ejemplo el del navegador.

### Cómo ejecutar los comandos

1. Pulsa la tecla **Windows**, escribe `PowerShell` y pulsa **Intro**.
2. Entra en la carpeta del proyecto:

   ```powershell
   cd $HOME\src\myTv
   ```

3. Ejecuta los comandos de uno en uno, siempre desde esa carpeta.

Escribe `npm.cmd` y `npx.cmd`, no `npm` ni `npx`, porque PowerShell los bloquea. Los comandos `ares-...` son las herramientas de LG: vienen con el proyecto y por eso llevan `npx.cmd` delante.

### Lo que nunca se comparte

No pegues en chats ni correos, ni guardes en la carpeta del proyecto: contraseñas, la clave de Brevo, `PEPPER`, `DATA_KEY` ni la Passphrase de la TV. El repositorio es público. El archivo `.env.local` se queda solo en tu ordenador.

---

## 1. Conectar la TV

### 1.1 Crear la cuenta de LG (en el ordenador)

1. Entra en <https://webostv.developer.lge.com>.
2. Pulsa **Sign In** y después **Create Account**.
3. Confirma el correo que te envía LG.

### 1.2 Activar el modo desarrollador (en la TV)

1. Abre la tienda de aplicaciones, busca **Developer Mode** e instálala.
2. Ábrela e inicia sesión con la cuenta de LG.
3. Pon **Dev Mode Status** en **ON** y deja que la TV se reinicie.
4. Abre otra vez **Developer Mode** y pon **Key Server** en **ON**.
5. Apunta la **IP** y la **Passphrase**. Deja la app abierta.

### 1.3 Conectar el ordenador con la TV

1. Registra la TV. Cambia **solo** `192.168.1.50` por la IP de tu TV. El puerto y el usuario `prisoner` son iguales en todas las TV LG:

   ```powershell
   npx.cmd ares-setup-device -a tv -i "host=192.168.1.50" -i "port=9922" -i "username=prisoner"
   ```

2. Pide la llave de acceso. Cuando pregunte, escribe la Passphrase respetando las mayúsculas:

   ```powershell
   npx.cmd ares-novacom --device tv --getkey
   ```

3. Comprueba la conexión:

   ```powershell
   npx.cmd ares-install --device tv --list
   ```

   Si no hay ningún error, está conectada. La lista puede salir vacía.

### 1.4 Renovar el modo desarrollador

Caduca, normalmente a las 50 horas, y entonces MyTv puede dejar de abrirse. En la TV, abre **Developer Mode**, mira el tiempo que queda en **Remain Session** y pulsa **Extend**.

---

## 2. Publicar el servicio de cuentas

El servicio guarda las cuentas de MyTv y la IPTV enlazada a cada una. Se publica en Cloudflare con un asistente que hace preguntas:

```powershell
npm.cmd run service:setup
```

### 2.1 La primera vez

1. **Cloudflare:** si se abre el navegador, entra y pulsa **Allow**.
2. **Claves de cifrado:** muestra `PEPPER` y `DATA_KEY` **una sola vez**. Guárdalas en tu gestor de contraseñas, cada una en su entrada. Copia todo lo que hay después de ` = `, incluido el `=` final. Después escribe `guardadas`.
3. **Clave API de Brevo:** pégala y pulsa **Intro**. No se ve nada mientras la pegas; es normal.
4. **Correo remitente:** el que verificaste en Brevo.
5. **Correos autorizados:** los que podrán crear una cuenta de MyTv, separados por comas:

   ```text
   uno@ejemplo.com,dos@ejemplo.com
   ```

6. Espera a **"Listo. El servicio está publicado."**

Si se corta a medias, repítelo. Si entonces muestra claves nuevas, sustituye las que habías guardado.

### 2.2 Autorizar o retirar un correo

Ejecuta otra vez el mismo comando:

1. Las claves deben aparecer como **"Ya existían. No se cambian."** Si muestra claves nuevas, pulsa **Ctrl+C** y averigua por qué antes de seguir.
2. En la clave de Brevo y en el remitente, pulsa **Intro** sin escribir nada.
3. En los correos autorizados, escribe **la lista completa**. Lo que escribas sustituye a la anterior; si pulsas **Intro** sin escribir nada, se queda como estaba.

No hace falta reinstalar MyTv. Retirar un correo impide crear una cuenta con él, pero no borra la que ya exista.

En [servicio-de-cuentas.md](./servicio-de-cuentas.md) está cómo hacerlo desde la web de Cloudflare, apagar y encender el servicio y eliminar una cuenta.

---

## 3. Crear los instaladores

El servicio tiene que estar publicado antes, porque su dirección va dentro de la app.

1. Comprueba que todo está bien:

   ```powershell
   npm.cmd test
   npm.cmd run typecheck
   npm.cmd run build
   ```

2. Crea los dos instaladores:

   ```powershell
   npm.cmd run package:webos
   npm.cmd run package:windows
   ```

Quedan en la carpeta `out`:

- TV: `com.mytv.app_1.0.0_all.ipk`
- Windows: `MyTv-Setup-<versión>.exe`

El de la TV termina con `Success`. Los avisos (*Warning*) sobre `requiredACG` y la versión de Node.js no impiden instalarla.

---

## 4. Instalar en la TV

Con la TV encendida y el modo desarrollador activo:

```powershell
npm.cmd run install:webos
```

Debe terminar con `Success`. MyTv aparece al final de la lista de aplicaciones de la TV. Si ya estaba, se instala encima y se conservan la sesión, los perfiles y los ajustes.

**Después ya no hace falta instalarla con cada versión**: MyTv se actualiza sola al abrirla con las versiones que publicas (ver [Actualizar MyTv](#actualizar-mytv)). Solo hay que repetir este apartado cuando el comando de publicar dice **"HAY QUE INSTALARLA A MANO"** y la TV avisa de que hay una versión que instalar desde el ordenador. Lo que se ve en la TV está en la [guía de la TV](./instalacion-lg-webos.md), "Cómo se actualiza MyTv".

**Para cerrar MyTv del todo**, pulsa **Atrás** en su pantalla principal. El botón **Inicio** solo la deja abierta por detrás. También puedes hacerlo desde el ordenador:

```powershell
npx.cmd ares-launch --device tv --close com.mytv.app
```

---

## 5. Instalar en Windows

> **Si vienes de una versión sin cuentas de MyTv**, la nueva borra el acceso a la IPTV guardado en ese ordenador. Ten a mano los datos antes de instalarla. Tu suscripción no cambia.

1. Cierra MyTv si está abierto.
2. Ejecuta el instalador, cambiando el número por el de tu versión:

   ```powershell
   .\out\MyTv-Setup-1.0.1.exe
   ```

3. Si sale un aviso azul de Windows, pulsa **Más información** y **Ejecutar de todas formas**. Aparece porque el instalador no está firmado.

---

## 6. Comprobar que todo funciona

Necesitas dos correos tuyos, los dos autorizados: **A**, tu cuenta principal, y **B**, para las pruebas. Como correo **sin** autorizar vale uno inventado: `prueba@example.com`.

Los números son los de las pruebas de [quickstart.md](../specs/004-mytv-profiles/quickstart.md), apartados 4 a 8.

### En Windows

| N.º | Qué haces | Qué debe salir |
|---|---|---|
| 4.1 | Actualizas un MyTv que ya tenía la IPTV conectada y lo abres | La pantalla que pide correo y contraseña |
| 4.2 | **Crear cuenta** con `prueba@example.com` | "Este correo no está autorizado para crear una cuenta" |
| 4.3 | **Entrar** con A, antes de crear su cuenta | "No existe ninguna cuenta con ese correo", y el correo sigue escrito |
| 4.4 | **Crear cuenta** con A y una contraseña de 5 caracteres | "La contraseña debe tener al menos 8 caracteres" |
| 4.4 | Lo mismo con dos contraseñas distintas | "Las contraseñas no coinciden" |
| 4.5 | **Crear cuenta** con A, con todo correcto | La pantalla para conectar la IPTV |
| 4.6 | Cierras MyTv y lo abres | Otra vez la pantalla de la IPTV, sin pedir la contraseña de MyTv |
| 4.7 | Escribes mal la contraseña de la IPTV, una sola vez | "Usuario o contraseña incorrectos" |
| 4.8 | La escribes bien y creas el primer perfil | Tu contenido. Desde la 4.5, menos de 4 minutos |

### En la TV

| N.º | Qué haces | Qué debe salir |
|---|---|---|
| 4.9 | **Crear cuenta** con A, que ya existe | "Ya existe una cuenta con ese correo" |
| 4.10 | **Entrar** con A usando el mando | "¿Quién está viendo?", sin pedir la IPTV, en menos de 2 minutos. Elige un perfil y pon un canal: debe verse y oírse |

### En los dos aparatos

| N.º | Qué haces | Qué debe salir |
|---|---|---|
| 4.11 | Abres y cierras MyTv 10 veces, reiniciando el aparato una vez. La TV se reinicia desenchufándola un minuto | Siempre "¿Quién está viendo?", en menos de 10 segundos y sin contraseñas |

### Bloqueo por contraseñas incorrectas (4.12)

Se hace con **B** para no bloquear tu cuenta principal:

1. En Windows, ve a **Ajustes**, pulsa **Cerrar sesión** y crea la cuenta con B.
2. En la pantalla de la IPTV, pulsa **Cerrar sesión**.
3. Intenta entrar con B y una contraseña equivocada, de al menos 8 caracteres, **5 veces**. Con menos, la app no la envía y no cuenta.
4. Entra con la contraseña **buena**. Debe salir "Demasiados intentos. Vuelve a probar dentro de … min."
5. Espera 15 minutos y vuelve a entrar con la buena. Ahora debe dejarte.
6. Cierra la sesión de B y entra con A. Deben volver tus perfiles, y tu contenido al elegir uno, sin pedirte la IPTV.

### Perfiles (apartado 5)

Los perfiles se gestionan en **Ajustes → Cambiar de perfil**, o en la pantalla que sale al abrir MyTv.

| N.º | Qué haces | Qué debe salir |
|---|---|---|
| 5.1 | Añades un perfil en Windows y abres MyTv en la TV | Los dos perfiles |
| 5.2 | Le cambias el nombre en la TV y abres MyTv en Windows | El nombre nuevo |
| 5.3 | Guardas un perfil sin nombre, y otro con un nombre que ya existe | Un aviso junto al campo en cada caso |
| 5.4 | Creas perfiles hasta tener 5, uno con un nombre de 20 letras | Desaparece **Añadir perfil**. El nombre largo no descoloca la pantalla |
| 5.5 | Eliminas un perfil en la TV y abres MyTv en Windows | Pide confirmación. En Windows ya no está |
| 5.6 | Dejas un solo perfil y lo editas | No aparece **Eliminar perfil** |
| 5.7 | En **Cambiar de perfil**, pulsas **Atrás** | Vuelves a Ajustes con el mismo perfil |
| 5.8 | Usas un perfil en la TV, sales con **Inicio**, lo eliminas desde Windows y vuelves a la TV | "Ese perfil ya no existe" y la elección de perfil |
| 5.9 | Sales sin cerrar (**Inicio** en la TV, minimizar en Windows) y vuelves a los 5 minutos; después, a los 35 | Sigues donde estabas; después, "¿Quién está viendo?" |

### Favoritos y Seguir viendo (apartado 6)

Cada perfil tiene los suyos, iguales en los dos aparatos. El otro aparato los recibe al abrir MyTv, al elegir perfil o al volver a la app.

| N.º | Qué haces | Qué debe salir |
|---|---|---|
| 6.1 | Añades una película a Favoritos en Windows, esperas 30 segundos y eliges el mismo perfil en la TV. Después, al revés con otra | La película está en Favoritos |
| 6.2 | La quitas en la TV, esperas 30 segundos y eliges el perfil en Windows | Ya no está |
| 6.3 | Dejas una película a medias en un aparato y la abres en el otro | Continúa casi en el mismo punto: menos de 30 segundos de diferencia |
| 6.4 | Ves un rato el episodio 2 de una serie en Windows y después el 3 en la TV | Una sola entrada de la serie en Seguir viendo, en el episodio 3 |
| 6.5 | Entras con otro perfil | No aparece nada del primero |
| 6.6 | Con el servicio sin conexión, abres MyTv, añades un favorito y ves una película | Un único aviso. Todo lo demás funciona |
| 6.7 | Sin conexión con el servicio, intentas crear un perfil | Explica que hace falta conexión y no lo crea |
| 6.8 | Recuperas el servicio, esperas 1 minuto con MyTv abierto y eliges el perfil en el otro aparato | El favorito de la 6.6 está ahí |

Para dejar el servicio sin conexión, desactiva su dirección `workers.dev` en la web de Cloudflare. Vuelve a activarla al terminar: mientras tanto, nadie puede entrar ni sincronizar.

### Gestionar la cuenta (apartado 7)

Todo está en **Ajustes**. Haz con **B** las pruebas que cambian la contraseña (de la 7.2 a la 7.7). Antes, conecta tu IPTV en B, crea un perfil y añade una película a Favoritos.

| N.º | Qué haces | Qué debe salir |
|---|---|---|
| 7.1 | Abres **Ajustes** en los dos aparatos | Correo, perfil, y usuario, servidor y caducidad de la IPTV. Ninguna contraseña |
| 7.10 | Cierras sesión en la TV y vuelves a entrar | Windows sigue dentro. En la TV todo está como antes, sin pedir la IPTV |
| 7.2 | **Cambiar de IPTV**: primero, con mal la contraseña de MyTv; después, con ella bien y la de la IPTV mal; después, **Atrás** | El motivo en cada caso. Al volver a Ajustes sigue la IPTV de siempre |
| 7.5 | **Cambiar contraseña** en Windows y abres MyTv en la TV | Windows sigue dentro. La TV explica que la contraseña ha cambiado y pide entrar |
| 7.6 | En la TV, **He olvidado mi contraseña**. Abres el correo en el móvil y pones otra | Entras con la nueva en menos de 5 minutos, con tu IPTV, tus perfiles y tus listas. Windows pide entrar |
| 7.7 | Vuelves a abrir el mismo enlace del correo | "El enlace ha caducado o ya se ha usado. Pide otro desde MyTv." |

Estas otras necesitan un proveedor apagado, caducado o con dos direcciones, así que se hacen en el ordenador de desarrollo con proveedores simulados ([quickstart.md](../specs/004-mytv-profiles/quickstart.md), apartado 7):

| N.º | Qué se prueba | Qué debe salir |
|---|---|---|
| 7.3 | Cambiar a otra dirección del mismo proveedor y responder **Sí** | Se conservan las listas. El otro aparato usa la nueva al abrirse |
| 7.4 | Cambiar a otra IPTV y responder **No**; después, volver a la anterior | Listas vacías; al volver, las de antes |
| 7.8 y 7.9 | La IPTV caduca y después se renueva | El motivo y el acceso con servidor y usuario escritos; una vez renovada, funciona sin escribir nada |
| 7.11 y 7.12 | El proveedor no responde y no hay contenido en el aparato | El acceso de la IPTV, sin pedir la contraseña de MyTv. **Atrás** vuelve a los perfiles y **Cerrar sesión** funciona |

### Avatar (apartado 8)

La imagen de un perfil se pone en Windows, al editarlo, y se ve en los dos aparatos. La TV la recibe al abrir MyTv. Prepara una foto apaisada (más ancha que alta) de menos de 5 MB.

| N.º | Qué haces | Qué debe salir |
|---|---|---|
| 8.1 | En Windows, **Elegir imagen** con la foto apaisada y **Guardar**. Después cierras y abres MyTv en la TV | La foto recortada por el centro, sin estirar, en los dos aparatos |
| 8.2 | En Windows, eliges un PDF, una imagen de más de 5 MB y un archivo de texto renombrado a `.jpg` | "Elige una imagen JPG, PNG o WebP de hasta 5 MB" las tres veces. La foto no cambia |
| 8.3 | Editas el mismo perfil en la TV | "El avatar se cambia desde el ordenador", sin botones de imagen |
| 8.4 | En Windows, **Quitar avatar** y **Guardar**. Después cierras y abres MyTv en la TV | La inicial del nombre en los dos aparatos |

Para ver el PDF en la ventana de elegir archivo, selecciona **Todos los archivos** junto a **Nombre**.

---

## Actualizar MyTv

Cuando cambie el código de la app, **publica la versión** para los dos aparatos a la vez, siguiendo [publicar-version.md](./publicar-version.md). En resumen:

1. Si ha cambiado el **servicio** (la carpeta `service`), publícalo antes. Este comando no hace preguntas ni cambia las claves ni los correos:

   ```powershell
   npm.cmd run service:deploy
   ```

2. Sube el número y publica:

   ```powershell
   npm.cmd version 1.3.0
   git push --follow-tags
   npm.cmd run publish:version
   ```

3. Lee el resumen y escribe `s` para publicar.

Windows y la TV la reciben solas la próxima vez que se abre MyTv. Tu sesión se conserva en los dos aparatos.

Si el resumen dice **"HAY QUE INSTALARLA A MANO"** para la TV, instálala después con el apartado 4: el comando deja el paquete en `out`.

Para **probar** un cambio en tu TV sin publicarlo, crea el paquete (apartado 3) e instálalo (apartado 4). Al publicar una versión mayor, la TV vuelve a actualizarse sola, o avisa si hay que instalarla a mano.

---

## Si algo falla

| Qué ocurre | Qué hacer |
|---|---|
| El ordenador no conecta con la TV | Comprueba que la TV está encendida, en la misma red y con **Dev Mode Status** y **Key Server** en **ON** |
| La IP de la TV ha cambiado | Ejecuta `npx.cmd ares-setup-device -m tv -i "host=NUEVA_IP"` y repite `--getkey` (apartado 1.3) |
| La Passphrase no funciona | Apaga y enciende **Key Server** y repite `--getkey` |
| MyTv ha desaparecido de la TV o no se abre | Ha podido caducar el modo desarrollador. Actívalo otra vez (1.2), repite `--getkey` (1.3) e instala de nuevo (4) |
| La TV dice que hay una versión que instalar desde el ordenador | Esa versión cambia algo que la TV no puede actualizar sola. Instálala con el apartado 4, con el paquete que dejó en `out` el comando de publicar. Si ya no lo tienes, créalo otra vez (apartado 3) desde el commit de esa versión |
| La TV dice "No se ha podido actualizar. Se abrirá la versión actual." | La TV sigue con la versión que tenía y no hay que hacer nada. Si se repite con cada versión, comprueba que `https://jose931.github.io/MyTv/tv/version.json` se abre y dice la última versión |
| Una versión publicada no llega a la TV | Cierra MyTv del todo (apartado 4) y ábrela: solo mira si hay versión nueva al abrirse. GitHub puede tardar 10 minutos en enseñarla. Más casos en [publicar-version.md](./publicar-version.md), "Si algo falla" |
| "Este correo no está autorizado para crear una cuenta" | Revisa la lista de correos autorizados (2.2). Es fácil dejar solo uno |
| "No se puede conectar con tu cuenta de MyTv. Los cambios se sincronizarán más tarde." | Es normal justo después de encender la TV, si aún no hay wifi. Pulsa **Aceptar** y sigue. Si sale con la TV encendida desde hace rato, comprueba la conexión a internet |
| "No se puede conectar con el servidor. Revisa la dirección." | Falla la conexión con la **IPTV**, no con tu cuenta. Reintenta. Si se repite, prueba en el otro aparato para saber si el problema es del proveedor |
| No recuerdas la contraseña de MyTv, o la cuenta está bloqueada | En la pantalla de acceso, pulsa **He olvidado mi contraseña**. El enlace del correo vale 1 hora y un solo uso, y levanta el bloqueo |
| El correo para cambiar la contraseña no llega | Mira en **spam**. MyTv no envía otro hasta que pasa 1 minuto |
| "No se ha podido enviar el correo. Inténtalo más tarde." | Brevo no lo ha aceptado. En Cloudflare, comprueba que el servicio tiene `BREVO_API_KEY` y `MAIL_FROM`. En Brevo, comprueba que el remitente está verificado y que no se bloquean las IP desconocidas |
| El asistente dice que falta `PEPPER` o `DATA_KEY` y ya hay cuentas | Recupera el valor de tu gestor de contraseñas y sigue las instrucciones que muestra. No generes otras claves: esas cuentas se quedarían sin acceso |

---

## Todos los comandos

| Para qué | Comando |
|---|---|
| Entrar en la carpeta del proyecto | `cd $HOME\src\myTv` |
| Registrar la TV | `npx.cmd ares-setup-device -a tv -i "host=IP" -i "port=9922" -i "username=prisoner"` |
| Cambiar la IP de la TV | `npx.cmd ares-setup-device -m tv -i "host=NUEVA_IP"` |
| Pedir la llave de la TV | `npx.cmd ares-novacom --device tv --getkey` |
| Ver las apps instaladas en la TV | `npx.cmd ares-install --device tv --list` |
| Cerrar MyTv en la TV | `npx.cmd ares-launch --device tv --close com.mytv.app` |
| Quitar MyTv de la TV (borra su sesión) | `npx.cmd ares-install --device tv --remove com.mytv.app` |
| Preparar el servicio o cambiar los correos | `npm.cmd run service:setup` |
| Publicar cambios del servicio | `npm.cmd run service:deploy` |
| Pasar las comprobaciones | `npm.cmd test`, `npm.cmd run typecheck` y `npm.cmd run build` |
| Crear el instalador de la TV | `npm.cmd run package:webos` |
| Instalar en la TV | `npm.cmd run install:webos` |
| Crear el instalador de Windows | `npm.cmd run package:windows` |
| Publicar una versión para Windows y la TV | `npm.cmd run publish:version` |
