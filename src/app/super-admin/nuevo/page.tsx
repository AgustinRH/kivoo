import type { Metadata } from "next";
import { AdminCreateForm } from "@/components/admin-create-form";

export const metadata: Metadata = { title: "Añadir negocio · Kivoo" };

export default function NewTenantPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <div>
        <p className="text-sm text-muted-foreground">Superadmin</p>
        <h1 className="text-2xl font-medium tracking-tight">Añadir negocio</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Creas el negocio y la cuenta de acceso. No pasa por Stripe. Servicios, horarios y citas se gestionan después en su panel.
        </p>
      </div>
      <AdminCreateForm />
    </main>
  );
}
