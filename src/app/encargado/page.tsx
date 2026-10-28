import type { Metadata } from "next";
import { LegalDocument, LegalSection } from "@/components/legal-document";

export const metadata: Metadata = {
  title: "Encargado del tratamiento",
  description: "Borrador del contrato de encargado para las reservas de cada negocio.",
  alternates: { canonical: "/encargado" },
};

export default function EncargadoPage() {
  return (
    <LegalDocument
      title="Contrato de encargado"
      draft
      lede={
        <p>
          Borrador del 28 de octubre de 2026 para el artículo 28 del RGPD. El negocio es el responsable de las reservas de sus clientes. Kivoo las trata solo para prestarle el programa. La identidad de Kivoo como encargado se completará en el aviso legal. El registro no pide firmar este texto.
        </p>
      }
    >
      <LegalSection title="Objeto y duración">
        <p>
          Kivoo aloja la página de reservas, la agenda, los servicios y el horario del negocio, y abre el pago del anticipo en Stripe cuando el servicio lo tiene configurado. El tratamiento dura mientras exista la cuenta. Al terminar la prueba o quedar la suscripción inactiva, Kivoo deja de aceptar citas nuevas y conserva los datos ya guardados. No hay un plazo automático de borrado.
        </p>
      </LegalSection>
      <LegalSection title="Personas y datos">
        <p>Las personas son los clientes que reservan en ese negocio. Los datos son los que la reserva pide hoy:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Nombre, email, teléfono opcional, nota libre, servicio, fecha y estado.</li>
          <li>Campos del oficio configurado: estética, barbería, tatuaje, fotografía, entreno o detailing. Los negocios antiguos de mascotas o clases conservan los suyos.</li>
          <li>Importe y estado del anticipo, más los identificadores de pago de Stripe. El número de tarjeta lo recoge Stripe en su página.</li>
        </ul>
        <p>
          Kivoo no decide para qué usa el negocio esos datos más allá de gestionar la cita y el anticipo. No los cede para publicidad. Si el negocio recoge datos de salud o datos de menores, necesita su propia base legal. El campo de notas no está pensado para datos de salud.
        </p>
      </LegalSection>
      <LegalSection title="Instrucciones y subencargados">
        <p>
          Las instrucciones son las que el negocio da al usar el panel: crear servicios, fijar el horario, activar o no el anticipo y consultar o cancelar reservas. Kivoo no trata las reservas para un fin distinto.
        </p>
        <p>
          El subencargado del pago es Stripe. Kivoo le envía lo necesario para abrir el cobro y guarda el resultado que Stripe confirma con un aviso firmado. No hay otros subencargados conectados. Un subencargado nuevo se indicará en esta página antes de usarlo.
        </p>
        <p>
          Los datos de la aplicación están en el servidor que publica kivoo.pro. Stripe puede tratar el pago fuera del Espacio Económico Europeo según su contrato. El país del servidor se concretará con la identidad del encargado.
        </p>
      </LegalSection>
      <LegalSection title="Medidas y derechos">
        <p>
          El acceso al panel exige una cuenta, la contraseña se guarda como huella y la sesión va en una cookie que el navegador no deja leer. Cada consulta del panel filtra por el negocio de esa cuenta. Un anticipo solo pasa a pagado si el aviso de Stripe trae la firma correcta, el negocio, el importe y la moneda esperados.
        </p>
        <p>
          El negocio atiende los derechos de sus clientes. Desde el panel puede ver y cancelar reservas. No hay todavía una exportación ni un borrado automático para el cliente final: Kivoo colaborará en esas solicitudes cuando haya un contacto publicado. Si Kivoo detecta una brecha que afecte a estas reservas, avisará al negocio sin dilación indebida.
        </p>
        <p>
          Al terminar el servicio, y cuando exista el procedimiento definitivo, los datos se devolverán o se suprimirán a elección del negocio, salvo lo que una obligación legal obligue a conservar. Hoy esa devolución no está automatizada.
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
