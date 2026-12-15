# Contrato: pantallas, navegación y textos

**Feature**: [spec.md](../spec.md) · **API**: [servicio-cuentas.md](./servicio-cuentas.md) · **Datos**: [data-model.md](../data-model.md)

Todas las pantallas usan las piezas actuales (`TextInput`, `Buttons`, `Dialog`, `showError`) y la navegación con flechas, OK y Atrás.

## 1. Pantallas

| Pantalla | Contenido, de arriba abajo | Atrás |
|---|---|---|
| `MainLogin` 🆕 | Correo · Contraseña · Entrar · Crear cuenta · He olvidado mi contraseña · Registro de errores · Español / English | Primera pantalla: sale de la app en la TV; nada en Windows |
| `MainSignup` 🆕 | Correo · Contraseña · Repite la contraseña · Crear cuenta | `MainLogin`, con el correo |
| `MainForgot` 🆕 | Correo · Enviar correo. Tras enviarlo: confirmación | `MainLogin`, con el correo |
| `IptvLogin` ✏️ (antes `Login`) | Servidor · Usuario · Contraseña · Entrar · Registro de errores · Cerrar sesión (salvo desde Ajustes) | Desde Ajustes: vuelve sin cambiar nada. Encima de `Profiles`: vuelve a `Profiles`. Si es la primera pantalla: como `MainLogin` |
| `Profiles` 🆕 | "¿Quién está viendo?" · perfiles en una fila · Añadir perfil · Editar perfiles | Desde Ajustes: vuelve con el mismo perfil. Si es la primera: como `MainLogin`. En modo edición: sale del modo |
| `ProfileEdit` 🆕 | Avatar · Nombre · Guardar · Eliminar perfil | `Profiles`, sin guardar |
| `PasswordConfirm` 🆕 | Contraseña de MAIN · Continuar | Ajustes |
| `PasswordChange` 🆕 | Contraseña actual · Contraseña nueva · Repite la contraseña nueva · Guardar | Ajustes |

En Windows, el botón ← aparece en las que tienen una pantalla anterior.

El correo escrito se comparte entre `MainLogin`, `MainSignup` y `MainForgot`, y no se pierde con los errores. Las contraseñas no se comparten.

## 2. Acceso a MAIN

| Resultado | Qué se ve |
|---|---|
| `NO_ACCOUNT` | Aviso junto al correo |
| `WRONG_PASSWORD` | Aviso junto a la contraseña |
| `LOCKED` | Aviso junto a la contraseña, con los minutos que faltan |
| `EMAIL_TAKEN`, `EMAIL_NOT_ALLOWED` | Aviso junto al correo |
| Contraseña de menos de 8 caracteres, o las dos no coinciden | Aviso junto al campo, sin llamar al servicio |
| Sin conexión | Diálogo con Reintentar |
| Correcto | Sincroniza y sigue el recorrido del arranque (data-model §4) |

## 3. Acceso a la IPTV

Al pulsar Entrar:

1. Se comprueban los datos con el proveedor, con los mismos mensajes que hoy.
2. `PUT /v1/iptv`. Si responde `ASK_PROVIDER`, aparece el diálogo "¿Es el mismo proveedor?" con **Sí** y **No**. Atrás cancela sin guardar.
3. Se guarda la sesión local, se vacía el catálogo anterior y se sincroniza.
4. Con perfil en uso → `Loading` → `Home`. Sin él → `Profiles`, o `ProfileEdit` si no hay ninguno.

Si falla el paso 2 por falta de conexión: diálogo con Reintentar, y no cambia nada.

**IPTV caducada o rechazada** (al abrir, al reproducir o al actualizar el contenido):

1. Se sincroniza. Si la cuenta tiene otros datos, se prueban; si el proveedor los acepta, se usan y se recarga el contenido.
2. Si no, se muestra el motivo y se pasa a `IptvLogin` con el servidor y el usuario escritos. No se pide la contraseña de MAIN.

**Sin catálogo en el dispositivo y con un fallo de conexión al cargarlo**: error con Reintentar. Al aceptarlo:

| Fallo | Resultado |
|---|---|
| El dispositivo no tiene internet | `Profiles` |
| El servidor de la IPTV no responde | `IptvLogin` encima de `Profiles`, con el servidor y el usuario escritos. No se pide la contraseña de MAIN |

**Cerrar sesión** en esta pantalla hace lo mismo que en Ajustes (§6), con la misma confirmación y el mismo aviso de cambios sin enviar.

## 4. Elección de perfil

- Cada perfil muestra el avatar, o la inicial de su nombre en mayúscula, y el nombre. Si no cabe, se recorta con puntos suspensivos.
- Foco inicial: el primer perfil; desde Ajustes, el perfil en uso.
- **Añadir perfil** no aparece con 5 perfiles.
- **Editar perfiles** activa el modo edición: cada perfil muestra un lápiz, y elegirlo abre `ProfileEdit`. El botón pasa a ser **Listo**.
- Al elegir un perfil se sincroniza (5 s como mucho) y se entra en `Home`, o en `Loading` si el catálogo no está en el dispositivo.
- Sin perfiles: se abre `ProfileEdit` para crear el primero y, al guardarlo, se entra con él.

## 5. Edición de perfil

| Elemento | Windows | TV |
|---|---|---|
| Elegir imagen | Sí: JPG, PNG o WebP de hasta 5 MB | No |
| Quitar avatar | Sí, si tiene | No |
| Texto "El avatar se cambia desde el ordenador" | No | Sí |
| Nombre, Guardar, Eliminar perfil | Sí | Sí |

- **Eliminar perfil** no aparece si se está creando o si es el único. Pide confirmación, con "Cancelar" como foco inicial.
- La imagen elegida se ve al momento, pero solo se envía al guardar.
- Si se elimina el perfil en uso, se va a `Profiles` como primera pantalla.

## 6. Ajustes

Orden:

1. **Cuenta de MyTv**: correo · perfil en uso · botones **Cambiar de perfil**, **Cambiar contraseña**, **Cerrar sesión**.
2. **IPTV**: usuario · servidor · caducidad · botones **Cambiar de IPTV**, **Actualizar contenido**.
3. Idioma, Registro de errores y versión, como hoy.

- **Cambiar de IPTV**: `PasswordConfirm` → `IptvLogin` vacío. Si se cancela en cualquier punto, sigue la anterior.
- **Cerrar sesión**: pide confirmación. Con cambios sin enviar, primero intenta enviarlos (5 s como mucho); si no puede, el texto avisa de que se perderán.

## 7. Avisos de la sincronización

| Situación | Qué ocurre |
|---|---|
| Servicio sin conexión al abrir | Aviso una vez por apertura. Se sigue con la última copia |
| Sin conexión al crear, editar o eliminar un perfil, cambiar de IPTV o de contraseña | Diálogo que explica que hace falta conexión. No se aplica nada |
| `SESSION_REVOKED` | Aviso, se borran los datos locales y se va a `MainLogin`. También durante una reproducción |
| El perfil en uso ya no existe | Aviso y `Profiles`. Durante una reproducción, espera a salir de ella |
| Llegan cambios de listas | Se repinta la pantalla, sin mover el foco |

## 8. Segundo plano

Se anota la hora al recibir `visibilitychange` (oculta) o `blur`, la primera de las dos. Al volver:

| Tiempo fuera | ¿Reproduciendo? | Resultado |
|---|---|---|
| Menos de 30 minutos | Da igual | Sigue donde estaba. Sincroniza en segundo plano |
| 30 minutos o más | Sí (solo posible en Windows) | Sigue donde estaba |
| 30 minutos o más | No | `Profiles` como primera pantalla |

Sin perfil elegido (pantallas de acceso y de perfiles) no se cambia de pantalla.

## 9. Textos

Todos en `es.json` y `en.json`. Los del correo y la página de recuperación van en el servicio (§10). Los botones de idioma y "Cerrar sesión" de las pantallas de acceso usan los textos actuales de Ajustes.

| Clave | Español | Inglés |
|---|---|---|
| `main.email` | Correo | Email |
| `main.password` | Contraseña | Password |
| `main.passwordRepeat` | Repite la contraseña | Repeat password |
| `main.signIn` | Entrar | Sign in |
| `main.createAccount` | Crear cuenta | Create account |
| `main.forgot` | He olvidado mi contraseña | I forgot my password |
| `main.sendMail` | Enviar correo | Send email |
| `main.mailSent` | Te hemos enviado un correo para poner una contraseña nueva. Si no lo ves, mira en la carpeta de spam. | We have sent you an email to set a new password. If you can't see it, check your spam folder. |
| `main.noAccount` | No existe ninguna cuenta con ese correo | There is no account with that email |
| `main.wrongPassword` | Contraseña incorrecta | Incorrect password |
| `main.locked` | Demasiados intentos. Vuelve a probar dentro de {n} min. | Too many attempts. Try again in {n} min. |
| `main.emailTaken` | Ya existe una cuenta con ese correo | An account with that email already exists |
| `main.emailNotAllowed` | Este correo no está autorizado para crear una cuenta | This email is not authorised to create an account |
| `main.badEmail` | Revisa el correo | Check the email |
| `main.shortPassword` | La contraseña debe tener al menos 8 caracteres | The password must have at least 8 characters |
| `main.mismatch` | Las contraseñas no coinciden | The passwords do not match |
| `main.mailFailed` | No se ha podido enviar el correo. Inténtalo más tarde. | The email could not be sent. Try again later. |
| `main.revoked` | La contraseña de tu cuenta ha cambiado. Vuelve a entrar. | Your account password has changed. Please sign in again. |
| `iptv.title` | Conecta tu IPTV | Connect your IPTV |
| `iptv.sameProvider` | ¿Es el mismo proveedor? Si lo es, todos los perfiles conservan sus Favoritos y su Seguir viendo. | Is it the same provider? If so, all profiles keep their Favourites and Continue watching. |
| `common.yes` / `common.no` | Sí / No | Yes / No |
| `common.save` / `common.continue` | Guardar / Continuar | Save / Continue |
| `profiles.title` | ¿Quién está viendo? | Who's watching? |
| `profiles.add` / `profiles.edit` / `profiles.done` | Añadir perfil / Editar perfiles / Listo | Add profile / Edit profiles / Done |
| `profiles.first` | Crea tu primer perfil | Create your first profile |
| `profiles.name` | Nombre | Name |
| `profiles.badName` | Escribe un nombre de 1 a 20 caracteres | Enter a name of 1 to 20 characters |
| `profiles.nameTaken` | Ya hay un perfil con ese nombre | There is already a profile with that name |
| `profiles.max` | Ya hay 5 perfiles, que es el máximo | There are already 5 profiles, the maximum |
| `profiles.last` | No se puede eliminar el único perfil | The only profile cannot be deleted |
| `profiles.delete` | Eliminar perfil | Delete profile |
| `profiles.deleteConfirm` | ¿Eliminar el perfil {nombre}? Se borrarán sus Favoritos y su Seguir viendo. | Delete the profile {nombre}? Its Favourites and Continue watching will be deleted. |
| `profiles.gone` | Ese perfil ya no existe | That profile no longer exists |
| `profiles.pickAvatar` / `profiles.removeAvatar` | Elegir imagen / Quitar avatar | Choose image / Remove avatar |
| `profiles.avatarOnPc` | El avatar se cambia desde el ordenador | The avatar is changed from the computer |
| `profiles.badAvatar` | Elige una imagen JPG, PNG o WebP de hasta 5 MB | Choose a JPG, PNG or WebP image of up to 5 MB |
| `settings.mainAccount` / `settings.iptv` | Cuenta de MyTv / IPTV | MyTv account / IPTV |
| `settings.profile` | Perfil | Profile |
| `settings.switchProfile` | Cambiar de perfil | Switch profile |
| `settings.changePassword` | Cambiar contraseña | Change password |
| `settings.changeIptv` | Cambiar de IPTV | Change IPTV |
| `settings.currentPassword` / `settings.newPassword` | Contraseña actual / Contraseña nueva | Current password / New password |
| `settings.passwordChanged` | Contraseña cambiada. Los demás dispositivos tendrán que volver a entrar. | Password changed. Other devices will have to sign in again. |
| `settings.confirmMain` | Escribe la contraseña de tu cuenta de MyTv | Enter your MyTv account password |
| `settings.logoutConfirm` ✏️ | ¿Cerrar sesión en este dispositivo? Tus perfiles y listas siguen en tu cuenta. | Sign out on this device? Your profiles and lists stay in your account. |
| `settings.logoutPending` | Hay cambios sin sincronizar que se perderán. ¿Cerrar sesión? | There are unsynced changes that will be lost. Sign out? |
| `sync.offline` | No se puede conectar con tu cuenta de MyTv. Los cambios se sincronizarán más tarde. | Can't connect to your MyTv account. Changes will be synced later. |
| `err.account_service` | No se puede conectar con tu cuenta de MyTv. Hace falta conexión para hacer esto. | Can't connect to your MyTv account. You need a connection to do this. |
| `errtype.account_service` | Cuenta de MyTv sin conexión | MyTv account offline |

## 10. Textos del correo y de la página de recuperación

Van en el servicio (`service/src/reset-page.ts`), en el idioma de `lang`. El remitente se muestra como "MyTv".

| Uso | Español | Inglés |
|---|---|---|
| Correo: asunto | Pon una contraseña nueva en MyTv | Set a new MyTv password |
| Correo: cuerpo | Has pedido cambiar la contraseña de tu cuenta de MyTv. Pulsa el enlace para poner una nueva. | You asked to change your MyTv account password. Use the link to set a new one. |
| Correo: enlace | Poner contraseña nueva | Set new password |
| Correo: validez | El enlace vale 1 hora y solo se puede usar una vez. | The link is valid for 1 hour and can only be used once. |
| Correo: no lo has pedido | Si no lo has pedido tú, no hagas nada: tu contraseña sigue igual. | If you didn't ask for this, do nothing: your password stays the same. |
| Página: título | Contraseña nueva | New password |
| Página: campos | Contraseña nueva / Repite la contraseña nueva | New password / Repeat new password |
| Página: botón | Guardar | Save |
| Página: muy corta | La contraseña debe tener al menos 8 caracteres | The password must have at least 8 characters |
| Página: no coinciden | Las contraseñas no coinciden | The passwords do not match |
| Página: correcto | Contraseña cambiada. Ya puedes entrar en MyTv con ella en todos tus dispositivos. | Password changed. You can now use it to sign in to MyTv on all your devices. |
| Página: enlace no válido | El enlace ha caducado o ya se ha usado. Pide otro desde MyTv. | The link has expired or has already been used. Request another one from MyTv. |
