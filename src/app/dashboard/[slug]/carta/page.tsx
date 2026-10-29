import { Suspense } from "react";
import { VenueCardPanel } from "@/components/venue-card-panel";

export default function VenueCardPage() {
  return (
    <Suspense fallback={<p className="px-4 py-10 text-sm text-muted-foreground">Cargando la carta…</p>}>
      <VenueCardPanel />
    </Suspense>
  );
}
