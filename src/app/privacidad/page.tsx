import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument, LegalSection } from "@/components/legal-document";

export const metadata: Metadata = {
  title: "Privacidad",
  description: "Borrador de la información sobre los datos que trata Kivoo.",
  alternates: { canonical: "/privacidad" },
};

export default function PrivacidadPage() {
  return (
    <LegalDocument
      title="Privacidad"
      draft
      lede={
        <p>
          Texto preparado el 29 de octubre de 2026 a partir de lo que la aplicación hace hoy. Describe la cuenta del profesional, la cuenta opcional de quien reserva y las reservas de los clientes.
        </p>
      }
    >
      <LegalSection title="Cuenta del profesional">
        <p>
          Cuando un negocio se registra, Kivoo será el responsable de esa cuenta. Los datos son el nombre de la persona, el email, la contraseña (guardada solo como huella, nunca en claro), el nombre del negocio, su dirección pública, el oficio elegido y los colores o el logo si se configuran. También se guardan el estado de la suscripción, la fecha de fin de la prueba y los identificadores de cliente y de suscripción que devuelve Stripe.
        </p>
        <p>
          Esos datos se usan para crear el panel, mantener la sesión y cobrar el plan Pro. La base es la ejecución del servicio solicitado. Stripe recibe el email y los datos del pago de la suscripción porque el cobro se hace en su página. Kivoo no guarda el número de la tarjeta.
        </p>
        <p>
          Quien pide personalizar la página de su comercio envía el nombre del local, su nombre, un email, un teléfono si lo escribe, la dirección de la página si ya existe y el texto de lo que quiere cambiar. Kivoo guarda esa solicitud para revisarla y responder. La base es la petición de esa persona. No se usa para publicidad.
        </p>
        <p>
          La cuenta y sus reservas siguen en la base de datos mientras el negocio exista. Cerrar la prueba o dejar la suscripción inactiva bloquea las citas nuevas y no borra el historial. Todavía no hay un botón para eliminar la cuenta: una solicitud de supresión se atenderá a mano cuando exista un email de contacto en el aviso legal.
        </p>
      </LegalSection>
      <LegalSection title="Cuenta de quien reserva">
        <p>
          Quien reserva puede crear una cuenta con nombre, email y contraseña. La contraseña se guarda solo como huella. Esa cuenta sirve para ver los locales en los que ha reservado con la sesión iniciada, las citas pendientes y el historial. Una cita hecha sin cuenta solo se añade si la persona abre su enlace y la guarda con el mismo email de la reserva. Kivoo no adjunta citas antiguas solo porque el email coincida.
        </p>
      </LegalSection>
      <LegalSection title="Reservas de los clientes del negocio">
        <p>
          En una reserva, el responsable es el negocio, no Kivoo. Kivoo guarda los datos por cuenta de ese negocio para mostrar la agenda y, si el servicio tiene anticipo, para abrir el pago. Esa relación se detalla en el{" "}
          <Link href="/encargado" className="text-foreground underline-offset-4 hover:underline">
            contrato de encargado
          </Link>
          .
        </p>
        <p>De cada reserva se guarda:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Nombre, email y, si se escribe, teléfono de quien reserva.</li>
          <li>Servicio, inicio, fin, estado y una nota libre de hasta 1000 caracteres.</li>
          <li>
            Datos del oficio: estética (qué quiere y si es la primera visita), barbería (largo, tipo de pelo, color y si es la primera visita), tatuaje o piercing (zona, tamaño, estilo, referencia, si es un retoque y si es un piercing), fotografía (sin datos extra del oficio: solo nombre, email, teléfono y nota), entreno (objetivo, nivel y si es la primera sesión) o detailing (vehículo, tamaño, trabajo y si es la primera visita). Los negocios antiguos de mascotas o clases conservan sus campos.
          </li>
          <li>Importe del anticipo, moneda, estado del pago e identificadores de la sesión de Stripe. El número de tarjeta no pasa por Kivoo.</li>
        </ul>
        <p>
          Kivoo no usa las reservas para publicidad propia ni marca un anticipo como pagado hasta recibir el aviso firmado de Stripe. En un negocio antiguo de clases, el nombre del alumno puede ser el de un menor: la base legal de ese dato corresponde al negocio. La nota libre puede contener lo que la persona escriba; el negocio no debe pedir datos de salud en ese campo.
        </p>
      </LegalSection>
      <LegalSection title="Dónde están y quién más los ve">
        <p>
          La aplicación y su base de datos están en el servidor que publica kivoo.pro. El único encargado ajeno identificado ahora es Stripe, para el anticipo y para la suscripción. Stripe puede tratar datos de pago fuera del Espacio Económico Europeo según su propio contrato. No hay herramienta de analítica ni envío de correo transaccional conectado.
        </p>
      </LegalSection>
      <LegalSection title="Derechos">
        <p>
          Quien tenga una cuenta puede pedir acceso, rectificación, supresión, limitación, portabilidad y oposición, y reclamar ante la Agencia Española de Protección de Datos. El cliente de una reserva ejerce esos derechos ante el negocio; Kivoo ayudará al negocio a atenderlos. El email de contacto se publicará con la identidad del responsable. Hasta entonces, el registro no trata este borrador como una política aceptada.
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
