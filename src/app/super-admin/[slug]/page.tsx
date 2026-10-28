import { Suspense } from "react";
import Link from "next/link";
import { AdminTenantForm } from "@/components/admin-tenant-form";

export default function ManageTenantPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <div>
        <p className="text-sm text-muted-foreground">Superadmin</p>
        <h1 className="text-2xl font-medium tracking-tight">Gestionar negocio</h1>
        <Link href="/super-admin" className="mt-2 inline-flex text-sm text-muted-foreground underline-offset-4 hover:underline">
          Volver a la lista
        </Link>
      </div>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando negocio…</p>}>
        <AdminTenantForm />
      </Suspense>
    </main>
  );
}
