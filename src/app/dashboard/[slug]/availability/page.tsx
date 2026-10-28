import { Suspense } from "react";
import { AvailabilityPanel } from "@/components/availability-panel";

export default function AvailabilityPage() {
  return (
    <Suspense fallback={<p className="px-4 py-10 text-sm text-muted-foreground">Cargando horarios…</p>}>
      <AvailabilityPanel />
    </Suspense>
  );
}
