# Cómo instalar MyTv en una TV LG (webOS)

Esta guía explica paso a paso cómo instalar MyTv en un televisor LG sin pasar por la tienda de LG. Para eso se usa el **modo desarrollador**, un modo que LG ofrece gratis para instalar apps propias.

---

## Antes de empezar

Necesitas:

- Tu **TV LG** con webOS (casi todas las LG Smart TV desde 2014), conectada a internet.
- Tu **ordenador con Windows**, conectado a la **misma red** (el mismo router o wifi) que la TV.
- Una **cuenta de MyTv**, o un **correo autorizado** para crearla. Pide a quien te ha dado MyTv que lo autorice.
- Los datos de tu IPTV (servidor, usuario y contraseña), solo si aún no la has conectado a tu cuenta de MyTv.
- Unos **45 minutos** la primera vez. Después, MyTv se actualiza sola. Solo alguna versión hay que instalarla otra vez desde el ordenador, y eso lleva un par de minutos.

### Algo importante sobre el modo desarrollador

LG activa el modo desarrollador durante un tiempo limitado (normalmente **50 horas**). Cuando ese tiempo se agota, la TV sale del modo desarrollador y **MyTv puede dejar de abrirse o desaparecer de la TV**.

Para evitarlo, basta con **renovarlo** de vez en cuando (ver el apartado *"Renovar el modo desarrollador"* al final). No cuesta nada y lleva un minuto.

---

## Paso 1 – Crear una cuenta de desarrollador de LG (en el ordenador)

1. Entra en <https://webostv.developer.lge.com>.
2. Pulsa **Sign In** (arriba a la derecha) y después **Create Account**.
3. Rellena el formulario y confirma tu correo electrónico.

Apunta el usuario (tu correo) y la contraseña: los necesitarás en la TV.

---

## Paso 2 – Activar el modo desarrollador (en la TV)

1. En la TV, abre la tienda de LG (**LG Content Store** o **Apps**).
2. Busca **Developer Mode** e instálala. Es una app oficial de LG y es gratuita.
3. Abre **Developer Mode** e inicia sesión con la cuenta del paso 1.
4. Activa **Dev Mode Status** (ponlo en *ON*). La TV te pedirá reiniciarse: acepta.
5. Cuando vuelva a encenderse, abre otra vez **Developer Mode**. Ahora verás:
   - **Remain Session**: el tiempo que le queda al modo desarrollador.
   - La **IP** de la TV (algo como `192.168.1.50`). **Apúntala.**
   - **Key Server**: actívalo (*ON*). Lo necesitarás en el paso 4.

Deja la app **Developer Mode** abierta en la TV mientras haces los pasos siguientes.

---

## Paso 3 – Preparar el ordenador (una sola vez)

LG ofrece un programa gratuito para enviar apps a la TV desde el ordenador. Se maneja escribiendo órdenes en una ventana de texto. Solo tendrás que copiar y pegar.

1. Instala **Node.js** (lo necesita el programa de LG):
   - Entra en <https://nodejs.org> y descarga la versión marcada como **LTS**.
   - Ejecuta el instalador y pulsa *Siguiente* en todas las pantallas.
2. Abre la ventana de órdenes:
   - Pulsa la tecla **Windows**, escribe `PowerShell` y pulsa **Intro**.
3. Copia y pega esta orden, y pulsa **Intro**:

   ```powershell
   npm install -g @webos-tools/cli
   ```

   Espera a que termine (puede tardar un minuto).
4. Comprueba que se ha instalado bien:

   ```powershell
   ares -V
   ```

   Si aparece un número de versión, todo está bien.

---

## Paso 4 – Conectar el ordenador con la TV (una sola vez)

1. En PowerShell, registra tu TV. **Cambia `192.168.1.50` por la IP que apuntaste en el paso 2**:

   ```powershell
   ares-setup-device -a tv -i "host=192.168.1.50" -i "port=9922" -i "username=prisoner"
   ```

   (`tv` es el nombre que le damos a tu televisor; `prisoner` es el usuario que LG usa en todas las TV en modo desarrollador.)

2. Descarga la llave de acceso de la TV:

   ```powershell
   ares-novacom --device tv --getkey
   ```

   Te pedirá una **passphrase**: es el código que aparece en la pantalla de la app **Developer Mode** de la TV. Escríbelo tal cual (respetando mayúsculas) y pulsa **Intro**.

3. Comprueba la conexión:

   ```powershell
   ares-install --device tv --list
   ```

   Si aparece una lista (aunque esté vacía) y no un error, el ordenador ya habla con tu TV.

---

## Paso 5 – Instalar MyTv

1. Guarda el archivo de instalación de MyTv, **`com.mytv.app_1.0.0_all.ipk`**, en tu carpeta **Descargas**. Se llama siempre así, también en las versiones nuevas: si ya tenías uno, sustitúyelo.
2. En PowerShell (copia y pega la orden entera y pulsa **Intro**; `tv` es el nombre que le diste a tu televisor en el paso 4):

   ```powershell
   ares-install --device tv "$HOME\Downloads\com.mytv.app_1.0.0_all.ipk"
   ```

   Si todo va bien, termina con el mensaje `Success`.
3. Cuando termine, en la TV pulsa el botón **Inicio** del mando: MyTv aparecerá al final de la lista de apps.

**Si ya tenías MyTv en la TV**, instálala igual, encima de la que tienes: se conservan tu sesión, tus perfiles y tus ajustes. A partir de esta instalación, MyTv **se actualiza sola** al abrirla (ver *"Cómo se actualiza MyTv"*). Solo tendrás que repetir este paso cuando la propia TV te lo pida.

> **Al pasar a la versión que pregunta antes de salir de un vídeo**, actualiza **los dos aparatos**: la TV con este paso y [MyTv para Windows](./instalacion-windows.md), que se actualiza sola al abrirla. Si en uno sigue la versión anterior y ves allí un título, se borra el audio y los subtítulos que habías elegido para él. Después, en cada aparato, pulsa **Ajustes → Actualizar contenido**: así tendrás antes el botón **Saltar introducción**.

> **Si vienes de una versión sin cuentas de MyTv** (se abría directamente con los datos de la IPTV), al abrir la nueva hay que entrar en tu cuenta de MyTv y, si todavía no tiene la IPTV conectada, **volver a escribir sus datos una vez**. Los Favoritos y Seguir viendo de esa versión no se conservan. Tu suscripción no cambia.

---

## Paso 6 – Entrar por primera vez

**Lo más cómodo es crear la cuenta en el ordenador**, con [MyTv para Windows](./instalacion-windows.md), y conectar allí la IPTV. Después, en la TV:

1. Abre MyTv y escribe con el mando el **correo** y la **contraseña** de tu cuenta de MyTv.
2. Pulsa **Entrar**. No hay que escribir los datos de la IPTV.
3. En **"¿Quién está viendo?"**, elige tu perfil. La primera vez, el contenido puede tardar un par de minutos en descargarse.

**Si solo usas la TV**, también puedes hacerlo todo con el mando: pulsa **Crear cuenta**, escribe un correo autorizado y una contraseña nueva de al menos 8 caracteres, conecta tu IPTV con los datos del proveedor y crea tu primer perfil.

Las siguientes veces solo tendrás que elegir el perfil. La imagen de los perfiles se cambia desde el ordenador.

---

## Cómo se actualiza MyTv

Cada vez que abres MyTv, la TV mira si hay una versión nueva. Si la hay:

1. Verás una pantalla con el texto **"Actualizando a la versión …"**, una barra y el porcentaje descargado. Suele tardar unos segundos.
2. Al terminar, MyTv se abre ya con la versión nueva. Tus datos se conservan.

Si tienes prisa, pulsa **Atrás** en el mando mientras se descarga: MyTv se abre con la versión que tenías, y la nueva se descargará la próxima vez que la abras.

Si no hay internet, o la página de las versiones no contesta, MyTv se abre igual, con la versión que tienes.

MyTv también mira si hay novedades cuando vuelves a ella después de **más de 30 minutos** en otra app: en ese caso vuelve a empezar, como si la abrieras de nuevo.

Para saber qué versión tienes, abre **Ajustes**: aparece abajo, como **"Versión …"**.

### Si sale "No se ha podido actualizar. Se abrirá la versión actual."

La versión nueva no se ha podido descargar entera o no ha arrancado bien. Pulsa **Aceptar** y sigue usando MyTv: se queda con la versión que tenías, que funciona como siempre. No tienes que hacer nada. Cuando se publique la siguiente versión, MyTv la descargará sola.

### Cuando hay que instalarla desde el ordenador

Algunas versiones cambian una parte de MyTv que la TV no puede actualizar sola. Entonces, al abrir MyTv, verás este aviso:

> Hay una versión nueva de MyTv, la …, que hay que instalar desde el ordenador. Mientras tanto, puedes seguir usando esta.

Pulsa **Aceptar** (o **Atrás**) y sigue usando MyTv con normalidad. El aviso no vuelve a salir para esa versión, pero mientras no la instales, en **Ajustes**, debajo de la versión, verás:

> La versión … está pendiente de instalar desde el ordenador.

Para instalarla:

1. En la TV, abre la app **Developer Mode** y comprueba que **Dev Mode Status** sigue en *ON* y que a **Remain Session** le queda tiempo. Si no es así, sigue primero *"Si se te pasó y MyTv ya no aparece"*.
2. Pide el archivo nuevo a quien te ha dado MyTv y guárdalo en **Descargas**, sustituyendo el anterior.
3. Repite el punto 2 del paso 5 en el ordenador. Si da un error de conexión, la IP de la TV puede haber cambiado: repite el paso 4.
4. Abre MyTv en la TV. En **Ajustes** aparece la versión nueva y ya no sale la línea de pendiente. Tu sesión, tus perfiles y tus ajustes se conservan.

Después de esta instalación, MyTv vuelve a actualizarse sola.

---

## Renovar el modo desarrollador

Hazlo cada pocos días (por ejemplo, una vez por semana si ves poco la TV, o cada 2 días si la usas mucho):

1. En la TV, abre la app **Developer Mode**.
2. Mira **Remain Session** y pulsa **Extend**. El contador vuelve al máximo.

No hace falta el ordenador para esto.

### Si se te pasó y MyTv ya no aparece

1. Abre **Developer Mode** en la TV y vuelve a activar **Dev Mode Status** (paso 2).
2. Activa **Key Server** y repite el punto 2 del paso 4 (la llave puede haber cambiado).
3. Vuelve a instalar MyTv (paso 5).

Tu suscripción de IPTV no se ve afectada. Como mucho, tendrás que volver a entrar en tu cuenta de MyTv, y allí seguirán tu IPTV, tus perfiles y tus listas.

---

## Problemas frecuentes

| Problema | Solución |
|----------|----------|
| `npm` no se reconoce como orden | Cierra PowerShell y ábrelo de nuevo después de instalar Node.js. Si sigue igual, reinicia el ordenador. |
| `ares` no se reconoce como orden | Repite la orden del paso 3.3 y cierra y vuelve a abrir PowerShell. |
| Error de conexión en el paso 4 | Comprueba que la TV y el ordenador están en la misma red, que la IP es la que muestra **Developer Mode** y que la app **Developer Mode** está abierta en la TV con **Key Server** en *ON*. |
| La passphrase no funciona | Pulsa en la TV el botón para generar una nueva (o desactiva y activa **Key Server**) y vuelve a lanzar el punto 2 del paso 4. |
| La IP de la TV ha cambiado | El router puede cambiarla al reiniciar. Mira la nueva IP en **Developer Mode** y repite el paso 4 completo. |
| "Este correo no está autorizado para crear una cuenta" | Pide a quien te ha dado MyTv que autorice tu correo, y comprueba que lo has escrito bien. |
| No recuerdo la contraseña de MyTv | En la pantalla de acceso pulsa **He olvidado mi contraseña** y abre en el móvil o en el ordenador el enlace del correo. Vale 1 hora. Si no lo ves, mira en **spam**. |
| "No se ha podido actualizar. Se abrirá la versión actual." | Pulsa **Aceptar** y sigue usando MyTv: se queda con la versión que tenías. La siguiente versión se descargará sola. Si te pasa con cada versión nueva, avisa a quien te ha dado MyTv. |
| Hay una versión nueva y a mi TV no llega | MyTv solo la busca al abrirse. Ciérrala del todo y vuelve a abrirla, con la TV conectada a internet. Mira en **Ajustes** si dice que está **pendiente de instalar desde el ordenador**: esa no llega sola; instálala siguiendo *"Cuando hay que instalarla desde el ordenador"*. Si antes salió *"No se ha podido actualizar"*, esa versión ya no se vuelve a intentar: espera a la siguiente o instala el archivo nuevo desde el ordenador (paso 5). |
| "No se puede conectar con tu cuenta de MyTv. Los cambios se sincronizarán más tarde." | Pulsa **Aceptar** y sigue: puedes ver tu IPTV con normalidad. Puede pasar durante los partidos de fútbol, por los bloqueos de las operadoras, o al encender la TV, si aún no hay wifi. |
