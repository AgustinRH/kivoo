import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacidad · Kivoo" };

export default function PrivacidadPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-medium tracking-tight">Privacidad</h1>
      <p className="mt-4 text-sm leading-7 text-muted-foreground">
        Una reserva guarda el nombre, el email, el teléfono y los datos del servicio que el cliente rellena. El cobro del anticipo lo procesa Stripe. Kivoo no marca un anticipo como pagado hasta recibir el aviso firmado de Stripe. La política completa se publicará junto con el aviso legal.
      </p>
    </main>
  );
}
