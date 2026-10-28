import { Suspense } from "react";
import { ServicesPanel } from "@/components/services-panel";

export default function ServicesPage() {
  return (
    <Suspense fallback={<p className="px-4 py-10 text-sm text-muted-foreground">Cargando servicios…</p>}>
      <ServicesPanel />
    </Suspense>
  );
}
