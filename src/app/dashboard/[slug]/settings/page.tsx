import { Suspense } from "react";
import { SettingsPanel } from "@/components/settings-panel";

export default function SettingsPage() {
  return (
    <Suspense fallback={<p className="px-4 py-10 text-sm text-muted-foreground">Cargando la configuración…</p>}>
      <SettingsPanel />
    </Suspense>
  );
}
