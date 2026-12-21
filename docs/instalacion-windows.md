# Cómo instalar MyTv en Windows

🇬🇧 [English version](./en/windows-installation.md)

Esta guía te lleva paso a paso hasta tener MyTv funcionando en tu ordenador con Windows 10 u 11 (de 64 bits). No hace falta saber de informática. Lleva **menos de 5 minutos**.

---

## Antes de empezar

Necesitas:

- Un ordenador con **Windows 10 u 11** (64 bits) conectado a internet.
- El archivo de instalación **`MyTv-Setup-<versión>.exe`** (por ejemplo `MyTv-Setup-1.1.0.exe`). Se descarga de la página de versiones de MyTv, como se explica en el paso 1.
- Un **correo autorizado** para crear tu cuenta de MyTv. Pide a quien te ha dado MyTv que lo autorice.
- Los datos de tu cuenta de IPTV: la **dirección del servidor**, tu **usuario** y tu **contraseña** (te los da tu proveedor).

No necesitas permisos de administrador: MyTv se instala solo para tu usuario de Windows.

---

## Paso 1 – Descargar el instalador

1. Abre en tu navegador la página de versiones de MyTv: **<https://github.com/Jose931/MyTv/releases>**.
2. Busca la versión más reciente (la primera de la lista, marcada como **Latest**) y despliega **Assets** si hace falta.
3. Pulsa en **`MyTv-Setup-<versión>.exe`** para descargarlo. Se guardará en tu carpeta **Descargas**. (Los otros archivos, `.blockmap` y `latest.yml`, no hacen falta.)

---

## Paso 2 – Instalar MyTv

1. Haz **doble clic** sobre `MyTv-Setup-<versión>.exe`.
2. Es posible que Windows muestre una ventana azul que dice **"Windows protegió su PC"** (SmartScreen). Es normal: MyTv no está firmado digitalmente, y Windows avisa de esto con cualquier programa que no lo está. Para continuar:
   1. Pulsa **Más información**.
   2. Pulsa **Ejecutar de todas formas**.
3. **Idioma**: aparece una ventana pequeña, *Installer Language* (en inglés, porque todavía no has elegido idioma). Elige **Español** o **English** en el desplegable (viene el español marcado) y pulsa **OK**. El resto del instalador sale en el idioma elegido.
4. **Carpeta de instalación**: déjala como está (`C:\Users\<tú>\AppData\Local\Programs\MyTv`) y pulsa **Siguiente**. Si prefieres otra, pulsa **Examinar…**, elige la carpeta y después **Siguiente**.
   - No se puede instalar en carpetas protegidas de Windows, como `C:\Program Files`, porque haría falta ser administrador. Si eliges una, el instalador te avisa y puedes volver con **< Atrás** para elegir otra.
5. Espera unos segundos mientras se instala.
6. En la última pantalla deja marcada la casilla **Abrir MyTv** y pulsa **Terminar**. MyTv se abre.

El instalador crea un icono de **MyTv** (un televisor azul con un botón de reproducir amarillo) en el **escritorio** y en el **menú Inicio**.

---

## Paso 3 – Abrir MyTv

La primera vez se abre solo, si dejaste marcada la casilla. Después, puedes abrirlo desde:

- el **escritorio** (icono de MyTv), o
- el **menú Inicio**: pulsa la tecla **Windows**, escribe `MyTv` y pulsa **Intro**.

### La primera vez

1. **Crea tu cuenta de MyTv**: pulsa **Crear cuenta**, escribe tu correo autorizado y una contraseña de al menos 8 caracteres, dos veces. Es una contraseña nueva, distinta de la de tu IPTV.
   - Si ya tienes cuenta, por ejemplo porque usas MyTv en la TV, escribe tu correo y tu contraseña, pulsa **Entrar** y elige tu perfil en **"¿Quién está viendo?"**. No hace falta nada más.
2. **Conecta tu IPTV**: escribe el **servidor**, el **usuario** y la **contraseña** de tu proveedor, y pulsa **Entrar**. Solo se hace una vez: en los demás aparatos basta con entrar en tu cuenta de MyTv.
3. **Crea tu primer perfil**: escribe un nombre y, si quieres, elige una imagen. Puedes tener hasta 5 perfiles, cada uno con sus Favoritos y su Seguir viendo. Los demás se añaden en **Ajustes → Cambiar de perfil**.

MyTv descargará el contenido (puede tardar un par de minutos la primera vez). Las siguientes veces solo tendrás que elegir tu perfil en **"¿Quién está viendo?"**.

---

## Cómo se maneja

- **Ratón**: pasa por encima de lo que quieras para resaltarlo y haz clic para elegirlo. La **rueda** desplaza la página poco a poco y, en las filas de carátulas, las flechas **‹ ›** pasan a las siguientes. Arriba a la izquierda hay un botón **← Atrás** en todas las pantallas (menos en el inicio).
- **Teclado**: las **flechas** mueven la selección, **Intro** elige, **Esc** vuelve atrás y la **barra espaciadora** pausa o reanuda el vídeo. Si acabas de usar el ratón, la primera flecha solo te enseña dónde está la selección; las siguientes la mueven.
- **Pantalla completa**: pulsa el botón de **maximizar** de la ventana. Para quitarla, pulsa **Esc** en el inicio o **Windows + ↓**. MyTv se acuerda: si lo cierras a pantalla completa, se vuelve a abrir así.
- **Cambiar de perfil**: pulsa el recuadro con la imagen de tu perfil, arriba a la izquierda en el inicio.
- Dentro de un vídeo, mueve el ratón o pulsa cualquier tecla para ver los controles (retroceder 10 s, pausa, avanzar 10 s, audio y subtítulos).
- Para salir de una película o de un capítulo, **Esc** o **← Atrás** preguntan antes: el vídeo se pausa y MyTv te dice en qué minuto vas. Elige **Parar** para salir o **Cancelar** para seguir viendo. En los canales en directo se sale sin preguntar.

---

## Actualizar MyTv

**MyTv se actualiza sola.** No tienes que descargar nada. Cada vez que la abres, comprueba si hay una versión nueva:

- **Si no hay versión nueva**, no ves nada: se abre como siempre.
- **Si la hay**, aparece la pantalla **"Actualizando a la versión X…"** con una barra de progreso. Al terminar, MyTv se cierra y se vuelve a abrir sola con la versión nueva, sin ventanas del instalador. Suele llevar menos de 3 minutos. Si no se reabre sola, basta con abrirla tú desde el escritorio o el menú Inicio.
- Si no quieres esperar, pulsa **Omitir** (o la tecla **Esc**). MyTv se abre con la versión que ya tienes y lo vuelve a intentar la próxima vez que la abras.
- **Si no hay internet**, o la comprobación tarda más de 10 segundos, MyTv se abre con la versión que tienes, sin avisos.
- **Si la actualización falla**, verás el aviso **"No se ha podido actualizar. Se abrirá la versión actual."** Pulsa **Aceptar** y sigue usando MyTv normalmente. Lo intentará de nuevo la próxima vez.

Tu cuenta, **Favoritos**, **Seguir viendo** y tus preferencias se conservan al actualizar.

> **Al pasar a la versión que pregunta antes de salir de un vídeo**, actualiza **los dos aparatos**, el ordenador y la TV ([cómo actualizar la TV](./instalacion-lg-webos.md)). Si en uno sigue la versión anterior y ves allí un título, se borra el audio y los subtítulos que habías elegido para él. Después, en cada aparato, pulsa **Ajustes → Actualizar contenido**: así tendrás antes el botón **Saltar introducción**.

> **Si vienes de una versión sin cuentas de MyTv** (se abría directamente con los datos de la IPTV), esta vez es distinto: hay que crear la cuenta y **volver a escribir los datos de la IPTV una vez**. Tenlos a mano. Los Favoritos y Seguir viendo de esa versión no se conservan. Tu suscripción no cambia.

Para saber qué versión tienes, entra en **Ajustes**: abajo aparece **Versión 1.1.0** (o la que sea).

Si prefieres actualizar a mano, descarga el instalador nuevo como en el paso 1 y ejecútalo igual que en el paso 2: se instala encima, con el mismo resultado.

---

## Desinstalar MyTv

1. Pulsa la tecla **Windows**, escribe **Aplicaciones instaladas** y pulsa **Intro**.
2. Busca **MyTv**, pulsa los tres puntos que hay a su derecha y elige **Desinstalar**.
3. El desinstalador pregunta **"¿Borrar también tus datos (cuenta, Mi lista, Seguir viendo y preferencias)?"**:
   - **No** (viene marcado): se quita MyTv pero se guardan tus datos. Si la vuelves a instalar, sigues con la sesión iniciada y todo como lo dejaste.
   - **Sí**: se quita MyTv y también todos los datos guardados **en ese ordenador**.

En los dos casos, tu cuenta de MyTv sigue existiendo, con tus perfiles, tus Favoritos y tu Seguir viendo. Los recuperas al volver a entrar en ella.

---

## Problemas frecuentes

| Problema | Solución |
|----------|----------|
| Windows no me deja ejecutar el instalador | Sigue el punto 2 del paso 2: **Más información** → **Ejecutar de todas formas**. |
| El instalador dice que no se puede instalar en la carpeta que elegí | Es una carpeta protegida de Windows. Pulsa **< Atrás** y elige otra, o deja la propuesta. |
| Sale "No se ha podido actualizar. Se abrirá la versión actual." | No pasa nada: pulsa **Aceptar** y usa MyTv. Se vuelve a intentar al abrirla de nuevo. Si lo ves siempre, descarga el instalador nuevo del paso 1 e instálalo encima. |
| Tras una actualización, MyTv no se abre sola | Ábrela tú desde el escritorio o el menú Inicio. Si aun así no se abre, descarga el instalador del paso 1 y ejecútalo encima: la deja como nueva y conserva tus datos. |
| No hay imagen al reproducir | Cierra MyTv y vuelve a abrirlo. Si sigue igual, reinstálalo con el archivo del paso 1. |
| "Este correo no está autorizado para crear una cuenta" | Pide a quien te ha dado MyTv que autorice tu correo, y comprueba que lo has escrito bien. |
| No recuerdo la contraseña de MyTv | En la pantalla de acceso pulsa **He olvidado mi contraseña**. Te llegará un correo con un enlace que vale 1 hora. Si no lo ves, mira en **spam**. |
| "No se puede conectar con tu cuenta de MyTv. Los cambios se sincronizarán más tarde." | Pulsa **Aceptar** y sigue: puedes ver tu IPTV con normalidad. Puede pasar durante los partidos de fútbol, por los bloqueos de las operadoras. |
| "No hay conexión a internet" | Comprueba que el ordenador está conectado a internet y pulsa **Reintentar**. |
| "El servidor del proveedor no responde" | El proveedor puede estar caído. Espera un poco y pulsa **Reintentar**. |
| "Usuario o contraseña incorrectos" | Revisa los datos que te dio tu proveedor (¡respeta mayúsculas y minúsculas!). |
| Algo falló y quiero saber qué | En **Ajustes → Registro de errores** (o en el enlace "Registro de errores" de la pantalla de acceso) verás los últimos errores con fecha y hora. |
