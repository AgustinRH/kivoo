import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument, LegalSection } from "@/components/legal-document";

export const metadata: Metadata = {
  title: "Cookies",
  description: "Cookie de sesión que usa Kivoo para mantener el acceso al panel.",
  alternates: { canonical: "/cookies" },
};

export default function CookiesPage() {
  return (
    <LegalDocument
      title="Cookies"
      lede={
        <>
          <p>
            Kivoo usa una sola cookie propia, necesaria para saber quién ha iniciado sesión. No hay cookies de analítica ni de publicidad, y por eso el sitio no muestra un banner de aceptación.
          </p>
          <p className="mt-3">
            El nombre, el NIF y el domicilio de quien opera el sitio se publicarán en el{" "}
            <Link href="/aviso-legal" className="text-foreground underline-offset-4 hover:underline">
              aviso legal
            </Link>
            . La descripción de abajo corresponde a la cookie que el sitio instala ahora.
          </p>
        </>
      }
    >
      <LegalSection title="Cookie propia">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse text-left">
            <thead>
              <tr className="border-b text-foreground">
                <th className="py-2 pr-4 font-medium">Nombre</th>
                <th className="py-2 pr-4 font-medium">Para qué</th>
                <th className="py-2 pr-4 font-medium">Duración</th>
                <th className="py-2 font-medium">Tipo</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="py-2 pr-4 font-mono text-xs text-foreground">kivoo_session</td>
                <td className="py-2 pr-4">Mantener la sesión del panel, de la cuenta de cliente y del acceso de administración</td>
                <td className="py-2 pr-4">7 días</td>
                <td className="py-2">Técnica, imprescindible</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Se crea al iniciar sesión, al registrar un negocio y al crear una cuenta de cliente. Se borra al cerrar sesión. Viaja solo con las peticiones a kivoo.pro, el navegador no deja leerla desde JavaScript y, en el sitio publicado con HTTPS, solo se envía por una conexión cifrada. SameSite está en Lax.
        </p>
        <p>
          El valor es un testigo firmado con el identificador de la cuenta, el email, el nombre, el rol y, si la cuenta pertenece a un negocio, el identificador y la dirección de ese negocio. Sirve para abrir el panel correcto y para impedir que un negocio vea los datos de otro.
        </p>
      </LegalSection>
      <LegalSection title="Pago en Stripe">
        <p>
          Kivoo no carga scripts de Stripe en sus páginas. El anticipo de una reserva y la suscripción del plan se pagan en la página de Stripe, fuera de kivoo.pro. Las cookies de esa página las instala Stripe y se describen en su propia política.
        </p>
      </LegalSection>
      <LegalSection title="Si más adelante hay otras cookies">
        <p>
          Una cookie de medición o de publicidad no se instalará sin un aviso previo que permita rechazarla con la misma facilidad que aceptarla. La cookie de sesión no forma parte de esa elección: sin ella no hay acceso al panel.
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
