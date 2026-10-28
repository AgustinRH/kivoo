import type { Metadata } from "next";

export const metadata: Metadata = { title: "Cookies · Kivoo" };

export default function CookiesPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-medium tracking-tight">Cookies</h1>
      <p className="mt-4 text-sm leading-7 text-muted-foreground">
        El panel del negocio guarda la clave de administración en el almacenamiento de sesión del navegador. No se usa para publicidad. Stripe puede instalar sus propias cookies cuando el cliente entra en la página de pago.
      </p>
    </main>
  );
}
