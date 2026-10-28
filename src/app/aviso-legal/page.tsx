import type { Metadata } from "next";

export const metadata: Metadata = { title: "Aviso legal · Kivoo" };

export default function AvisoLegalPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-medium tracking-tight">Aviso legal</h1>
      <p className="mt-4 text-sm leading-7 text-muted-foreground">
        Kivoo es un servicio de reservas con anticipo para negocios. El texto legal completo se publicará antes de activar cobros en el modo real de Stripe. Mientras tanto, los pagos de prueba usan el entorno test de Stripe y no cargan tarjetas reales.
      </p>
    </main>
  );
}
