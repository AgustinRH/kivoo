import type { Metadata } from "next";
import { HomeScreen } from "@/components/home-screen";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Tu espacio",
  description: "Crea tu espacio en Kivoo o abre el panel con la clave de administración.",
  robots: PRIVATE_ROBOTS,
};

export default function EspaciosPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-10">
      <section className="max-w-2xl">
        <h1 className="text-3xl font-medium tracking-tight">Tu espacio</h1>
        <p className="mt-3 text-base leading-7 text-muted-foreground">
          Registra el negocio o entra en uno que ya exista. La clave de administración se muestra una sola vez al crearlo.
        </p>
      </section>
      <HomeScreen />
    </main>
  );
}
