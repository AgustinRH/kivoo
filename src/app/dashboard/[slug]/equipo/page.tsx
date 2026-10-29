import { Suspense } from "react";
import { EquipoPanel } from "@/components/equipo-panel";

export default function EquipoPage() {
  return (
    <Suspense fallback={<p className="px-4 py-10 text-sm text-muted-foreground">Cargando el equipo…</p>}>
      <EquipoPanel />
    </Suspense>
  );
}
