import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument, LegalSection } from "@/components/legal-document";

export const metadata: Metadata = {
  title: "Condiciones",
  description: "Borrador de las condiciones de los planes de Kivoo.",
  alternates: { canonical: "/condiciones" },
};

export default function CondicionesPage() {
  return (
    <LegalDocument
      title="Condiciones del servicio"
      draft
      lede={
        <p>
          Texto preparado el 28 de octubre de 2026. Explica los planes que el registro ofrece hoy. El alta no incluye una casilla de aceptación mientras falte la identidad de quien presta el servicio.
        </p>
      }
    >
      <LegalSection title="Qué es Kivoo">
        <p>
          Kivoo es un programa de reservas para un negocio: página pública, servicios, horario en Europe/Madrid, agenda y, si el negocio lo activa, anticipo de la cita. Cada negocio ve solo sus datos. Kivoo no es quien vende la cita ni quien presta el servicio al cliente final.
        </p>
      </LegalSection>
      <LegalSection title="Planes">
        <p>
          Hay tres planes mensuales, según cuántos servicios y citas necesita el negocio: Esencial a 9 € (hasta 5 servicios y 80 citas al mes), Pro a 19 € (hasta 15 servicios y 300 citas) y Estudio a 39 € (hasta 50 servicios y 1.000 citas). Los tres incluyen la página, la agenda y los anticipos. El registro abre una página de Stripe en modo suscripción, del plan elegido, con una prueba de 7 días. Stripe pide una tarjeta para empezar esa prueba. La prueba queda registrada cuando Stripe confirma la suscripción, no cuando se envía el formulario.
        </p>
        <p>
          Mientras la suscripción está activa, o en prueba con fecha de fin todavía por llegar, el negocio puede crear citas. Si la prueba ha terminado y la suscripción no está activa, las citas nuevas se bloquean y el panel muestra un aviso para reactivarla. Las citas ya guardadas siguen visibles.
        </p>
        <p>
          Esos precios son los que se envían a Stripe. El tratamiento del IVA y la factura se concretarán cuando el aviso legal identifique a quien cobra. Hoy los cobros de Kivoo están en el modo de prueba de Stripe y no cargan tarjetas reales.
        </p>
        <p>
          Quien tiene una suscripción en Stripe puede abrir, desde el panel, el portal de Stripe para cambiar de plan, cambiar la tarjeta, ver facturas o cancelar al final del periodo. Un negocio creado a mano por el administrador no pasa por ese portal: el administrador cambia su estado. Reactivar una suscripción cancelada abre de nuevo el pago de Stripe del plan que tenía.
        </p>
      </LegalSection>
      <LegalSection title="Anticipos de las citas">
        <p>
          El negocio decide si un servicio pide anticipo y de qué importe, sin superar el precio. El cliente paga en Stripe. Kivoo deja la reserva pendiente hasta que el aviso firmado de Stripe confirma el importe y la moneda. Si el servicio no pide anticipo, la reserva queda confirmada al crearla. Ese dinero corresponde al negocio y a su cliente. Kivoo no se queda el anticipo como precio del plan.
        </p>
      </LegalSection>
      <LegalSection title="Qué corresponde a cada parte">
        <p>
          El negocio responde de los servicios que publica, de los precios, de la agenda y de tener una base para tratar los datos de sus clientes. Kivoo guarda esos datos como encargado, en los términos del{" "}
          <Link href="/encargado" className="text-foreground underline-offset-4 hover:underline">
            contrato de encargado
          </Link>
          . La información sobre cuentas y reservas está en{" "}
          <Link href="/privacidad" className="text-foreground underline-offset-4 hover:underline">
            privacidad
          </Link>
          .
        </p>
        <p>
          El acceso al panel depende de la cookie de sesión descrita en{" "}
          <Link href="/cookies" className="text-foreground underline-offset-4 hover:underline">
            cookies
          </Link>
          . La contraseña se guarda como huella. Quien tiene la cuenta debe impedir que otra persona la use.
        </p>
      </LegalSection>
      <LegalSection title="Límites que este borrador no fija todavía">
        <p>
          No hay un compromiso de disponibilidad ni un tope de responsabilidad cerrado. Esos puntos se escribirán en el texto definitivo, junto con la ley española aplicable y los juzgados, antes de pasar Stripe al modo real. Los límites de servicios y de reservas al mes que aplica el plan son los configurados en la cuenta.
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
