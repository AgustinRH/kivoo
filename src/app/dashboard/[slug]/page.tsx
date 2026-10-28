import { Suspense } from "react";
import { AgendaPanel } from "@/components/agenda-panel";

export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="px-4 py-10 text-sm text-muted-foreground">Cargando la agenda…</p>}>
      <AgendaPanel />
    </Suspense>
  );
}
