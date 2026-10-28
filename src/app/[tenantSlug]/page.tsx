import { Suspense } from "react";
import { TenantHome } from "@/components/tenant-home";

export default function TenantPage() {
  return (
    <Suspense fallback={<p className="mx-auto max-w-5xl px-4 py-10 text-sm text-muted-foreground">Cargando el espacio…</p>}>
      <TenantHome />
    </Suspense>
  );
}
