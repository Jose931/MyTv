# Idea para una spec futura: enviar la cuenta del ordenador a la TV

> Estado: **idea anotada, sin especificar** (Principio III: se anota, no se construye).
> Depende de: `specs/001-mytv-iptv-player` (la v1 de MyTv).
> Uso: pasar el texto de la sección "Descripción para /speckit-specify" a `/speckit-specify`.

## Descripción para /speckit-specify

Quiero poder meter mi cuenta en la app de la TV LG sin escribirla con el mando. Escribir el
servidor, el usuario y la contraseña con las flechas del mando es lento y tedioso, mientras que en
el ordenador lo hago en segundos con el teclado (o pegándolo).

La idea es "Enviar cuenta a la TV": en la pantalla de acceso de la TV aparece un código corto (por
ejemplo, 6 cifras) y una indicación del tipo "Para entrar desde el ordenador, abre MyTv en Windows,
ve a Ajustes → Enviar cuenta a la TV y escribe este código". En la app de Windows, con mi cuenta ya
abierta, elijo esa opción, escribo el código que veo en la TV y pulso Enviar. La TV recibe el
servidor, el usuario y la contraseña, comprueba la cuenta con el proveedor igual que si los hubiera
escrito a mano y entra. En el ordenador veo "Cuenta enviada a la TV" o, si algo falla, un mensaje
claro que explica qué ha pasado.

Comportamiento que espero:

- Funciona solo dentro de mi red de casa: la TV y el ordenador tienen que estar en la misma red.
  Nada pasa por internet ni por ningún servidor que no sea el del propio proveedor; MyTv sigue sin
  tener servidor propio.
- El código caduca a los pocos minutos y solo sirve una vez. Si me equivoco varias veces seguidas,
  la TV genera un código nuevo.
- La TV solo acepta la cuenta mientras está en la pantalla de acceso; con una sesión abierta no
  recibe nada.
- Lo que llega a la TV pasa por la misma comprobación que el acceso normal: si la cuenta está
  caducada, es incorrecta o el servidor no responde, veo en la TV el mismo mensaje que si la hubiera
  escrito, y ese error queda en su registro de errores como cualquier otro.
- Escribir la cuenta a mano en la TV sigue siendo posible, igual que ahora.
- La contraseña nunca aparece en pantalla, en el registro de errores ni en ningún log, ni en la TV
  ni en el ordenador.
- Si la TV y el ordenador no se encuentran (otra red, cortafuegos, la TV apagada), el ordenador lo
  dice con un mensaje comprensible y sugiere comprobar que los dos están en la misma red.
- Todos los textos nuevos, en español de España y en inglés.

Fuera de alcance: enviar la cuenta de la TV al ordenador, sincronizar Mi lista, Seguir viendo o
ajustes entre dispositivos, cuentas en la nube, códigos QR, y otros dispositivos que no sean la TV
LG y Windows.

## Notas para el plan (no van a la spec)

- **Riesgo principal**: no está comprobado que el servicio JS de webOS (`com.mytv.app.service`)
  pueda escuchar conexiones en la red local, ni cuánto tiempo lo mantiene vivo webOS. Hay que
  probarlo en un spike antes de comprometerse. Alternativa si no puede: que sea la app de Windows
  la que escucha y la TV la que se conecta a ella.
- Cómo se encuentran la TV y el ordenador (descubrimiento automático en la red o escribir la IP)
  es una decisión del plan.
- La cuenta viaja por la red local; hay que decidir cómo protegerla (por ejemplo, cifrarla con una
  clave derivada del código).
- Complejidad que habrá que justificar en el plan (Principio I): servidor local en un lado,
  emparejamiento por código, pantallas nuevas en las dos apps.
- Antes de hacer esta spec, comprobar si basta con lo que ya existe: la app solo necesita
  `http://servidor:puerto` (descarta `get.php?…`), y en la TV se puede escribir con el teclado de
  la app LG ThinQ del móvil o con un teclado USB.
