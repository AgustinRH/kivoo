# Implementaciones futuras

Lo que sigue no está construido. El producto de hoy confirma una reserva pública en cuanto se envía, si el servicio no pide seña. Este documento deja escrito cómo se cubriría que una persona ocupe muchos huecos, y el resto de piezas que ya están decididas y siguen pendientes.

## Confirmar la cita antes de dejarla cerrada

Hoy el formulario público pide nombre, email y teléfono, pero no comprueba que sean de esa persona. Sin seña, la cita pasa a confirmada y el hueco deja de ofrecerse. Con seña, queda pendiente hasta que Stripe confirma el cobro. En los dos casos basta con inventar otro email para repetir la operación. El tope mensual del plan acaba cortándolo, cuando la agenda del negocio ya está llena.

La reserva hecha en el mostrador no entra en esta comprobación. La apunta el dueño, delante de la persona, y sigue quedando confirmada, sin seña y sin email.

Mientras la cita no esté validada, ocupa el hueco solo un rato corto. Si ese plazo pasa sin confirmación, la cita se anula sola y la hora vuelve a salir en la página. Así un formulario a medias no bloquea el día. La seña, si el servicio la pide, se cobra después de validar a la persona y sigue confirmándose solo con el aviso firmado de Stripe. El navegador no marca el pago como cobrado.

El dueño puede activar cada comprobación por separado. Un negocio puede pedir solo correo, solo teléfono, las dos, o ninguna.

### Confirmación por correo

Al enviar la reserva, Kivoo guarda la cita sin darla por válida y manda un mensaje al email escrito en el formulario. El mensaje lleva un enlace de un solo uso, con caducidad corta, para esa cita. No sirve para entrar al panel ni sustituye al enlace de anulación.

1. El cliente elige servicio, día y hora, y escribe sus datos.
2. Ve una pantalla de “Revisa tu correo”, no la de cita confirmada.
3. Abre el enlace. Si sigue dentro del plazo y la cita sigue sin validar, la reserva pasa al paso siguiente: confirmada, si no hay seña, o al pago de la seña, si la hay.
4. Si el enlace ya se usó, caducó o la cita se anuló sola, la página lo dice y el hueco no queda cogido.

Hace falta un servicio de correo transaccional. El buzón del dominio, el que usa una persona para leer y contestar, no sirve para este envío automático. El mensaje sale a nombre del negocio y nombra el servicio, el día y la hora. El enlace de anulación puede ir en ese mismo correo cuando la cita ya esté confirmada.

Para que no se use el formulario como disparador de correos, el mismo email no puede pedir varios mensajes seguidos en poco tiempo, y una dirección no puede dejar varias citas futuras sin validar en el mismo negocio.

### Código de un solo uso por teléfono

La otra comprobación manda un código corto al teléfono del formulario, por SMS. El cliente lo escribe en la misma reserva antes de que el plazo se acabe.

1. Tras enviar el formulario, la pantalla pide el código y enseña a qué número se ha enviado, con los últimos dígitos visibles.
2. El código dura pocos minutos, se puede intentar pocas veces y solo vale para esa cita.
3. Si el código es correcto y sigue en plazo, la reserva sigue igual que con el enlace del correo: queda confirmada o pasa al pago de la seña.
4. Se puede pedir otro código, con un límite, mientras la cita no haya caducado. Cada reenvío cuenta.
5. Si se agotan los intentos o el tiempo, la cita se anula sola y la hora queda libre.

El código se guarda solo como huella, no en claro, y se borra al usarlo o al caducar. El envío lo hace un proveedor de SMS, distinto del correo. Cada mensaje tiene coste, así que esta vía se ofrece cuando el negocio la active, no en todas las reservas por defecto.

Un número no puede disparar códigos sin pausa, ni dejar varias citas futuras sin validar en el mismo negocio.

### Las dos a la vez

Si el negocio activa correo y teléfono, las dos tienen que cumplirse antes de confirmar o de cobrar la seña. El plazo es uno solo. Cuando se agota, la cita se anula aunque una de las dos ya estuviera hecha.

## Otras piezas pendientes

**Identidad legal y cobros reales.** El aviso legal sigue sin el nombre o la razón social, el NIF o CIF, el domicilio y el email de quien opera Kivoo. Hasta que eso esté publicado, Stripe permanece en modo de prueba.

**Correo transaccional.** Además del enlace de validación, más adelante el mismo canal puede avisar de una cita confirmada, de una anulación y de un recordatorio. Sigue sin estar conectado.

**Inicio con Google.** El acceso del dueño y del admin es email y contraseña. La entrada con Google queda para cuando el correo del producto esté resuelto.

**Tope de una cita futura por contacto.** Aunque exista la validación, el mismo email o el mismo teléfono no debería poder tener más de una cita futura, pendiente o confirmada, en ese negocio. El mostrador no cuenta para ese tope: el dueño puede apuntar a quien tenga delante.
