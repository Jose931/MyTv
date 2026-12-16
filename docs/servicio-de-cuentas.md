# El servicio de cuentas de MyTv: prepararlo y cuidarlo

Guía para **el responsable de MyTv**. No hace falta saber de informática.

El servicio de cuentas es un pequeño programa en internet que guarda las cuentas de MyTv, la IPTV enlazada a cada una, los perfiles, los Favoritos y Seguir viendo. Gracias a él, la TV y el ordenador muestran lo mismo. El vídeo no pasa por él: va directo de tu proveedor a tu aparato.

Usa dos páginas, las dos en su plan gratuito:

- **Cloudflare**, donde vive el servicio.
- **Brevo**, que envía el correo para quien olvida su contraseña.

| Qué quieres hacer | Apartado |
|---|---|
| Prepararlo por primera vez (unos 30 minutos) | [1](#1-crear-la-cuenta-de-cloudflare), [2](#2-preparar-brevo), [3](#3-ejecutar-el-asistente) y [4](#4-comprobar-que-funciona) |
| Dejar que otra persona cree su cuenta, o impedirlo | [5](#5-autorizar-o-retirar-un-correo) |
| Apagar el servicio un rato y volver a encenderlo | [6](#6-desactivar-y-activar-el-servicio) |
| Borrar la cuenta de alguien | [7](#7-eliminar-una-cuenta) |
| Saber por qué falla cuando hay fútbol | [8](#8-qué-pasa-durante-los-partidos) |

---

## Antes de empezar

Necesitas:

- Un ordenador con Windows y **Node.js** instalado. Se descarga de <https://nodejs.org>: elige la versión **LTS** y acepta todo lo que propone.
- La carpeta del proyecto MyTv en ese ordenador. En esta guía es `src\myTv`, dentro de tu carpeta de usuario. Si la tienes en otro sitio, cambia la ruta.
- Un correo tuyo, que aparecerá como remitente de los mensajes.
- Un **gestor de contraseñas**, por ejemplo el del navegador. Guardarás en él dos claves que solo se muestran una vez.

Las páginas de Cloudflare y Brevo pueden salir en inglés y cambian de vez en cuando. Si un botón no se llama exactamente igual, busca el más parecido.

> **Nunca** pegues en un chat o en un correo, ni guardes en la carpeta del proyecto, la clave de Brevo ni las claves `PEPPER` y `DATA_KEY`. El proyecto es público.

---

## 1. Crear la cuenta de Cloudflare

1. Entra en <https://dash.cloudflare.com/sign-up>.
2. Escribe tu correo y una contraseña, y crea la cuenta.
3. Abre el correo que te envía Cloudflare y pulsa el enlace para confirmarlo.

Si te ofrece un plan de pago o añadir una página web, sáltatelo: no hace falta. No tienes que crear nada más, porque lo hace el asistente del apartado 3.

---

## 2. Preparar Brevo

### 2.1 Crear la cuenta

1. Entra en <https://www.brevo.com> y crea una cuenta con el **plan gratuito**.
2. Confirma tu correo y rellena los datos que pida.

### 2.2 Verificar el remitente

Es el correo desde el que se envían los mensajes de MyTv.

1. Abre **Settings** (Configuración) y entra en **Senders, Domains, IPs** (Remitentes).
2. Si tu correo ya sale en la lista como verificado, no hagas nada más.
3. Si no sale, pulsa **Add a sender** (Añadir remitente). Como nombre pon `MyTv` y, debajo, tu correo.
4. Brevo te envía un código a ese correo. Escríbelo en la página.

### 2.3 Permitir que el servicio use Brevo

Brevo puede rechazar las peticiones que llegan desde direcciones de internet (IP) que no conoce. Las del servicio cambian continuamente, así que hay que quitar ese bloqueo:

1. En **Settings**, entra en **Security → Authorized IPs** (Seguridad → IP autorizadas).
2. Busca la fila de las **claves API** (*API keys*).
3. Si está activado, pulsa **Deactivate for API** (Desactivar) y confirma. Si ya está desactivado, déjalo así.

Si te lo saltas, el correo para cambiar la contraseña puede no llegar nunca.

### 2.4 Crear la clave

1. En **Settings**, entra en **SMTP & API → API Keys**.
2. Pulsa **Generate API key** (Generar una clave API) y ponle el nombre `MyTv`.
3. Copia la clave, que empieza por `xkeysib-`, y guárdala en tu gestor de contraseñas. No se puede volver a ver.

---

## 3. Ejecutar el asistente

El asistente crea la base de datos, guarda las claves y publica el servicio. Puedes pararlo con **Ctrl+C** y repetirlo cuando quieras.

1. Pulsa la tecla **Windows**, escribe `PowerShell` y pulsa **Intro**.
2. Entra en la carpeta del proyecto:

   ```powershell
   cd $HOME\src\myTv
   ```

3. Solo la primera vez, instala lo que necesita el proyecto. Tarda unos minutos:

   ```powershell
   npm.cmd install
   ```

4. Ejecuta el asistente:

   ```powershell
   npm.cmd run service:setup
   ```

5. Responde a lo que pide:

| Paso | Qué haces |
|---|---|
| 1. Cuenta de Cloudflare | Se abre el navegador. Entra con tu cuenta y pulsa **Allow** (Permitir). Si ya habías entrado en ese ordenador, no pregunta nada |
| 2. Base de datos | Nada. Espera |
| 3. Claves de cifrado | Muestra `PEPPER` y `DATA_KEY` **una sola vez**. Sigue las instrucciones de abajo |
| 4. Correo de recuperación | Pega la clave de Brevo y pulsa **Intro**. **No se ve nada al pegarla**; es normal. Después, escribe el correo remitente que verificaste |
| 5. Correos autorizados | Los correos que podrán crear una cuenta, separados por comas: `uno@ejemplo.com,dos@ejemplo.com`. Incluye el tuyo |
| 6. Publicar | Espera. La primera vez puede pedirte un nombre para tu dirección de `workers.dev`: escribe uno corto, sin espacios, que no diga quién eres |
| 7. Dirección del servicio | Nada. La guarda en tu ordenador para cuando crees las apps |

Termina con **"Listo. El servicio está publicado."**

### Guardar la copia de las claves

`PEPPER` y `DATA_KEY` protegen las contraseñas y los datos de la IPTV. Si se pierden, todo el mundo tendrá que cambiar su contraseña y volver a conectar su IPTV.

1. En tu gestor de contraseñas, crea una entrada llamada `MyTv PEPPER` y otra llamada `MyTv DATA_KEY`.
2. En cada una, pega todo lo que hay después de ` = `, incluido el signo `=` del final.
3. Cuando las tengas guardadas, escribe `guardadas` en el asistente y pulsa **Intro**.

Si el asistente se corta y al repetirlo muestra claves **nuevas**, sustituye las que habías guardado.

---

## 4. Comprobar que funciona

1. Crea e instala las apps: [puesta-en-marcha.md](./puesta-en-marcha.md), apartados 3 a 5. Tiene que ser **después** de publicar el servicio, porque su dirección va dentro de ellas.
2. Abre MyTv y pulsa **Crear cuenta**. Usa uno de los correos autorizados.
3. Debe aparecer **"Conecta tu IPTV"**.
4. Para probar el correo, pulsa **Cerrar sesión**, después **He olvidado mi contraseña**, y sigue los pasos. Mira también en la carpeta de **spam**.

---

## 5. Autorizar o retirar un correo

Solo pueden crear una cuenta los correos de una lista, que se llama `ALLOWED_EMAILS`. Se cambia en la web de Cloudflare:

1. Entra en <https://dash.cloudflare.com>.
2. En el menú de la izquierda, abre **Workers & Pages** y pulsa **mytv-cuentas**.
3. Abre **Settings** (Configuración) y busca **Variables and Secrets** (Variables y secretos).
4. Edita **`ALLOWED_EMAILS`**:
   - **Para autorizar** un correo, añade una coma y el correo al final.
   - **Para retirarlo**, borra el correo y su coma.
5. Pulsa **Deploy** (Implementar) para guardar.

Así quedaría con dos correos:

```text
uno@ejemplo.com,dos@ejemplo.com
```

El cambio vale en menos de un minuto. No hay que reinstalar MyTv.

- No toques las demás variables. Sobre todo, no borres `PEPPER` ni `DATA_KEY`.
- Retirar un correo impide **crear** una cuenta con él. Si la cuenta ya existe, sigue funcionando: para quitarla, ve al [apartado 7](#7-eliminar-una-cuenta).

**Otra forma, desde el ordenador:** repite `npm.cmd run service:setup`. Pulsa **Intro** sin escribir nada en la clave de Brevo y en el remitente. En los correos autorizados, escribe la lista **completa**, porque sustituye a la anterior.

---

## 6. Desactivar y activar el servicio

Sirve para comprobar que MyTv funciona sin él, o para cerrarlo una temporada. No se borra nada.

1. Entra en <https://dash.cloudflare.com>, abre **Workers & Pages** y pulsa **mytv-cuentas**.
2. Abre la pestaña **Domains** (Dominios). Si no la ves, abre **Settings** y busca **Domains & Routes** (Dominios y rutas).
3. En la línea de **workers.dev**, pulsa **Disable** (Desactivar) y confirma.

Para encenderlo otra vez, pulsa **Enable** (Activar) en el mismo sitio. Espera un minuto antes de probar.

Mientras está desactivado:

- Quien ya había entrado **puede seguir viendo** la IPTV, y sus Favoritos y Seguir viendo se sincronizan al volver.
- Nadie puede entrar en un aparato nuevo, crear una cuenta, cambiar la contraseña ni editar perfiles.

Publicar el servicio (`service:setup` o `service:deploy`) también lo vuelve a activar.

---

## 7. Eliminar una cuenta

> **No se puede deshacer.** Se borran la cuenta, la IPTV enlazada, los perfiles, los Favoritos y Seguir viendo. La suscripción con el proveedor de IPTV no cambia.

1. Retira antes el correo de la lista ([apartado 5](#5-autorizar-o-retirar-un-correo)). Si no, esa persona podría volver a crear la cuenta.
2. En <https://dash.cloudflare.com>, abre **Storage & databases → D1 SQL database** (Almacenamiento y bases de datos) y pulsa **mytv-cuentas**.
3. Abre **Console** (Consola).
4. Comprueba primero que el correo está bien escrito. Pega esta línea, cambia el correo, en minúsculas y entre las comillas, y pulsa **Execute** (Ejecutar):

   ```sql
   SELECT email FROM accounts WHERE email = 'correo@ejemplo.com';
   ```

   Debe salir una sola línea, con ese correo. Si no sale ninguna, revisa cómo lo has escrito.

5. Borra la cuenta con esta otra línea y el mismo correo:

   ```sql
   DELETE FROM accounts WHERE email = 'correo@ejemplo.com';
   ```

   **No quites nunca la parte `WHERE email = …`**: sin ella se borrarían las cuentas de todos.

6. Repite la línea del punto 4. Ya no debe salir nada.

En los aparatos de esa persona, MyTv dirá "La contraseña de tu cuenta ha cambiado. Vuelve a entrar." y volverá a la pantalla de acceso.

---

## 8. Qué pasa durante los partidos

En España, las operadoras bloquean algunas direcciones de Cloudflare durante los partidos de LaLiga. El bloqueo no va contra MyTv, pero puede afectarle. Si ocurre:

- En los aparatos donde ya habías entrado, sale **"No se puede conectar con tu cuenta de MyTv. Los cambios se sincronizarán más tarde."** Pulsa **Aceptar** y sigue: la IPTV funciona, y los cambios se envían cuando acaba el bloqueo.
- No se puede entrar en un aparato nuevo, crear una cuenta, cambiar la contraseña ni editar perfiles hasta que termine.

No hay que tocar nada: espera a que acabe el partido. Para saber si es eso, conecta el ordenador a internet con el móvil, si es de otra operadora. Si así funciona, es el bloqueo.

---

## 9. Si algo falla

| Qué ocurre | Qué hacer |
|---|---|
| PowerShell dice que la ejecución de scripts está deshabilitada | Escribe `npm.cmd` en lugar de `npm` |
| El asistente dice "Faltan las dependencias" | Ejecuta `npm.cmd install` en la carpeta del proyecto y repite |
| El asistente dice que falta `PEPPER` o `DATA_KEY` y ya hay cuentas | Recupera el valor de tu gestor de contraseñas y sigue las instrucciones que muestra. No generes otras claves |
| "Este correo no está autorizado para crear una cuenta" | Revisa la lista del [apartado 5](#5-autorizar-o-retirar-un-correo): los correos van completos y separados por comas |
| "No se ha podido enviar el correo. Inténtalo más tarde." | En Brevo, comprueba que el remitente está verificado (2.2) y que el bloqueo de direcciones está desactivado (2.3) |
| El correo no llega, pero la app dice que lo ha enviado | Mira en **spam**. Espera al menos 1 minuto antes de pedir otro |
| "No se puede conectar con tu cuenta de MyTv" a todas horas | Comprueba que el servicio está activado ([apartado 6](#6-desactivar-y-activar-el-servicio)). Con el plan gratuito también puede haberse alcanzado el límite del día; se recupera solo al día siguiente y no cuesta dinero |

No uses la misma carpeta del proyecto con **otra** cuenta de Cloudflare: el asistente cambiaría la dirección guardada, y las apps que crearas después ya no encontrarían las cuentas de siempre.
