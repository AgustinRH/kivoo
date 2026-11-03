# Cómo funciona Kivoo

Kivoo es una agenda online para varios negocios a la vez. Una sola instalación sirve a muchas peluquerías, estudios y talleres. Cada negocio tiene su página pública en `kivoo.pro/{direccion}` y su panel privado. La interfaz está en español y las horas se calculan en hora de Madrid.

Hay tres personas, y ninguna entra por el mismo sitio:

| Persona | Quién es | Dónde entra |
| --- | --- | --- |
| Cliente | Quien reserva o llega al local | La página del negocio, sin cuenta |
| Dueño | Quien lleva el negocio | `/login` y luego `/dashboard/{direccion}` |
| Admin | Quien opera Kivoo | `/login` y luego `/super-admin` |

El cliente no tiene usuario ni contraseña. El enlace para anular una cita no abre ningún panel.

## Mapa de una cita

```mermaid
flowchart TD
  cliente[Cliente] --> pagina[Página del negocio]
  pagina --> hueco[Elige servicio, día y hora]
  hueco --> senna{¿Hay seña?}
  senna -->|Sí| stripe[Paga en Stripe]
  stripe --> webhook[Kivoo recibe el aviso firmado]
  webhook --> confirmada[Cita confirmada]
  senna -->|No| confirmada
  confirmada --> agenda[Lista del día del dueño]
  dueno[Dueño en el local] --> mostrador[Añade a quien llega sin reserva]
  mostrador --> agenda
```

El navegador no puede marcar un pago como cobrado. Si hay seña, la cita espera en pendiente hasta que Stripe avisa a Kivoo de que el dinero ha llegado.

Dos personas no pueden quedarse el mismo hueco. Al guardar, Kivoo bloquea el negocio, vuelve a calcular las horas libres y se queda con una sola reserva. La otra recibe el aviso de que ese horario ya no está libre. El solape es de todo el negocio: un tinte y un corte no pueden ocupar los mismos minutos.

## Cliente

El cliente llega a la página del negocio, por ejemplo `kivoo.pro/bruma`. No se registra.

### Qué ve

La página usa los colores y el logo de ese negocio. Arriba está el nombre y el oficio. Debajo, los servicios activos, con precio, duración, descripción y si piden seña o son sin anticipo. A un lado está el horario semanal. Los días sin franja salen como cerrados. Sábados y domingos cerrados son el horario de un negocio nuevo; el dueño puede cambiarlo.

`/t/{direccion}` solo redirige a la página actual. La dirección pública es siempre `kivoo.pro/{direccion}`.

### Cómo reserva

1. Pulsa **Reservar** en un servicio. Entra en `kivoo.pro/{direccion}/book/{servicio}`.
2. Elige un día en el calendario. No puede elegir un día pasado, un día cerrado, un día de vacaciones ni un día más allá de los que el negocio admite. Esos días se ven en gris.
3. Elige una hora. Las horas salen en hora de Madrid y solo si el servicio cabe antes del cierre.
4. Escribe nombre, email y teléfono. Según el oficio, el formulario pide datos distintos: zona y estilo en un tatuaje, vehículo en un detailing, largo y tipo de pelo en una peluquería, y así con el resto.
5. Lee el resumen. Si el servicio tiene seña y el negocio la tiene activada, ve **Seña a pagar ahora** y **Resto en el local**, y el botón es **Pagar depósito y confirmar**. Si no hay seña, ve **Sin pago por adelantado** y el botón es **Confirmar reserva gratis**.

Si no hay seña, la cita queda confirmada al momento. Si hay seña, la cita queda pendiente y el cliente pasa a la página de pago de Stripe. Al volver, la pantalla de éxito enseña la cita. La seña solo pasa a cobrada cuando Stripe confirma el importe y la moneda. Si el importe no coincide, el pago no se da por bueno.

En la pantalla de éxito puede:

- añadir la cita a Google Calendar;
- descargar un archivo `.ics`;
- abrir **Anular esta cita**.

El calendario nombra el servicio y el negocio. No incluye el enlace de anulación.

### Cómo anula

El enlace es `/cita/{token}` y vale solo para esa cita. Puede anularla si todavía está pendiente o confirmada y la hora de inicio no ha llegado. Al anularla, el hueco vuelve a quedar libre para otra persona.

Anular no devuelve una seña ya cobrada. La devolución, si se hace, sale del propio Stripe.

### Qué no puede hacer

No ve la agenda de otros clientes, no entra al panel y no cambia precios, horarios ni el estado de la suscripción.

## Dueño del local

El dueño es la persona del negocio. Tiene una cuenta con email y contraseña, ligada a un solo local. Si intenta abrir el panel de otro, vuelve al suyo.

### Cómo se da de alta

En la portada, **Enviar solicitud** abre un formulario para personalizar la página de un comercio: nombre del local, contacto, email, teléfono si lo indica, la dirección si ya existe y qué quiere distinto. Quien opera Kivoo las ve en **Solicitudes**, en `/super-admin/solicitudes`. No se envía un correo automático.

Desde la portada, **Crear mi espacio** lleva a `/register`. Ahí indica:

- su nombre, email y contraseña;
- el nombre del negocio y la dirección pública (`kivoo.pro/tu-negocio`);
- el plan: Esencial (9 €, 5 servicios, 80 citas al mes), Pro (19 €, 15 servicios, 300 citas) o Estudio (39 €, 50 servicios, 1000 citas);
- el oficio, entre estética, barbería, tatuaje, fotografía, entreno y detailing.

Algunas direcciones están reservadas porque ya son páginas de Kivoo: `dashboard`, `api`, `login`, `register`, `super-admin`, `cita` y las páginas legales, entre otras.

El alta abre el pago de la suscripción en Stripe, con 7 días de prueba la primera vez. Las citas nuevas, también las del mostrador, solo se pueden crear con la suscripción activa o con la prueba todavía en vigor. Si la prueba ha terminado y no hay suscripción activa, el panel lo avisa y ofrece reactivar el pago.

Un negocio creado a mano por el admin no pasa por este alta.

### Cómo entra

En `/login` escribe email y contraseña. La sesión dura siete días, va en una cookie que el navegador no puede leer desde un script, y al cerrar sesión se borra. Después del acceso llega a `/dashboard/{direccion}`.

El menú del panel tiene cuatro sitios, más el enlace a la página pública y **Cerrar sesión**:

| Sitio | Para qué |
| --- | --- |
| Inicio / Agenda | El día de trabajo |
| Servicios | La carta y las señas |
| Horarios | La semana, los cierres y los bloqueos |
| Configuración | Marca, reglas de la agenda y suscripción |

### La agenda

Al abrir el panel está el día de hoy. Lo primero es la siguiente cita que sigue abierta: la hora, el nombre y el servicio. Si ya ha empezado y no ha terminado, el aviso dice **Ahora** y enseña hasta qué hora. Si no hay ninguna por delante, lo dice. Pulsarlo abre ese día en la lista.

Debajo hay tres cifras del mes en curso, en hora de Madrid:

- citas de hoy;
- ingresos previstos del mes, sumando el precio del servicio de las citas pendientes, confirmadas y completadas;
- ocupación del mes, los minutos reservados frente a los minutos abiertos.

No entran las citas canceladas ni las de quien no asistió.

Encima de la lista están la fecha y el estado. La lista es la del día elegido y, al entrar, ese día es hoy. **Añadir Cita** es un botón: abre una ventana para quien llega sin reserva. El dueño escribe el nombre, un teléfono si lo tiene, la hora y el servicio, y una nota si quiere. La cita queda confirmada, sin seña y sin email, en el día que marca el filtro. Ocupa ese tramo para todos los servicios. En la lista se distingue con la etiqueta **En el local**. Una reserva hecha por la web lleva la etiqueta **Reserva**.

La hora del mostrador no tiene que caer en la rejilla de la página pública. Sí se rechaza si esa hora ya está ocupada de verdad.

La lista del día muestra a cada persona. En una cita que siga abierta, el dueño puede marcar:

- **Completar**, si ya se hizo;
- **No asistió**;
- **Cancelar**.

Una cita cancelada no se puede volver a cambiar. Cancelar no devuelve la seña.

### Los servicios

Cada servicio tiene nombre, descripción, duración, precio y depósito. El depósito es opcional y se decide servicio a servicio: un color puede pedir seña y un corte corto no. El depósito no depende del plan. Si en configuración se apagan los anticipos, no se puede guardar un servicio con seña.

No se pueden crear más servicios ni más citas al mes de los que permite el plan.

### Los horarios

El horario semanal admite hasta tres tramos por día, por ejemplo de 09:00 a 14:00 y de 17:00 a 20:00. Un día sin tramos está cerrado. Un negocio nuevo abre de lunes a viernes, de 09:00 a 18:00.

Aparte de la semana, el dueño puede:

- marcar una fecha concreta como cerrada o de vacaciones, con una nota que solo ve él;
- bloquear unas horas de un día, sin cambiar la plantilla semanal. Ese bloqueo vale para todos los servicios.

Las citas que ya existían se quedan. El cierre y el bloqueo afectan a las horas que la página pública ofrece a partir de ese momento.

La página pública ofrece horas así. Con el día vacío, la primera hora es la de apertura y las siguientes se separan por el tramo que el dueño eligió (de 5 a 240 minutos; 30 si no lo cambia). El servicio tiene que terminar antes del cierre. Si una cita cabe en un tramo, la siguiente hora ofrecida es el inicio de esa cita más el tramo. Si dura más, la siguiente es el final de la cita más el tramo, y desde ahí se sigue cada tramo. Un bloqueo de horas usa la misma regla.

La antelación mínima, en configuración, esconde las horas que ya están demasiado cerca. Cero minutos deja reservar hasta que el hueco empieza. Los días de agenda, de 1 a 365 y 90 por defecto, limitan hasta dónde se puede reservar contando hoy.

### La configuración

Aquí el dueño cambia el nombre, el logo (una dirección de imagen), los tres colores y si se piden anticipos. También la antelación, los días de agenda y el tramo entre citas. Puede cambiar su contraseña indicando la actual.

Desde aquí, o desde el aviso de suscripción, abre el portal de Stripe para cambiar de plan o el método de pago. El estado de la suscripción lo escribe Stripe, no el navegador.

## Admin

El admin opera Kivoo entero. No pertenece a un negocio. Entra con el mismo formulario de `/login` y llega a `/super-admin`. Un dueño que intente abrir esa zona vuelve al acceso.

### La lista

Ve todos los negocios, del más reciente al más antiguo. De cada uno: nombre, dirección, oficio, estado de la suscripción, si las citas están bloqueadas, el email del dueño, y cuántos servicios y reservas tiene. Desde **Gestionar** abre ese negocio. Desde **Añadir negocio** crea uno sin pasar por el alta pública.

También puede abrir el panel de cualquier local, en `/dashboard/{direccion}`, con las mismas pantallas que usa el dueño.

### Crear un negocio a mano

Indica el nombre del dueño, su email y una contraseña, que le entrega él. Luego el nombre del negocio, la dirección pública, el oficio y el plan. Elige el estado de la suscripción: si lo deja activo, las citas se pueden crear ya, sin Stripe. Si lo deja en prueba, tiene que poner la fecha de fin.

El horario inicial es el de lunes a viernes, de 09:00 a 18:00. Los servicios se añaden después, en el panel de ese negocio.

### Editar un negocio

Puede cambiar nombre, oficio, logo, colores, plan y los topes de servicios y de citas al mes. Esos topes pueden dejarse distintos de los del plan. Puede cambiar el estado de la suscripción y el fin de la prueba.

Si el negocio paga por Stripe, el siguiente aviso de Stripe puede volver a escribir el estado. Si no tiene cliente en Stripe, el estado que guarde el admin es el que vale.

Puede cambiar el nombre, el email y la contraseña del dueño. Si el negocio no tiene dueño, la contraseña es obligatoria para crear esa cuenta. Borrar el negocio pide escribir otra vez su dirección, para no hacerlo por error.

Los oficios antiguos (mascotas, educación y el valor viejo de peluquería) se pueden conservar al guardar un negocio que ya los tenga. El alta pública ya no los ofrece.

## Qué queda fuera de estos flujos

Kivoo no envía correos de confirmación. El inicio es email y contraseña; no hay entrada con Google. El aviso legal todavía no publica la identidad de quien opera el servicio, y Stripe sigue en modo de prueba hasta que esa identidad esté escrita. La seña de una cita y la suscripción del negocio son cobros distintos: la primera la paga el cliente por esa visita, la segunda la paga el dueño por usar Kivoo.
