import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument, LegalSection } from "@/components/legal-document";

export const metadata: Metadata = {
  title: "Aviso legal",
  description: "Aviso legal de Kivoo. La identidad del operador se publicará antes de activar los cobros reales.",
  alternates: { canonical: "/aviso-legal" },
};

export default function AvisoLegalPage() {
  return (
    <LegalDocument
      title="Aviso legal"
      lede={
        <p>
          Kivoo es un servicio de reservas con anticipo para negocios. Falta publicar quién lo opera: nombre o razón social, NIF o CIF, domicilio y email. Ese texto se publicará antes de activar cobros en el modo real de Stripe. Mientras tanto, los pagos de prueba usan el entorno test de Stripe y no cargan tarjetas reales.
        </p>
      }
    >
      <LegalSection title="Qué ya se puede leer">
        <p>
          La página de <Link href="/cookies" className="text-foreground underline-offset-4 hover:underline">cookies</Link> describe la cookie de sesión que el sitio usa ahora.{" "}
          <Link href="/privacidad" className="text-foreground underline-offset-4 hover:underline">Privacidad</Link>,{" "}
          <Link href="/condiciones" className="text-foreground underline-offset-4 hover:underline">condiciones</Link> y el{" "}
          <Link href="/encargado" className="text-foreground underline-offset-4 hover:underline">contrato de encargado</Link>{" "}
          están redactados como borrador, con el hueco de la identidad a la vista. El registro no pide aceptarlos.
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
